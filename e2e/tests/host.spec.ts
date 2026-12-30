import { expect, test } from './people.ts';

test('whoever is removed is out, and can’t come back', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await ana.page.getByRole('button', { name: /Leo/ }).click();
  await ana.page.getByRole('button', { name: 'Remove from the room' }).click();
  await expect(leo.page.getByRole('link', { name: 'Go home' })).toBeVisible();
  await expect.poll(() => ana.view.seats.map(({ name }) => name)).toEqual(['Ana']);
  await leo.page.goto(url);
  await expect(leo.page.getByRole('link', { name: 'Go home' })).toBeVisible();
});

test('a locked room lets nobody else in, and those inside can still reload', async ({ device }) => {
  const [ana, leo, mia] = [await device(), await device(), await device()];
  const url = await ana.open('Ana');
  await leo.join(url, 'Leo');
  await ana.page.getByRole('button', { name: 'Room options' }).click();
  await ana.page.getByRole('button', { name: 'Lock the room' }).click();
  await expect(leo.page.getByText('Locked: nobody else can come in')).toBeVisible();
  await mia.page.goto(url);
  await expect(mia.page.getByRole('link', { name: 'Go home' })).toBeVisible();
  await leo.page.reload();
  await expect(leo.page.getByText('Waiting for Ana to start')).toBeVisible();
});

test('a guest has none of the host’s buttons', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  const { page } = leo;
  await expect(page.getByRole('button', { name: 'Change', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open the packs' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Ana/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Room options' }).click();
  await expect(page.getByRole('button', { name: 'Lock the room' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Leave the room' })).toBeVisible();
});

test('a reaction reaches everyone, and is said to whoever can’t see it', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.start();
  await expect(leo.board).toBeVisible();
  await leo.page.getByRole('button', { name: 'Reactions and room' }).click();
  await leo.page.getByRole('button', { name: 'Laughing' }).click();
  await expect(ana.page.getByRole('log')).toHaveText(/Leo: Laughing/);
});

test('playing again deals another match to the same people', async ({ device }) => {
  const [ana, leo] = [await device(), await device()];
  await leo.join(await ana.open('Ana'), 'Leo');
  await ana.choose('Knockout');
  await ana.start();
  const again = ana.page.getByRole('button', { name: 'Play again' });
  while (!(await again.isVisible())) {
    for (const [{ page }, hand] of [
      [ana, /^Rock/],
      [leo, /^Paper/],
    ] as const) {
      const button = page.getByRole('button', { name: hand });
      if (await button.isEnabled().catch(() => false)) {
        await button.click({ timeout: 1000 }).catch(() => undefined);
      }
    }
    await ana.page.waitForTimeout(100);
  }
  await expect(ana.page.getByRole('heading', { name: 'Leo wins!' })).toBeVisible();
  await again.click();
  await expect(leo.page.getByText('Choose, Leo')).toBeVisible();
  await expect(leo.page.getByRole('list', { name: 'How it ended' })).toHaveCount(0);
});

test('the options stay open, even when what’s chosen is one of the quick choices', async ({
  device,
}) => {
  const ana = await device();
  await ana.open('Ana');
  await ana.page.getByRole('button', { name: 'Change', exact: true }).click();
  const dialog = ana.page.getByRole('dialog');
  await dialog.getByText('More options').click();
  const groups = dialog.getByRole('group', { name: 'Find groups of' });
  // Three is what "Threes" is, four is nothing in particular, and two is "Classic".
  for (const [size, preset] of [
    ['3', 'Threes'],
    ['4', null],
    ['3', 'Threes'],
    ['2', 'Classic'],
  ] as const) {
    await groups.getByText(size, { exact: true }).click();
    await expect(groups.getByRole('radio', { name: size, exact: true })).toBeChecked();
    if (preset !== null) {
      await expect(dialog.getByRole('radio', { name: preset, exact: true })).toBeChecked();
    }
    await expect(groups).toBeVisible();
  }
  // Nor does a touch outside throw it all away.
  await ana.page.mouse.click(5, 5);
  await expect(groups).toBeVisible();
  // It's folded by whoever opened it, and by nobody else.
  await dialog.getByText('More options').click();
  await expect(groups).toBeHidden();
});
