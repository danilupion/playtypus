import type { Server } from 'node:http';

import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

import { apiEnv, originOf, STACKS } from '../env.ts';
import { startGateway } from '../gateway.ts';
import { type Device, expect, inTurn, test } from './people.ts';

// The server goes away in the middle of a match, asked to (a deployment) or not (a power cut). It has an API of its own,
// so the other tests don't notice.
const stack = STACKS.restarts;
test.use({ baseURL: originOf(stack) });
test.describe.configure({ mode: 'serial' });
test.skip(({ isMobile }) => !isMobile, 'It’s the server’s: once is enough');

let api: ChildProcess;
let gateway: Server;

const startApi = async (): Promise<void> => {
  api = spawn('node', ['dist/server.js'], {
    cwd: fileURLToPath(new URL('../../apps/api', import.meta.url)),
    env: { ...process.env, ...apiEnv(stack) },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  await expect
    .poll(
      async () =>
        fetch(`http://127.0.0.1:${stack.api}/healthz`).then(
          ({ ok }) => ok,
          () => false,
        ),
      { intervals: [50], timeout: 15_000 },
    )
    .toBe(true);
};
const stopApi = async (signal: 'SIGKILL' | 'SIGTERM'): Promise<void> => {
  const gone = once(api, 'exit');
  api.kill(signal);
  await gone;
};

test.beforeAll(async () => {
  gateway = startGateway(stack);
  await startApi();
});
test.afterAll(async () => {
  await stopApi('SIGTERM');
  gateway.closeAllConnections();
  gateway.close();
});

for (const signal of ['SIGTERM', 'SIGKILL'] as const) {
  test(`a match goes on after ${signal}, clock and all`, async ({ device }) => {
    const [ana, leo] = [await device(), await device()];
    await leo.join(await ana.open('Ana'), 'Leo');
    await ana.choose('Quick');
    await ana.start();
    const [playing, other] = (await inTurn(ana, leo)) as [Device, Device];
    await playing.card(0).click();
    await expect(other.card(0)).not.toHaveAccessibleName(/face down$/);
    const before = await other.cards();
    const { match } = playing.view;
    const left = (view: typeof playing.view): number => {
      const { view: board, clock } = view.match ?? { view: { phase: { until: 0 } }, clock: 0 };
      return (board as { phase: { until: number } }).phase.until - clock;
    };
    const had = left(playing.view);
    expect(had).toBeGreaterThan(0);
    // What's been told has been saved a moment later.
    await playing.page.waitForTimeout(300);

    await stopApi(signal);
    await expect(playing.page.getByText('Reconnecting…')).toBeVisible();
    const heard = playing.heard.length;
    await startApi();
    for (const { page } of [playing, other]) {
      await expect(page.getByText('Reconnecting…')).toBeHidden({ timeout: 10_000 });
    }
    expect(playing.heard.length).toBeGreaterThan(heard);
    expect(await other.cards()).toEqual(before);
    expect(playing.view.match?.players).toEqual(match?.players);
    // The time the server was away counts for nobody: the turn has what was left of it, and no more.
    await expect.poll(() => playing.view.match?.running).toBe(true);
    expect(left(playing.view)).toBeLessThanOrEqual(had);
    expect(left(playing.view)).toBeGreaterThan(had - 5000);
    await playing.card(1).click();
    await expect(other.card(1)).not.toHaveAccessibleName(/face down$/);
  });
}
