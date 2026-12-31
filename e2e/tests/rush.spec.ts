import type { MnemoView } from '@playtypus/games/mnemo/mnemo';

import AxeBuilder from '@axe-core/playwright';

import { type Device, expect, test } from './people.ts';

const viewOf = (device: Device): MnemoView => device.view.match?.view as MnemoView;
const seatOf = ({ view }: Device): string => view.seats.find(({ mine }) => mine)?.id ?? '';
const tryOf = (device: Device) => {
  const { phase } = viewOf(device);
  return phase.kind === 'rush'
    ? phase.tries.find(({ seat }) => seat === seatOf(device))
    : undefined;
};
const isStopped = (device: Device): boolean => (tryOf(device)?.until ?? null) !== null;

/** Everything a device has seen, by its place. */
const learn = (device: Device, known: Map<number, string>): void => {
  for (const [place, { face }] of viewOf(device).cards.entries()) {
    if (face !== null) {
      known.set(place, face);
    }
  }
};
const downOf = (device: Device): number[] =>
  viewOf(device).cards.flatMap(({ face }, place) => (face === null ? [place] : []));

/** One more card, once it can be: the server has said what it was, or that somebody else was faster. */
const turnOver = async (device: Device, place: number): Promise<void> => {
  await expect.poll(() => viewOf(device).phase.kind === 'rush' && !isStopped(device)).toBe(true);
  await device.card(place).click();
  await expect.poll(() => viewOf(device).cards[place]?.face).not.toBeNull();
};

test('the last card takes the group, and a miss stops only whoever makes it', async ({
  device,
}) => {
  test.slow();
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Quick', 'More options', 'Everyone at once');
  await expect(leo.page.getByText(/everyone at once/)).toBeVisible();
  await ana.start();
  await expect(ana.page.getByText('Ready?').first()).toBeVisible();
  await expect(ana.page.getByText('Everyone at once!').first()).toBeVisible();

  // Ana looks for a pair by herself until she's seen where both its cards are, face down again.
  const known = new Map<number, string>();
  const pair = (): [number, number] | undefined => {
    const down = downOf(ana);
    for (const one of down) {
      const other = down.find(
        (place) => place !== one && known.has(one) && known.get(place) === known.get(one),
      );
      if (other !== undefined) {
        return [one, other];
      }
    }
    return undefined;
  };
  let hasMissed = false;
  while (!pair()) {
    const next = downOf(ana).find((place) => !known.has(place)) ?? 0;
    await turnOver(ana, next);
    learn(ana, known);
    if (isStopped(ana) && !hasMissed) {
      hasMissed = true;
      await expect(ana.page.getByText('Not this time!').first()).toBeVisible();
      const [down = 0] = downOf(ana);
      await expect(ana.card(down)).toHaveAttribute('aria-disabled', 'true');
      await expect(leo.card(down)).toHaveAttribute('aria-disabled', 'false');
      await expect(leo.card(next)).toHaveAccessibleName(/turned over by Ana$/);
    }
    if (isStopped(ana)) {
      await expect.poll(() => isStopped(ana)).toBe(false);
    }
  }
  expect(hasMissed).toBe(true);

  // Whatever she still had open has to go with something first.
  const [open] = tryOf(ana)?.open ?? [];
  if (open !== undefined) {
    await turnOver(ana, downOf(ana).find((place) => known.get(place) !== known.get(open)) ?? 0);
    await expect.poll(() => tryOf(ana)).toBeUndefined();
  }
  const [one, other] = pair() ?? [0, 0];
  await turnOver(ana, one);
  await expect(leo.card(one)).toHaveAccessibleName(/turned over by Ana$/);
  await turnOver(leo, other);
  for (const each of [ana, leo]) {
    for (const place of [one, other]) {
      await expect(each.card(place)).toHaveAccessibleName(/found by Leo$/);
    }
  }
});

test('three at once, to the end, though one of them loses the connection', async ({ device }) => {
  test.slow();
  const devices = [await device(), await device(), await device({ reducedMotion: 'reduce' })];
  const [ana, leo, mia] = devices as [Device, Device, Device];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await ana.choose('Frenzy');
  await ana.start();
  await expect(ana.page.getByText('Everyone at once!').first()).toBeVisible();
  const { violations } = await new AxeBuilder({ page: ana.page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  const isOver = (): boolean => Boolean(ana.view.match?.result);
  let isMiaOut = false;
  const places = new Set<string>();
  /** As fast as they can, each on their own, with all they've seen. */
  const play = async (who: Device): Promise<void> => {
    const known = new Map<number, string>();
    while (!isOver()) {
      learn(who, known);
      const down = downOf(who);
      if (isStopped(who) || (who === mia && isMiaOut) || down.length === 0) {
        await who.page.waitForTimeout(30);
        continue;
      }
      const up = viewOf(who).cards.flatMap(({ face, finder }) =>
        face !== null && finder === null ? [face] : [],
      );
      const mine = tryOf(who)?.open ?? [];
      const next =
        down.find((place) => up.includes(known.get(place) ?? '')) ??
        down.find((place) => !known.has(place)) ??
        down.find((place) =>
          down.some((other) => other !== place && known.get(other) === known.get(place)),
        ) ??
        down[0];
      const before = JSON.stringify([mine, down.length]);
      await who
        .card(next ?? 0)
        .click({ timeout: 2000 })
        .catch(() => undefined);
      const isTold = (): boolean =>
        isOver() || JSON.stringify([tryOf(who)?.open ?? [], downOf(who).length]) !== before;
      for (let waited = 0; waited < 20 && !isTold(); waited += 1) {
        await who.page.waitForTimeout(25);
      }
      if (who === ana) {
        places.add(JSON.stringify(await ana.board.boundingBox()));
      }
    }
  };
  const drop = async (): Promise<void> => {
    await expect.poll(() => downOf(ana).length, { timeout: 30_000 }).toBeLessThan(33);
    isMiaOut = true;
    await mia.lose();
    await ana.page.waitForTimeout(1500);
    await mia.find();
    // The others haven't waited for her: she sees whatever they see by now.
    await expect
      .poll(() => downOf(mia).length - downOf(ana).length, { timeout: 15_000, intervals: [50] })
      .toBe(0);
    isMiaOut = false;
  };
  await Promise.all([play(ana), play(leo), play(mia), drop()]);

  for (const { page } of devices) {
    await expect(page.getByRole('list', { name: 'How it ended' })).toBeVisible();
  }
  const { cards, players } = viewOf(leo);
  expect(cards.every(({ finder }) => finder !== null)).toBe(true);
  expect(players.reduce((sum, { round }) => sum + round, 0)).toBe(18);
  // What the head says changes all the time, and the board stays where it is.
  expect([...places]).toHaveLength(1);
});

test('everyone needs a phone of their own', async ({ device }) => {
  const ana = await device();
  await ana.open('Ana');
  await ana.add('Leo');
  await ana.choose('Frenzy');
  await expect(ana.page.getByText('In this game everyone needs their own phone.')).toBeVisible();
  // One after another, they can share it.
  await ana.choose('More options', 'One after another');
  await ana.start();
  await expect(ana.board).toBeVisible();
});
