import type { DoodleView } from '@playtypus/games/doodle/doodle';

import AxeBuilder from '@axe-core/playwright';

import { type Device, expect, test } from './people.ts';

const viewOf = (device: Device): DoodleView => device.view.match?.view as DoodleView;
const seatOf = ({ view }: Device): string => view.seats.find(({ mine }) => mine)?.id ?? '';
const phaseOf = (device: Device): string | undefined =>
  device.view.match ? viewOf(device).phase.kind : undefined;
/** Whoever draws, and the rest. */
const sides = (devices: readonly Device[]): { artist: Device; others: Device[] } => {
  const [any] = devices as [Device];
  const artist = devices.find((each) => seatOf(each) === viewOf(any).artist);
  if (!artist) {
    throw new Error('Nobody draws');
  }
  return { artist, others: devices.filter((each) => each !== artist) };
};
const axe = async ({ page }: Device): Promise<void> => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
};
/** With the mouse down, from one place of the sheet to the next, each a share of it. */
const draw = async ({ page }: Device, ...places: readonly (readonly [number, number])[]) => {
  const box = await page.locator('[data-sheet]').boundingBox();
  if (!box) {
    throw new Error('There’s no sheet');
  }
  const [first, ...rest] = places.map(
    ([x, y]) => [box.x + x * box.width, box.y + y * box.height] as const,
  ) as [readonly [number, number], ...(readonly [number, number])[]];
  await page.mouse.move(...first);
  await page.mouse.down();
  for (const place of rest) {
    await page.mouse.move(...place, { steps: 8 });
  }
  await page.mouse.up();
};
const choose = async (artist: Device): Promise<string> => {
  const [picture = ''] = viewOf(artist).offer;
  await artist.page.locator(`[data-offer="${picture}"]`).click();
  await expect.poll(() => phaseOf(artist)).toBe('drawing');
  return picture;
};
const option = ({ page }: Device, picture: string) => page.locator(`[data-option="${picture}"]`);
const pointsOf = (device: Device, who: Device): number | undefined =>
  viewOf(device).players.find(({ seat }) => seat === seatOf(who))?.points;

test('one draws and the rest see it drawn, and nobody is told what it is', async ({ device }) => {
  const devices = [await device(), await device(), await device()];
  const [ana, leo, mia] = devices as [Device, Device, Device];
  const eva = await device();
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await eva.page.goto(url);
  await eva.page.getByRole('button', { name: 'Just watch' }).click();
  await ana.choose('Doodle', 'Sketch');
  await expect(
    leo.page.getByText('a bit of everything, 12 to choose from, 60 seconds, 2 drawings each'),
  ).toBeVisible();
  await ana.start();
  await expect.poll(() => devices.every((each) => phaseOf(each) === 'choosing')).toBe(true);

  const { artist, others } = sides(devices);
  const [first, second] = others as [Device, Device];
  await expect(artist.page.getByText('What will you draw?')).toBeVisible();
  await axe(artist);
  for (const each of [first, second, eva]) {
    expect(viewOf(each)).toMatchObject({ offer: [], options: [], picture: null });
  }
  const secret = await choose(artist);
  await expect(artist.page.getByText('Without letters!')).toBeVisible();
  const before = await artist.page.locator('[data-sheet]').boundingBox();
  await draw(artist, [0.2, 0.2], [0.8, 0.2], [0.8, 0.8]);
  // It hasn't moved from under the finger as the time began.
  await expect.poll(() => viewOf(artist).phase.begun).toBe(true);
  expect(await artist.page.locator('[data-sheet]').boundingBox()).toEqual(before);
  await artist.page.getByRole('button', { name: 'Red' }).click();
  await artist.page.getByRole('button', { name: 'Thick line' }).click();
  await draw(artist, [0.3, 0.7], [0.5, 0.5]);

  // What's on each of the others' sheets is what was drawn.
  for (const each of [first, second, eva]) {
    await expect
      .poll(() => viewOf(each).strokes.map(({ colour, thick }) => ({ colour, thick })))
      .toEqual([
        { colour: 0, thick: false },
        { colour: 1, thick: true },
      ]);
    await expect(each.page.getByRole('img', { name: /drawing$/ }).locator('path')).toHaveCount(2);
    expect(viewOf(each).picture).toBeNull();
  }
  const [line] = viewOf(first).strokes;
  const [x = 0, y = 0] = line?.points.slice(0, 2) ?? [];
  expect(Math.abs(x - 200) + Math.abs(y - 200)).toBeLessThan(10);
  const [endX = 0, endY = 0] = line?.points.slice(-2) ?? [];
  expect(Math.abs(endX - 800) + Math.abs(endY - 800)).toBeLessThan(16);
  await artist.page.getByRole('button', { name: 'Take back the last line' }).click();
  await expect.poll(() => viewOf(first).strokes.length).toBe(1);
  await Promise.all([axe(artist), axe(first)]);

  // One gets it wrong, and nobody else is told what it isn't.
  await expect(first.page.getByText('What is it?')).toBeVisible();
  const wrong = viewOf(first).options.find((picture) => picture !== secret) ?? '';
  await option(first, wrong).click();
  await expect(first.page.getByText('2 tries left')).toBeVisible();
  await expect(option(first, wrong)).toHaveAttribute('aria-disabled', 'true');
  expect(viewOf(second).wrong).toEqual([]);
  await option(second, secret).click();
  await expect(second.page.getByText('You’ve got it!')).toBeVisible();
  await expect.poll(() => viewOf(first).players.some(({ got }) => got === 3)).toBe(true);
  for (const each of [first, eva]) {
    expect(viewOf(each).picture).toBeNull();
    expect(each.heard.join('\n')).not.toContain(`"picture":"${secret}"`);
  }
  await option(first, secret).click();
  for (const { page } of [...devices, eva]) {
    await expect(page.getByText(/^It’s this:/)).toBeVisible();
    await expect(page.getByText('2 of you guessed it')).toBeVisible();
  }
  expect([artist, first, second].map((each) => pointsOf(ana, each))).toEqual([2, 2, 3]);
  await axe(ana);
  await expect.poll(() => viewOf(ana).turn, { timeout: 12_000 }).toBe(2);
  expect(viewOf(ana).strokes).toEqual([]);
});

