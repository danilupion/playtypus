import type { IncognitoView } from '@playtypus/games/incognito/incognito';

import AxeBuilder from '@axe-core/playwright';

import { type Device, expect, test } from './people.ts';

const viewOf = (device: Device): IncognitoView => device.view.match?.view as IncognitoView;
const phaseOf = (device: Device): string | undefined =>
  device.view.match ? viewOf(device).phase.kind : undefined;
const seatsOf = ({ view }: Device): string[] =>
  view.seats.filter(({ mine }) => mine).map(({ id }) => id);
const seatOf = (device: Device): string => seatsOf(device)[0] ?? '';
const nameOf = ({ view }: Device, seat: string): string =>
  view.seats.find(({ id }) => id === seat)?.name ?? '';
const secretOf = (device: Device): string | null | undefined =>
  viewOf(device).cards[seatOf(device)];

/** Whoever doesn't know the secret, and those who do. */
const sides = (devices: readonly Device[]): { it: Device; others: Device[] } => {
  const it = devices.find((each) => secretOf(each) === null);
  if (!it) {
    throw new Error('Nobody is incognito');
  }
  return { it, others: devices.filter((each) => each !== it) };
};
const axe = async ({ page }: Device): Promise<void> => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
};
const vote = async (device: Device, name: string): Promise<void> => {
  await device.page
    .getByRole('group', { name: 'Vote for' })
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .click();
};

/** Each gives the first picture they're offered, until there are no more to give. */
const giveClues = async (devices: readonly Device[]): Promise<void> => {
  const [first] = devices as [Device];
  while (phaseOf(first) === 'clue') {
    const { phase, given } = viewOf(first);
    const who = devices.find((each) => phase.kind === 'clue' && seatOf(each) === phase.seat);
    await who?.page
      .getByRole('group', { name: 'Clues to choose from' })
      .getByRole('button')
      .first()
      .click();
    await who?.page.getByRole('button', { name: 'Give this clue' }).click();
    await expect.poll(() => viewOf(first).given.length).toBe(given.length + 1);
  }
};

