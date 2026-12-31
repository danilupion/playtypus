import type { MnemoEvent, MnemoView } from '@playtypus/games/mnemo/mnemo';
import type { FromServer } from '@playtypus/protocol/live';

import AxeBuilder from '@axe-core/playwright';
import { specialOf } from '@playtypus/games/mnemo/special';

import { type Device, expect, test } from './people.ts';

type Told = Extract<FromServer, { kind: 'room' }>;
const toldOf = ({ heard }: Device): Told[] =>
  heard.filter((text) => text.startsWith('{"kind":"room"')).map((text) => JSON.parse(text) as Told);
const viewOf = (device: Device): MnemoView | undefined =>
  device.view.match?.view as MnemoView | undefined;
const eventsOf = (device: Device): MnemoEvent[] =>
  toldOf(device)
    .flatMap(({ news }) => news)
    .flatMap((each) => (each.kind === 'game' ? (each.events as MnemoEvent[]) : []));

/** Whoever's turn it is, if it's time to do something. */
const actorOf = (devices: readonly Device[]): Device | undefined => {
  const phase = devices[0] && viewOf(devices[0])?.phase;
  return phase && ['turn', 'peek', 'steal'].includes(phase.kind) && 'seat' in phase
    ? devices.find(({ view }) => view.seats.some(({ id, mine }) => mine && id === phase.seat))
    : undefined;
};

/** A game without a clock, and with some special cards: so many of each. */
const choose = async (
  { page }: Device,
  kinds: readonly string[],
  each: number,
  preset = 'Quick',
): Promise<void> => {
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  const dialog = page.getByRole('dialog');
  for (const name of [preset, 'More options', 'No clock', ...kinds]) {
    await dialog.getByText(name, { exact: true }).first().click();
  }
  const many = dialog.getByRole('group', { name: 'Of each, at least' });
  await many.getByText(String(each), { exact: true }).click();
  await dialog.getByRole('button', { name: 'Play this' }).click();
  await expect(dialog).toBeHidden();
};

/**
 * Plays until something happens or the match is over, doing whatever a turn asks for: the groups that are known, and
 * otherwise a card nobody has seen, which may well be special.
 */
const play = async (devices: readonly Device[], until: () => boolean): Promise<void> => {
  const [first] = devices as [Device];
  const known = new Map<number, string>();
  await expect(first.board).toBeVisible();
  while (!until() && first.view.match?.result === null) {
    const view = viewOf(first) as MnemoView;
    const { phase } = view;
    if (phase.kind === 'shuffling') {
      known.clear();
    }
    for (const [place, { face }] of view.cards.entries()) {
      if (face !== null) {
        known.set(place, face);
      }
    }
    const device = actorOf(devices);
    if (!device) {
      await first.page.waitForTimeout(40);
      continue;
    }
    const chosen = 'chosen' in phase ? phase.chosen : [];
    const open = 'open' in phase ? phase.open : [];
    const down = view.cards.flatMap(({ face }, place) =>
      face === null && !chosen.includes(place) ? [place] : [],
    );
    const isLike = (place: number, other: number): boolean =>
      place !== other && known.has(place) && known.get(place) === known.get(other);
    const seat = 'seat' in phase ? phase.seat : null;
    const next =
      phase.kind === 'steal'
        ? view.cards.findIndex(
            ({ face, finder }) => finder !== null && finder !== seat && !specialOf(face),
          )
        : (down.find((place) => open.some((other) => isLike(place, other))) ??
          (open.length === 0
            ? down.find((place) => down.some((other) => isLike(place, other)))
            : undefined) ??
          down.find((place) => !known.has(place)) ??
          down[0] ??
          0);
    const before = JSON.stringify(view);
    await device.card(next).click();
    await expect.poll(() => JSON.stringify(viewOf(first))).not.toBe(before);
  }
};

/** Plays, again and again if it takes that, until something has happened: when is chance's to say. */
const playUntil = async (devices: readonly Device[], has: () => boolean): Promise<void> => {
  const [first] = devices as [Device];
  await play(devices, has);
  while (!has()) {
    await first.page.getByRole('button', { name: 'Play again' }).click();
    await expect.poll(() => first.view.match?.result).toBeNull();
    await play(devices, has);
  }
};

