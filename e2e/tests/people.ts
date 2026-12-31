import type { MnemoEvent, MnemoView } from '@playtypus/games/mnemo/mnemo';
import type { FromServer } from '@playtypus/protocol/live';
import type { RoomView } from '@playtypus/room/view';

import { afterMoving, type Movement } from '@playtypus/games/mnemo/living';
import {
  test as base,
  type BrowserContext,
  expect,
  type Locator,
  type Page,
} from '@playwright/test';
import { randomBytes } from 'node:crypto';

/** A device: a browser of its own, with its cookie, and everything the server has told it. */
export class Device {
  readonly heard: string[] = [];
  readonly page: Page;
  readonly context: BrowserContext;
  /** Where it seems to be, for the gateway. */
  readonly address: string;

  constructor(page: Page, address: string) {
    this.page = page;
    this.address = address;
    this.context = page.context();
    this.listen(page);
  }

  listen(page: Page): void {
    page.on('websocket', (socket) => {
      socket.on('framereceived', ({ payload }) => {
        this.heard.push(String(payload));
      });
    });
    page.on('response', (response) => {
      if (new URL(response.url()).pathname.startsWith('/api/')) {
        response.text().then(
          (text) => this.heard.push(text),
          () => undefined,
        );
      }
    });
  }

  /** The room as this device was last told. */
  get view(): RoomView {
    for (let index = this.heard.length - 1; index >= 0; index -= 1) {
      const text = this.heard[index] ?? '';
      if (text.startsWith('{"kind":"room"')) {
        return (JSON.parse(text) as Extract<FromServer, { kind: 'room' }>).view;
      }
    }
    throw new Error('It has never been in a room');
  }

  /** Everything a living board has said it did, in order. */
  get movements(): Movement[] {
    return this.heard
      .filter((text) => text.startsWith('{"kind":"room"'))
      .flatMap((text) => (JSON.parse(text) as Extract<FromServer, { kind: 'room' }>).news)
      .flatMap((each) => (each.kind === 'game' ? (each.events as MnemoEvent[]) : []))
      .flatMap((event) => (event.kind === 'moving' ? [event.move] : []));
  }

  async open(name: string): Promise<string> {
    await this.page.goto('/');
    await this.page.getByRole('button', { name: 'Open a room' }).click();
    await this.page.waitForURL(/\/r\/\w+$/);
    await this.sit(name);
    return this.page.url();
  }

  async sit(name: string): Promise<void> {
    await this.page.getByLabel('Name').fill(name);
    await this.page.getByRole('button', { name: 'I’m in' }).click();
    await expect(this.page.getByRole('button', { name: 'Add someone here' })).toBeVisible();
  }

  async join(url: string, name: string): Promise<void> {
    await this.page.goto(url);
    await this.sit(name);
  }

  async add(name: string): Promise<void> {
    await this.page.getByRole('button', { name: 'Add someone here' }).click();
    const dialog = this.page.getByRole('dialog');
    await dialog.getByLabel('Name').fill(name);
    await dialog.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(dialog).toBeHidden();
  }

  /** The game and one of its quick choices, as the host. */
  async choose(...what: readonly string[]): Promise<void> {
    await this.page.getByRole('button', { name: 'Change', exact: true }).click();
    const dialog = this.page.getByRole('dialog');
    for (const each of what) {
      await dialog.getByText(each, { exact: true }).first().click();
    }
    await dialog.getByRole('button', { name: 'Play this' }).click();
    await expect(dialog).toBeHidden();
  }

  async start(): Promise<void> {
    await this.page.getByRole('button', { name: /^(Open the packs|Dive in)$/ }).click();
  }

  /** No network, and nobody says goodbye. */
  async lose(): Promise<void> {
    const [cookie] = (await this.context.cookies()).filter(({ name }) => name === 'playtypus');
    await this.context.setOffline(true);
    const { origin } = new URL(this.page.url());
    await fetch(`${origin}/gateway-cut`, { headers: { cookie: `playtypus=${cookie?.value}` } });
  }

  async find(): Promise<void> {
    await this.context.setOffline(false);
  }

  get board(): Locator {
    return this.page.getByRole('grid', { name: 'Board' });
  }

  card(place: number): Locator {
    return this.board.locator(`[data-place="${place}"]`);
  }

  /** What each card says of itself: "B3, face down", or its picture. */
  async cards(): Promise<string[]> {
    return this.board
      .getByRole('button')
      .evaluateAll((cards) => cards.map((card) => card.getAttribute('aria-label') ?? ''));
  }
}

/** Whoever has to play, and the rest: chance says who opens. */
export const inTurn = async (...devices: readonly Device[]): Promise<Device[]> => {
  const isTheirs = async ({ page }: Device): Promise<boolean> =>
    page
      .getByText(/^Your turn/)
      .first()
      .isVisible();
  await expect
    .poll(async () => (await Promise.all(devices.map(isTheirs))).filter(Boolean).length)
    .toBe(1);
  const theirs = await Promise.all(devices.map(isTheirs));
  return [
    ...devices.filter((_, index) => theirs[index]),
    ...devices.filter((_, index) => !theirs[index]),
  ];
};