test('one of them doesn’t know the secret, and no phone says more than it should', async ({
  device,
}) => {
  const devices = [await device(), await device(), await device()];
  const [ana, leo, mia] = devices as [Device, Device, Device];
  const eva = await device();
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await eva.page.goto(url);
  await eva.page.getByRole('button', { name: 'Just watch' }).click();
  await ana.choose('Incognito', 'With pictures');
  await expect(leo.page.getByText('clues with pictures, twice round, 3 secrets')).toBeVisible();
  await ana.start();
  await expect.poll(() => devices.every((each) => phaseOf(each) === 'looking')).toBe(true);

  const { it, others } = sides(devices);
  const [knows, alsoKnows] = others as [Device, Device];
  const secret = secretOf(knows) ?? '';
  expect(secretOf(alsoKnows)).toBe(secret);
  await expect(it.page.getByText('You’re incognito!')).toBeVisible();
  await expect(it.page.getByText('It’s an animal')).toBeVisible();
  await expect(knows.page.locator(`[data-secret="${secret}"]`)).toBeVisible();
  // The same big words for all: they can be read from across the table.
  for (const { page } of devices) {
    await expect(page.getByText('Don’t tell anyone!')).toBeVisible();
  }
  await Promise.all([axe(it), axe(knows)]);
  await Promise.all(
    devices.map(async ({ page }) => page.getByRole('button', { name: 'I’ve seen it' }).click()),
  );
  await expect.poll(() => phaseOf(ana)).toBe('clue');

  // Out of sight from then on, but for whoever holds it.
  await expect(knows.page.locator('[data-secret]')).toHaveCount(0);
  const again = knows.page.getByRole('button', { name: 'Look again' });
  await again.hover();
  await knows.page.mouse.down();
  await expect(knows.page.locator(`[data-secret="${secret}"]`)).toBeInViewport({ ratio: 1 });
  await knows.page.mouse.up();
  await expect(knows.page.locator('[data-secret]')).toHaveCount(0);

  await giveClues(devices);
  await expect(eva.page.getByText('0 of 3 have voted')).toBeVisible();
  const name = nameOf(ana, seatOf(it));
  // They can change their mind until everyone has voted.
  await vote(knows, nameOf(ana, seatOf(alsoKnows)));
  await vote(knows, name);
  await expect(knows.page.getByText(`You’ve voted for ${name}.`, { exact: false })).toBeVisible();
  expect(viewOf(alsoKnows).phase).toMatchObject({ voted: [seatOf(knows)], mine: {} });
  await axe(knows);
  await vote(it, nameOf(ana, seatOf(knows)));

  // Nothing that has reached these browsers so far says what it is, or who they are.
  expect(it.heard.filter((text) => text.includes(`"${secret}"`))).toEqual([]);
  expect(eva.heard.filter((text) => text.includes(`"${secret}"`))).toEqual([]);
  for (const each of [...others, eva]) {
    expect(each.heard.filter((text) => /"incognito":"/.test(text))).toEqual([]);
  }

  await vote(alsoKnows, name);
  await expect(eva.page.getByText(`${name} has the most votes…`)).toBeVisible();
  await expect(it.page.getByText(`It was you, ${name}!`)).toBeVisible({ timeout: 10_000 });
  await expect(eva.page.getByText(`It was ${name}!`)).toBeVisible();
  const options = it.page.getByRole('group', { name: 'The secret is' });
  await expect(options.getByRole('button')).toHaveCount(8);
  await axe(it);
  await options.locator(`[data-picture="${secret}"]`).click();
  await it.page.getByRole('button', { name: 'It’s this one!' }).click();
  for (const { page } of [...devices, eva]) {
    await expect(page.getByText(`${name} guessed it!`)).toBeVisible();
    await expect(page.locator(`[data-secret="${secret}"]`)).toBeVisible();
  }
  expect(
    viewOf(ana)
      .players.map(({ points }) => points)
      .toSorted((a, b) => a - b),
  ).toEqual([0, 0, 1]);
  await axe(ana);
  // And there's another secret.
  await expect.poll(() => viewOf(ana).round, { timeout: 15_000 }).toBe(2);
});

test('with one phone for all, each looks when it’s in their hands', async ({ device }) => {
  test.slow();
  const ana = await device();
  const { page } = ana;
  await ana.open('Ana');
  await ana.add('Leo');
  await ana.add('Mia');
  await ana.add('Teo');
  await ana.choose('Incognito', 'Out loud');
  await expect(page.getByText('one word, out loud, twice round, 3 secrets')).toBeVisible();
  await page.getByRole('button', { name: 'Change', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('More options').click();
  await dialog.getByRole('group', { name: 'Clues from each of you' }).getByText('1').click();
  await dialog.getByRole('group', { name: 'Secrets' }).getByText('1').click();
  await dialog.getByRole('button', { name: 'Play this' }).click();
  await expect(page.getByText('one word, out loud, once round, 1 secret')).toBeVisible();
  await ana.start();
  await expect.poll(() => phaseOf(ana)).toBe('looking');

  const { order, cards } = viewOf(ana);
  for (const [index, seat] of order.entries()) {
    const name = nameOf(ana, seat);
    await expect(page.getByText(`Only ${name} can look!`)).toBeVisible();
    // Nobody can say they've seen it before they have.
    const seen = page.getByRole('button', { name: `${name} has seen it` });
    await expect(seen).toBeDisabled();
    await expect(page.locator('[data-secret]')).toHaveCount(0);
    const card = page.getByRole('button', { name: 'Hold to look' });
    const shown = page.locator(`[data-secret="${cards[seat] ?? 'incognito'}"]`);
    if (index === 0) {
      // With a key too.
      await card.focus();
      await page.keyboard.down('Enter');
      await expect(shown).toBeVisible();
      await page.keyboard.up('Enter');
    } else {
      await card.hover();
      await page.mouse.down();
      await expect(shown).toBeVisible();
      await page.mouse.up();
    }
    await expect(page.locator('[data-secret]')).toHaveCount(0);
    if (index === 0) {
      await axe(ana);
    }
    await seen.click();
  }
  for (const seat of order) {
    const name = nameOf(ana, seat);
    await expect(page.getByText(`${name}, one word!`)).toBeVisible();
    if (seat === order[1]) {
      await axe(ana);
    }
    await page.getByRole('button', { name: `${name} has said it` }).click();
  }

  // They all point at once, and somebody says whom.
  const it = order.find((seat) => cards[seat] === null) ?? '';
  const innocent = order.find((seat) => seat !== it) ?? '';
  await vote(ana, nameOf(ana, innocent));
  await axe(ana);
  await page.getByRole('button', { name: `It’s ${nameOf(ana, innocent)}!` }).click();
  await expect(page.getByText(`${nameOf(ana, innocent)} has the most votes…`)).toBeVisible();
  await expect(page.getByText(`${nameOf(ana, it)} got away!`)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('list', { name: 'How it ended' })).toBeVisible({ timeout: 20_000 });
  expect(ana.view.match?.result?.[0]).toEqual([it]);
});

test('whoever loses the connection comes back to the same secret', async ({ device }) => {
  const devices = [await device(), await device(), await device()];
  const [ana, leo, mia] = devices as [Device, Device, Device];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await mia.join(url, 'Mia');
  await ana.choose('Incognito', 'With pictures');
  await ana.start();
  await expect.poll(() => phaseOf(mia)).toBe('looking');
  const before = secretOf(mia);
  await mia.lose();
  for (const { page } of [ana, leo]) {
    await page.getByRole('button', { name: 'I’ve seen it' }).click();
  }
  await expect(ana.page.getByText('2 of 3 have looked')).toBeVisible();
  await mia.find();
  await expect(mia.page.locator(`[data-secret="${before ?? 'incognito'}"]`)).toBeVisible();
  // A reload is the same.
  await mia.page.reload();
  await mia.page.getByRole('button', { name: 'I’ve seen it' }).click();
  await expect.poll(() => phaseOf(ana)).toBe('clue');
  expect(secretOf(mia)).toBe(before);
  await giveClues(devices);
  expect(phaseOf(mia)).toBe('vote');
});