test('what’s drawn without a connection arrives when there’s one again', async ({ device }) => {
  test.slow();
  const devices = [await device(), await device()];
  const [ana, leo] = devices as [Device, Device];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Doodle', 'Little ones');
  await ana.start();
  await expect.poll(() => devices.every((each) => phaseOf(each) === 'choosing')).toBe(true);
  for (const turn of [1, 2]) {
    await expect.poll(() => viewOf(ana).turn, { timeout: 12_000 }).toBe(turn);
    await expect.poll(() => phaseOf(leo)).toBe('choosing');
    const { artist, others } = sides(devices);
    const [other] = others as [Device];
    const secret = await choose(artist);
    await draw(artist, [0.1, 0.1], [0.9, 0.1]);
    await expect.poll(() => viewOf(other).strokes.length).toBe(1);
    await artist.lose();
    await draw(artist, [0.1, 0.5], [0.9, 0.5]);
    await draw(artist, [0.1, 0.9], [0.9, 0.9]);
    await expect(artist.page.locator('[data-sheet] path')).toHaveCount(3);
    await artist.find();
    await expect.poll(() => viewOf(other).strokes.length, { timeout: 15_000 }).toBe(3);
    // A reload goes on with the same drawing.
    await artist.page.reload();
    await expect(artist.page.locator('[data-sheet] path')).toHaveCount(3);
    await draw(artist, [0.5, 0.2], [0.5, 0.8]);
    await expect.poll(() => viewOf(other).strokes.length).toBe(4);
    await option(other, secret).click();
    await expect.poll(() => phaseOf(other)).toBe('told');
  }
  await expect(ana.page.getByRole('list', { name: 'How it ended' })).toBeVisible({
    timeout: 20_000,
  });
  // Each guessed one and was guessed once.
  expect(ana.view.match?.result).toHaveLength(1);
});

test('it isn’t for public rooms', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Doodle', 'Sketch');
  await expect(ana.page.getByRole('button', { name: 'Open the packs' })).toBeEnabled();
  await ana.page.getByRole('button', { name: 'By link only. Make it public' }).click();
  await expect(ana.page.getByText('This game is only for rooms by link')).toBeVisible();
  await expect(ana.page.getByRole('button', { name: 'Open the packs' })).toBeDisabled();
});