const isDown = (label: string): boolean => label.endsWith('face down');
/** "B3, Fox, …" → "Fox" */
export const pictureOf = (label: string): string => label.split(', ')[1] ?? '';

/**
 * Plays Mnemo to the end with what the cards say aloud, and remembers it all, wherever a living board takes them. Each
 * move is made on the device whose turn it is, by `turn`.
 */
export const playMnemo = async (
  devices: readonly Device[],
  {
    turn = (device, place) => device.card(place).click(),
    until = () => false,
  }: {
    turn?: (device: Device, place: number) => Promise<void>;
    /** Stops before a turn, with the number of them so far. */
    until?: (turns: number) => boolean;
  } = {},
): Promise<void> => {
  const known = new Map<number, string>();
  const [first] = devices;
  if (!first) {
    return;
  }
  await expect.poll(() => first.view.match).not.toBeNull();
  let followed = first.movements.length;
  const read = async (device: Device, place: number): Promise<void> => {
    await expect(device.card(place)).not.toHaveAccessibleName(/face down$/);
    const picture = pictureOf((await device.card(place).getAttribute('aria-label')) ?? '');
    // What was seen there, or came from where it was seen.
    expect(known.get(place) ?? picture).toBe(picture);
    known.set(place, picture);
  };
  const look = async (device: Device, place: number): Promise<void> => {
    await turn(device, place);
    await read(device, place);
  };
  /** What's open in the turn that's being played: more than nothing while it goes on. */
  const openTo = (device: Device): readonly number[] => {
    const view = device.view.match?.view as
      { phase: { kind: string; open?: number[] } } | undefined;
    return view?.phase.kind === 'turn' ? (view.phase.open ?? []) : [];
  };
  for (let turns = 0; !until(turns); turns += 1) {
    const found: { device: Device | 'over' | null } = { device: null };
    await expect
      .poll(
        () => {
          const match = first.view.match;
          if (!match || match.result) {
            found.device = 'over';
          } else {
            const { phase } = match.view as { phase: { kind: string; seat?: string } };
            found.device =
              devices.find(
                ({ view }) =>
                  phase.kind === 'turn' &&
                  view.seats.some(({ id, mine }) => mine && id === phase.seat),
              ) ?? null;
          }
          return found.device;
        },
        { timeout: 8000, intervals: [50] },
      )
      .not.toBeNull();
    const { device } = found;
    if (device === 'over' || device === null) {
      return;
    }
    await expect(device.page.getByText(/^Your turn/).first()).toBeVisible();
    const { rows = 0, columns = 0 } = (first.view.match?.view ?? {}) as Partial<MnemoView>;
    const moves = first.movements;
    for (const move of moves.slice(followed)) {
      const places = Array.from({ length: rows * columns }, (_, place) => known.get(place));
      known.clear();
      for (const [place, picture] of afterMoving(places, move, columns).entries()) {
        if (picture !== undefined) {
          known.set(place, picture);
        }
      }
    }
    followed = moves.length;
    const down = (await device.cards()).flatMap((label, place) => (isDown(label) ? [place] : []));
    const alike = (place: number): number[] =>
      down.filter(
        (other) => other !== place && known.has(place) && known.get(other) === known.get(place),
      );
    const [already] = openTo(device);
    const start =
      already ??
      down.find((place) => alike(place).length > 0) ??
      down.find((place) => !known.has(place)) ??
      0;
    await (already === undefined ? look : read)(device, start);
    // As many as the group has: the turn goes on for as long as they match.
    const turned = [start];
    do {
      const left = down.filter((place) => !turned.includes(place));
      const next =
        alike(start).find((place) => left.includes(place)) ??
        left.find((place) => !known.has(place)) ??
        left[0] ??
        0;
      turned.push(next);
      await look(device, next);
    } while (openTo(device).length > 0);
  }
};

/** What a browser complains of when there's no network is what's being tried. */
const isNetwork = (text: string): boolean =>
  /WebSocket connection to|ERR_INTERNET_DISCONNECTED|ERR_NETWORK_CHANGED|status of 502/.test(text);

export const test = base.extend<{
  /** A new device, with nothing of the others'. */
  device: (
    options?: Parameters<import('@playwright/test').Browser['newContext']>[0],
  ) => Promise<Device>;
}>({
  device: async ({ browser }, use) => {
    const complaints: string[] = [];
    const contexts: BrowserContext[] = [];
    await use(async (options = {}) => {
      const digits = randomBytes(4).toString('hex');
      const address = `2001:db8:${digits.slice(0, 4)}:${digits.slice(4)}::1`;
      const context = await browser.newContext({
        ...options,
        extraHTTPHeaders: { 'x-e2e-client': address },
      });
      contexts.push(context);
      context.on('console', (message) => {
        if (['error', 'warning'].includes(message.type()) && !isNetwork(message.text())) {
          complaints.push(message.text());
        }
      });
      context.on('weberror', (error) => complaints.push(String(error.error())));
      return new Device(await context.newPage(), address);
    });
    await Promise.all(contexts.map(async (context) => context.close()));
    expect(complaints, 'what the browser complained of').toEqual([]);
  },
});
export { expect } from '@playwright/test';