test('a peek is for one pair of eyes', async ({ device }) => {
  test.slow();
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await choose(ana, ['Peek'], 3);
  await expect(leo.page.getByText(/4 special cards/)).toBeVisible();
  await ana.start();
  await playUntil([ana, leo], () => viewOf(ana)?.phase.kind === 'peeking');
  const { phase } = viewOf(ana) as MnemoView;
  const [peeker, other] = ana.view.seats.some(
    ({ id, mine }) => mine && 'seat' in phase && id === phase.seat,
  )
    ? [ana, leo]
    : [leo, ana];
  await expect(peeker.page.getByText(/^Quick, (Ana|Leo), look!$/).first()).toBeVisible();
  await expect(other.page.getByText(/^(Ana|Leo) is peeking$/).first()).toBeVisible();
  // Nobody has to say they're done: it's over in three seconds.
  await expect.poll(() => viewOf(other)?.phase.kind).toBe('turn');

  for (const each of [peeker, other]) {
    const peeks = toldOf(each)
      .map(({ view }) => view.match?.view as MnemoView | undefined)
      .filter((view) => view?.phase.kind === 'peeking');
    expect(peeks.length).toBeGreaterThan(0);
    for (const view of peeks) {
      const chosen = view?.phase.kind === 'peeking' ? view.phase.chosen : [];
      expect(chosen).toHaveLength(2);
      expect(chosen.map((place) => view?.cards[place]?.face !== null)).toEqual([
        each === peeker,
        each === peeker,
      ]);
    }
  }
});

test('a magnet takes a group that somebody else found', async ({ device }) => {
  test.slow();
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  // With more cards, there's nearly always something to take by the time a magnet comes out.
  await choose(ana, ['Magnet'], 3, 'Classic');
  await ana.start();
  const theft = () => eventsOf(ana).find((event) => event.kind === 'stolen');
  await playUntil([ana, leo], () => theft() !== undefined);
  const stolen = theft();
  const nameOf = (seat: string | undefined): string =>
    ana.view.seats.find(({ id }) => id === seat)?.name ?? '';
  expect(nameOf(stolen?.from)).not.toBe(nameOf(stolen?.seat));
  for (const each of [ana, leo]) {
    for (const place of stolen?.cards ?? []) {
      await expect(each.card(place)).toHaveAccessibleName(
        new RegExp(`found by ${nameOf(stolen?.seat)}$`),
      );
    }
  }
});

test('on a shared phone, a peek lasts as long as a finger is down', async ({ device }) => {
  test.slow();
  const ana = await device();
  const { page } = ana;
  await ana.open('Ana');
  await ana.add('Leo');
  await choose(ana, ['Peek'], 3);
  await ana.start();
  const isPeeking = (): boolean => viewOf(ana)?.phase.kind === 'peeking';
  /** The next peek there is, and its two cards. */
  const nextPeek = async (): Promise<[one: number, other: number]> => {
    await playUntil([ana], isPeeking);
    await expect(page.getByText(/^Only (Ana|Leo) can look!$/).first()).toBeVisible();
    const { phase } = viewOf(ana) as MnemoView;
    const [first = 0, second = 0] = phase.kind === 'peeking' ? phase.chosen : [];
    return [first, second];
  };
  let [one, other] = await nextPeek();
  const expectDown = async (isDown: boolean): Promise<void> => {
    for (const place of [one, other]) {
      const card = expect(ana.card(place));
      await (isDown ? card : card.not).toHaveAccessibleName(/face down$/);
    }
  };
  await expectDown(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  // A tap isn't holding: they can still look.
  await ana.card(one).click();
  await expectDown(true);
  expect(isPeeking()).toBe(true);
  await ana.card(other).hover();
  await page.mouse.down();
  await expectDown(false);
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expectDown(true);
  await expect.poll(isPeeking).toBe(false);
  await expect(page.getByText(/^Your turn/).first()).toBeVisible();

  // With a key, and for so long that time runs out.
  [one, other] = await nextPeek();
  await ana.card(one).focus();
  await page.keyboard.down('Space');
  await expectDown(false);
  await expect.poll(isPeeking).toBe(false);
  await page.keyboard.up('Space');
  await expectDown(true);

  // And the next one begins afresh.
  [one, other] = await nextPeek();
  await ana.card(one).hover();
  await page.mouse.down();
  await expectDown(false);
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expect.poll(isPeeking).toBe(false);
});

test('bombs, jokers, snoozes and tornados, to the end', async ({ device }) => {
  test.slow();
  const [ana, leo] = [await device(), await device({ reducedMotion: 'reduce' })];
  await leo.join(await ana.open('Ana'), 'Leo');
  await choose(ana, ['Bomb', 'Joker', 'Snooze', 'Tornado'], 1);
  await ana.start();
  await play([ana, leo], () => false);
  for (const { page } of [ana, leo]) {
    await expect(page.getByRole('list', { name: 'How it ended' })).toBeVisible();
  }
  const used = eventsOf(leo).flatMap((event) => (event.kind === 'special' ? [event.special] : []));
  expect(used.length).toBeGreaterThan(0);
  // Every group is somebody's in the end, whatever happened on the way.
  const { cards } = viewOf(leo) as MnemoView;
  const pictures = cards.filter(({ face }) => face !== null && !specialOf(face));
  expect(pictures).toHaveLength(8);
  expect(pictures.every(({ finder }) => finder !== null)).toBe(true);
});
