import type { Order, SubmarineView } from '@playtypus/games/submarine/submarine';

import AxeBuilder from '@axe-core/playwright';

import { type Device, expect, test } from './people.ts';

const viewOf = (device: Device): SubmarineView => device.view.match?.view as SubmarineView;
const seatOf = ({ view }: Device): string => view.seats.find(({ mine }) => mine)?.id ?? '';
const phaseOf = (device: Device): string | undefined =>
  device.view.match ? viewOf(device).phase.kind : undefined;
const orderOf = (device: Device): Order | undefined => viewOf(device).orders[seatOf(device)];
const panelOf = (device: Device) => viewOf(device).panels[seatOf(device)] ?? [];
const names = (device: Device): string[] => panelOf(device).map(({ picture }) => picture);
const ownerOf = (devices: readonly Device[], picture: string): Device => {
  const owner = devices.find((each) => names(each).includes(picture));
  if (!owner) {
    throw new Error(`Nobody has ${picture}`);
  }
  return owner;
};
/** Where a control goes, on the phone that has it: up before down, and the numbers in order. */
const placeOf = (owner: Device, { picture, kind, to }: Pick<Order, 'kind' | 'picture' | 'to'>) =>
  owner.page
    .locator(`[data-control="${picture}"]`)
    .getByRole('button')
    .nth(kind === 'dial' ? to - 1 : kind === 'lever' ? 1 - to : 0);
const axe = async ({ page }: Device): Promise<void> => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
};

test('each shouts what’s on somebody else’s phone, and no phone says whose', async ({ device }) => {
  const devices = [await device(), await device(), await device()];
  const [ana, leo, mia] = devices as [Device, Device, Device];
  const eva = await device();
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await eva.page.goto(url);
  await eva.page.getByRole('button', { name: 'Just watch' }).click();
  await ana.choose('Submarine', 'Little ones');
  await expect(leo.page.getByText('3 controls each, no numbers, calm, 3 depths')).toBeVisible();
  await ana.start();

  // Their own controls first, and nothing to do yet.
  await expect(ana.page.getByText('Look at your controls')).toBeVisible();
  const controls = ana.page.getByRole('list', { name: 'Your controls' });
  await expect(controls.getByRole('listitem')).toHaveCount(3);
  await axe(ana);
  await expect(ana.page.getByText('Shout it out!').first()).toBeVisible({ timeout: 10_000 });
  for (const each of devices) {
    const order = orderOf(each);
    expect(names(each)).not.toContain(order?.picture);
    await expect(each.page.locator(`[data-order="${order?.picture} ${order?.to}"]`)).toBeVisible();
  }
  await Promise.all([axe(ana), axe(eva)]);
  await expect(eva.page.getByRole('list', { name: 'The crew' })).toBeVisible();
  await expect(eva.page.getByRole('region', { name: 'Shout this' })).toHaveCount(0);

  // What nobody has asked for, on a phone that has something like that.
  const asked = devices.map((each) => orderOf(each)?.picture);
  const who =
    devices.find((each) => names(each).some((picture) => !asked.includes(picture))) ?? ana;
  const wrong = names(who).find((picture) => !asked.includes(picture));
  const control = who.page.locator(`[data-control="${wrong}"]`).getByRole('button');
  await control.and(who.page.locator('[aria-disabled="false"]')).first().click();
  await expect(who.page.getByText('Nobody asked for that!').first()).toBeVisible();
  await expect(who.page.getByText('Shout it out!').first()).toBeVisible();

  const order = orderOf(ana) as Order;
  const { done } = viewOf(ana);
  await placeOf(ownerOf(devices, order.picture), order).click();
  await expect.poll(() => viewOf(eva).done).toBe(done + 1);
  await expect.poll(() => orderOf(ana)?.picture).not.toBe(order.picture);

  // Nobody has been told of anything but their own, and what they had to shout.
  for (const each of devices) {
    const others = devices.filter((other) => other !== each).flatMap(names);
    const told = each.heard.join('\n');
    const shouted = new Set(
      [...told.matchAll(/"orders":\{"[^"]+":\{"picture":"([^"]+)"/g)].map(([, picture]) => picture),
    );
    for (const picture of others.filter((one) => !shouted.has(one))) {
      expect(told).not.toContain(`"picture":"${picture}"`);
    }
  }
  expect(eva.heard.join('\n')).not.toMatch(/"picture":/);
});

test('they all win at once, though one of them loses the connection', async ({ device }) => {
  test.slow();
  const devices = [await device(), await device({ reducedMotion: 'reduce' })];
  const [ana, leo] = devices as [Device, Device];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Submarine', 'Little ones');
  await ana.start();
  await expect.poll(() => phaseOf(ana)).toBe('ready');
  const depths = new Set<number>();
  let isLost = false;
  while (!ana.view.match?.result) {
    const { depth, obeyed } = viewOf(ana);
    depths.add(depth);
    const order = orderOf(ana);
    if (phaseOf(ana) !== 'working' || !order) {
      await ana.page.waitForTimeout(50);
      continue;
    }
    if (depth === 2 && !isLost) {
      isLost = true;
      await leo.lose();
      await ana.page.waitForTimeout(500);
      await leo.find();
      await expect.poll(() => viewOf(leo).depth, { timeout: 10_000 }).toBe(2);
      await expect.poll(() => phaseOf(leo), { timeout: 10_000 }).toBe('working');
    }
    await placeOf(leo, order).click();
    await expect.poll(() => viewOf(ana).obeyed).toBe(obeyed + 1);
  }
  expect([...depths]).toEqual([1, 2, 3]);
  const [everyone = []] = ana.view.match.result;
  expect(everyone).toHaveLength(2);
  for (const each of devices) {
    await expect(
      each.page.getByRole('heading', { name: 'You made it to the bottom!' }),
    ).toBeVisible();
    await expect(each.page.getByText('24 orders obeyed')).toBeVisible();
    await expect.poll(() => each.view.seats.map(({ wins }) => wins)).toEqual([1, 1]);
  }
  await axe(ana);
});

test('if nobody listens, they sink, and nobody has won', async ({ device }) => {
  test.slow();
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Submarine', 'Storm');
  await ana.start();
  await expect(ana.page.getByRole('list', { name: 'Your controls' })).toBeVisible();
  await expect(
    ana.page.getByRole('list', { name: 'Your controls' }).getByRole('listitem'),
  ).toHaveCount(6);
  const water = ana.page.getByRole('meter');
  await expect(water).toHaveAccessibleName('Water: 1 of 6', { timeout: 20_000 });
  await axe(ana);
  for (const { page } of [ana, leo]) {
    await expect(page.getByRole('heading', { name: 'You’ve sunk!' })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText('0 orders obeyed · 6 leaks')).toBeVisible();
  }
  expect(ana.view.seats.map(({ wins }) => wins)).toEqual([0, 0]);
});
