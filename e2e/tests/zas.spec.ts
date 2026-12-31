import type { ZasView } from '@playtypus/games/zas/zas';

import AxeBuilder from '@axe-core/playwright';

import { type Device, expect, test } from './people.ts';

const viewOf = (device: Device): ZasView => device.view.match?.view as ZasView;
const seatOf = ({ view }: Device): string => view.seats.find(({ mine }) => mine)?.id ?? '';
const isLooking = (device: Device): boolean =>
  device.view.match !== null && viewOf(device).phase.kind === 'looking';
const isStopped = (device: Device): boolean => {
  const { phase } = viewOf(device);
  return (
    phase.kind === 'looking' &&
    phase.stopped.some(({ seat }: { seat: string }) => seat === seatOf(device))
  );
};

const mineOf = (device: Device): string[] =>
  (viewOf(device).hands[seatOf(device)] ?? []).map(({ picture }) => picture);
/** The one that's on both, and one that isn't. */
const choices = (device: Device): { right: string; wrong: string } => {
  const middle = (viewOf(device).middle ?? []).map(({ picture }) => picture);
  const mine = mineOf(device);
  return {
    right: mine.find((picture) => middle.includes(picture)) ?? '',
    wrong: mine.find((picture) => !middle.includes(picture)) ?? '',
  };
};
const pictureOn = ({ page }: Device, picture: string) =>
  page.getByRole('region', { name: 'Your card' }).locator(`[data-picture="${picture}"]`);
const inTheMiddle = ({ page }: Device) =>
  page.getByRole('region', { name: 'In the middle' }).getByRole('img');
const wins = (device: Device): number[] => viewOf(device).players.map(({ won }) => won);

test('the first to see it wins the card, and a wrong one stops only whoever taps it', async ({
  device,
}) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Zas', 'Classic');
  await expect(leo.page.getByText('6 pictures on each card, big and small, 20')).toBeVisible();
  await ana.start();

  // Their own card first, and nothing to compare it with.
  await expect(ana.page.getByText('Ready?').first()).toBeVisible();
  await expect(inTheMiddle(ana)).toHaveCount(0);
  await expect(ana.page.getByRole('region', { name: 'Your card' }).getByRole('button')).toHaveCount(
    6,
  );
  await expect(ana.page.getByText('Find it first!').first()).toBeVisible();
  await expect(inTheMiddle(ana)).toHaveCount(6);
  expect(viewOf(leo).middle).toEqual(viewOf(ana).middle);
  expect(Object.keys(viewOf(leo).hands)).toEqual([seatOf(leo)]);

  const { right, wrong } = choices(ana);
  await pictureOn(ana, wrong).click();
  await expect(ana.page.getByText('Not that one!').first()).toBeVisible();
  await expect(pictureOn(ana, right)).toHaveAttribute('aria-disabled', 'true');
  await expect(pictureOn(leo, choices(leo).right)).toHaveAttribute('aria-disabled', 'false');

  const middle = viewOf(leo).middle;
  await pictureOn(leo, choices(leo).right).click();
  await expect(leo.page.getByText('Zas! It’s yours').first()).toBeVisible();
  await expect(ana.page.getByText('Leo got it!').first()).toBeVisible();
  await expect.poll(() => viewOf(ana).turn).toBe(2);
  expect(viewOf(leo).hands[seatOf(leo)]).toEqual(middle);
  expect(wins(ana).toSorted((a, b) => a - b)).toEqual([0, 1]);
  // Another card, and she can play again.
  await expect(pictureOn(ana, choices(ana).right)).toHaveAttribute('aria-disabled', 'false');
});

test('three to the end, though one of them loses the connection', async ({ device }) => {
  test.slow();
  const devices = [await device(), await device(), await device({ reducedMotion: 'reduce' })];
  const [ana, leo, mia] = devices as [Device, Device, Device];
  const url = await ana.open('Ana');
  // The longest name there can be: whoever wins, the cards stay where they are.
  await leo.join(url, 'Leopoldo Maximiliano');
  await mia.join(url, 'Mia');
  await ana.choose('Zas', 'Little ones');
  await ana.start();
  await expect.poll(() => isLooking(ana), { timeout: 10_000 }).toBe(true);
  const { violations } = await new AxeBuilder({ page: ana.page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  const places = new Set<string>();
  const cards = ana.page.getByRole('region', { name: 'Your card' }).getByRole('list');
  const isOver = (): boolean => Boolean(ana.view.match?.result);
  let isMiaOut = false;
  /** Each as fast as they can, with a wrong one now and then. */
  const play = async (who: Device, wrongs: number): Promise<void> => {
    let taps = 0;
    while (!isOver()) {
      if (!isLooking(who) || isStopped(who) || (who === mia && isMiaOut)) {
        await who.page.waitForTimeout(20);
        continue;
      }
      const { turn } = viewOf(who);
      const { right, wrong } = choices(who);
      taps += 1;
      await pictureOn(who, taps % wrongs === 0 ? wrong : right)
        .click({ timeout: 2000 })
        .catch(() => undefined);
      const isTold = (): boolean =>
        isOver() || !isLooking(who) || isStopped(who) || viewOf(who).turn !== turn;
      for (let waited = 0; waited < 20 && !isTold(); waited += 1) {
        await who.page.waitForTimeout(25);
      }
      if (who === ana && !isOver()) {
        places.add(JSON.stringify(await cards.boundingBox()));
      }
    }
  };
  const drop = async (): Promise<void> => {
    await expect.poll(() => viewOf(ana).turn, { timeout: 30_000 }).toBeGreaterThan(2);
    isMiaOut = true;
    await mia.lose();
    await ana.page.waitForTimeout(1000);
    await mia.find();
    // Nobody has waited for her: she's at whichever card they're at by now.
    await expect
      .poll(() => viewOf(mia).turn - viewOf(ana).turn, { timeout: 15_000, intervals: [50] })
      .toBe(0);
    isMiaOut = false;
  };
  await Promise.all([play(ana, 3), play(leo, 4), play(mia, 5), drop()]);

  for (const { page } of devices) {
    await expect(page.getByRole('list', { name: 'How it ended' })).toBeVisible();
  }
  expect(wins(leo).reduce((sum, won) => sum + won, 0)).toBe(10);
  expect([...places]).toHaveLength(1);
});

test('whoever watches sees the middle, and nobody’s card', async ({ device }) => {
  const [ana, leo, eva] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await eva.page.goto(url);
  await eva.page.getByRole('button', { name: 'Just watch' }).click();
  // Eight pictures take more than any deck has by itself.
  await ana.choose('Zas', 'More options', '8');
  await expect(eva.page.getByText('8 pictures on each card')).toBeVisible();
  await ana.start();
  await expect(eva.page.getByText('Who’ll see it first?').first()).toBeVisible({ timeout: 10_000 });
  await expect(inTheMiddle(eva)).toHaveCount(8);
  await expect(eva.page.getByRole('region', { name: 'Your card' })).toHaveCount(0);
  expect(viewOf(eva).hands).toEqual({});
  await pictureOn(ana, choices(ana).right).click();
  await expect(eva.page.getByText('Ana got it!').first()).toBeVisible();
});

test('it needs a phone each', async ({ device }) => {
  const ana = await device();
  await ana.open('Ana');
  await ana.add('Leo');
  await ana.choose('Zas');
  await expect(ana.page.getByText('In this game everyone needs their own phone.')).toBeVisible();
});
