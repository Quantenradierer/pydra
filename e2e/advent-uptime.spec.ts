import { expect, test, type Page } from '@playwright/test';

/** The game's test hook (view.ts): the state and a few calls. */
interface Up {
  G: { t: number; cust: number; stage: number; busy: unknown; servers: { name: string; tools: string[] }[] };
  step(secs: number): void;
  finishJob(): void;
  boxOf(name: string): { x: number; y: number; w: number; h: number } | null;
}
const up = <T>(page: Page, f: (u: Up) => T) => page.evaluate(`(${f.toString()})(window.__up)`) as Promise<T>;

/** Taps a server's tile in the overview (going back to it first if a page is open): its page opens. */
async function tapServer(page: Page, name: string) {
  const back = page.getByTestId('up-back');
  if (await back.isVisible()) await back.click();
  await page.getByTestId('up-srv-' + name).click();
}
/** Opens an area on the open page (text buttons). */
async function area(page: Page, name: string) {
  await page.getByTestId('up-tabs').getByRole('tab', { name }).click();
}

test('Uptime (door 24): pick a shop, tap a server, run a job, leave and resume, save and come back, then the door goes on', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-24').click();
  await expect(page.getByTestId('advent-door')).toHaveAttribute('data-door', 'UP');
  await expect(page.getByTestId('advent-door')).toContainText('Keller');
  await page.getByTestId('advent-next').click();

  // The game opens full screen with the product choice.
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect(page.getByTestId('up-pick')).toContainText('Was verkauft dein Shop?');
  await page.getByTestId('up-prod-0').click();
  await expect(page.getByTestId('up-pick')).toBeHidden();
  await expect(page.getByTestId('up-cust')).toHaveText('100');
  await expect(page.getByTestId('up-hint')).toContainText('Bücherladen ist live');
  // No tutorial: the game starts straight on the Keller's page, the clock runs; „Übersicht“ shows all places.
  await expect(page.getByTestId('up-tut')).toBeHidden();
  await expect(page.getByTestId('up-title')).toContainText('keller');
  await page.getByTestId('up-back').click();
  await expect(page.getByTestId('up-map')).toBeVisible();
  // the connections: a line from the internet into keller, and the way in named on the internet tile
  await expect(page.locator('.up-wires path.k-t').first()).toBeAttached();
  await expect(page.getByTestId('up-net')).toContainText('DNS → keller');
  await expect.poll(() => up(page, (u) => u.G.t)).toBeGreaterThan(0.5);
  const now = page.getByTestId('up-acts');
  // The soft start: only a few areas, no "Server mieten" yet.
  await tapServer(page, 'keller');
  await expect(page.getByTestId('up-title')).toContainText('keller');
  for (const t of ['Schutz', 'Überwachen', 'Werte', 'Server']) await expect(page.getByTestId('up-tabs')).not.toContainText(t);
  // A job: logrotate. "Was ist das?" explains the names on the cards.
  await area(page, 'Logs');
  await now.getByRole('button', { name: 'Was ist das?' }).click();
  await expect(page.getByTestId('up-what')).toContainText('Löscht alte Logs');
  await now.getByRole('button', { name: /^logrotate/ }).click();
  await expect(page.getByTestId('up-busy')).toContainText('logrotate einrichten');
  // While the admin is busy, a tap puts the next job in the queue („Danach“); ✕ takes it out again, then it runs next.
  const q = page.getByTestId('up-q');
  await expect(q).toBeHidden();
  await area(page, 'Shop & DB');
  await now.getByRole('button', { name: /^systemd/ }).click();
  await expect(q).toContainText('systemd einrichten');
  await expect(now.getByRole('button', { name: /^systemd/ })).toContainText('wartet');
  await expect(q).toContainText('Danach');
  await q.getByRole('button', { name: /streichen/ }).click();
  await expect(q).toBeHidden();
  await now.getByRole('button', { name: /^systemd/ }).click();
  await expect(q).toContainText('systemd einrichten');
  await page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/queue.png' : 'test-results/up-queue.png' });
  await up(page, (u) => u.finishJob());
  await expect(page.getByTestId('up-busy')).toContainText('systemd einrichten');
  await expect(q).toBeHidden();
  await up(page, (u) => u.finishJob());
  expect(await up(page, (u) => u.G.servers[0]!.tools.includes('sysd'))).toBe(true);
  await area(page, 'Logs');
  expect(await up(page, (u) => u.G.servers[0]!.tools.includes('logrotate'))).toBe(true);
  await expect(page.getByTestId('up-busy')).toHaveText('Du: frei');

  // A trouble's first time brings its lesson: an attacker on the Keller. The time stands while the player reads.
  await up(page, (u) => (u as unknown as { breakNow(k: string, s?: string): void }).breakNow('ssh', 'keller'));
  const tut = page.getByTestId('up-tut');
  await expect(tut).toContainText('Zum ersten Mal: Angreifer · 1 von 3');
  await expect(tut).toContainText('Zeit steht');
  const tw = await up(page, (u) => u.G.t);
  await page.waitForTimeout(500);
  expect(await up(page, (u) => u.G.t)).toBe(tw);
  await page.getByTestId('up-tut-go').click();
  await expect(tut).toContainText('2 von 3');
  // (the lesson opened the Keller's page; the fix stands in „Jetzt“, marked)
  await expect(page.getByTestId('up-title')).toContainText('keller');
  await expect(tut).toContainText('Tippe „IP');
  await now.locator('.act.tut').click();
  await expect(tut).toContainText('3 von 3', { timeout: 15_000 });
  await page.getByTestId('up-tut-go').click();
  await expect(tut).toBeHidden();
  expect(await up(page, (u) => (u.G as unknown as { seen: string[] }).seen)).toEqual(['ssh']);
  // The next attacker: no lesson.
  await up(page, (u) => (u as unknown as { breakNow(k: string, s?: string): void }).breakNow('ssh', 'keller'));
  await expect.poll(() => up(page, (u) => !!(u.G as unknown as { hacker: unknown }).hacker)).toBe(true);
  await page.waitForTimeout(500);
  await expect(tut).toBeHidden();
  await up(page, (u) => {
    (u.G as unknown as { hacker: unknown }).hacker = null;
  });

  // Tapping the HUD explains the numbers.
  await page.getByTestId('up-hud').click({ position: { x: 150, y: 20 } });
  await expect(page.getByTestId('up-acts')).toContainText('Umsatz');
  await expect(page.getByTestId('up-acts')).toContainText('Engpass');

  // Closing the game holds the world still; "Weiterspielen" goes on.
  await page.getByTestId('stage-exit').click();
  await expect(page.getByTestId('stage')).toBeHidden();
  const t0 = await up(page, (u) => u.G.t);
  await page.waitForTimeout(600);
  expect(await up(page, (u) => u.G.t)).toBe(t0);
  await page.getByTestId('stage-resume').click();
  await expect.poll(() => up(page, (u) => u.G.t)).toBeGreaterThan(t0);

  // The game is saved: after a reload the start screen offers to go on.
  await page.reload();
  await page.getByTestId('advent-day-24').click();
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('up-resume')).toContainText('Weiterspielen');
  await page.getByTestId('up-resume').click();
  expect(await up(page, (u) => u.G.servers[0]!.tools.includes('logrotate'))).toBe(true);

  // 400 customers: the Startup phase; the door may go on now.
  await up(page, (u) => {
    u.G.cust = 401;
    u.step(1);
  });
  await expect(page.getByTestId('up-hint')).toContainText('Phase Startup', { timeout: 15_000 });
  await expect(page.getByTestId('stage-exit')).toHaveClass(/ready/);
  await page.getByTestId('stage-exit').click();

  // No quiz: straight to the Auflösung.
  await expect(page.getByTestId('stage')).toBeHidden();
  await expect(page.getByTestId('advent-resolution')).toBeVisible();
  await expect(page.getByTestId('advent-resolution')).toContainText('Redundanz');
});

test('Uptime: new tabs arrive later and say „neu“; bankruptcy offers „Nochmal“; an old save opens everything', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-24').click();
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('up-prod-1')).toBeVisible();
  await up(page, (u) => (u as unknown as { pick(i: number, t: boolean): void }).pick(1, false));
  await expect(page.getByTestId('up-tut')).toBeHidden();

  // After 112 s with nothing down, "Überwachen" opens and is marked new until it is opened.
  await up(page, (u) => {
    (u as unknown as { pause(): void }).pause();
    for (const s of u.G.servers) (s as unknown as { leakRate: number; diskRate: number }).leakRate = 0;
    (u.G as unknown as { nextTrick: number }).nextTrick = 1e9;
    u.step(120);
  });
  expect(await up(page, (u) => (u.G as unknown as { unl: number }).unl)).toBe(1);
  await tapServer(page, 'keller');
  const neu = page.getByTestId('up-tabs').locator('button.new');
  // the page shows the areas as text buttons; the new ones say „neu“ (and do not open by themselves)
  await expect(page.getByTestId('up-tabs').getByRole('tab', { name: 'Werte' })).toBeVisible();
  // („Werte“ comes with the same step: CPU, RAM and Disk)
  await expect(neu).toHaveCount(2);
  await neu.filter({ hasText: 'Überwachen' }).click();
  await expect(page.getByTestId('up-acts')).toContainText('Uptime Kuma');
  // once looked at, only „Werte“ is still new
  await expect(neu).toHaveCount(1);
  await expect(neu).toContainText('Werte');

  // Bankruptcy before the Startup phase does not end the door: „Nochmal“ starts a new game.
  await up(page, (u) => {
    (u.G as unknown as { money: number; negT: number }).money = -1e6;
    (u.G as unknown as { money: number; negT: number }).negT = 14;
    (u as unknown as { play(): void }).play();
  });
  await expect(page.getByTestId('up-end')).toContainText('Pleite', { timeout: 30_000 });
  await expect(page.getByTestId('up-end')).toContainText('Startup');
  await expect(page.getByTestId('stage-next')).toBeHidden();
  await expect(page.getByTestId('stage-exit')).not.toHaveClass(/ready/);
  await page.getByTestId('up-again').click();
  await expect(page.getByTestId('up-end')).toBeHidden();
  await expect(page.getByTestId('up-tut')).toBeHidden();
  expect(await up(page, (u) => (u.G as unknown as { over: boolean; money: number }).over)).toBe(false);
  await expect(page.getByTestId('up-money')).toHaveText(/^4\d €$/);

  // A save from before the soft start (no unlock fields, the old tutorial's field): everything is open.
  await up(page, (u) => {
    // (also in the running game: closing the page saves it again)
    const g = u.G as unknown as Record<string, unknown>;
    for (const k of ['unl', 'unlT', 'fresh']) delete g[k];
    g.tut = 3;
    localStorage.setItem('pydra.advent.uptime.save', JSON.stringify(g));
  });
  await page.reload();
  await page.getByTestId('advent-day-24').click();
  await page.getByTestId('advent-next').click();
  await page.getByTestId('up-resume').click();
  await expect(page.getByTestId('up-tut')).toBeHidden();
  await tapServer(page, 'keller');
  await expect(page.getByTestId('up-tabs')).toContainText('Schutz');
  await expect(page.getByTestId('up-tabs')).toContainText('Backup');
});

test('Uptime: the first memory leak brings a lesson that cannot be skipped: what happened, the fix tap by tap, what prevents it', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-24').click();
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('up-prod-0')).toBeVisible();
  await up(page, (u) => {
    (u as unknown as { pick(i: number, t: boolean): void }).pick(0, false);
    (u.G as unknown as { nextTrick: number }).nextTrick = 1e9;
    (u.G.servers[0] as unknown as { leak: number }).leak = 95;
  });
  const tut = page.getByTestId('up-tut');
  // 1: what happened; the time stands while the player reads, the map shows the Keller
  await expect(tut).toContainText('Zum ersten Mal: Speicherleck · 1 von 3', { timeout: 10_000 });
  await expect(tut).toContainText('Zeit steht');
  await expect(page.getByTestId('up-tut-skip')).toHaveCount(0);
  await expect(page.getByTestId('up-title')).toContainText('keller');
  const t0 = await up(page, (u) => u.G.t);
  await page.waitForTimeout(500);
  expect(await up(page, (u) => u.G.t)).toBe(t0);
  await page.getByTestId('up-tut-go').click();
  // 2: the fix, guided: on the overview it names the server; the fix is marked right on its tile
  await expect(tut).toContainText('2 von 3');
  await page.getByTestId('up-back').click();
  await expect(tut).toContainText('Tippe „Neustarten“ bei keller');
  await expect(page.locator('[data-s="keller"] .fix.tut')).toBeVisible();
  await tapServer(page, 'keller');
  await expect(tut).toContainText('Tippe „Neustarten“');
  await page.getByTestId('up-acts').locator('.act.tut').click();
  // 3: what prevents it, and where
  await expect(tut).toContainText('3 von 3', { timeout: 15_000 });
  await expect(tut).toContainText('systemd: MemoryMax');
  // the page opens the area the text names and outlines the card
  await expect(page.getByTestId('up-tabs').locator('button.on')).toContainText('Shop & DB');
  await expect(page.getByTestId('up-acts').locator('.act.named')).toContainText('systemd: MemoryMax');
  await page.getByTestId('up-tut-go').click();
  await expect(tut).toBeHidden();
  expect(await up(page, (u) => (u.G as unknown as { seen: string[] }).seen)).toEqual(['leak']);
  // The next leak: no lesson.
  await up(page, (u) => {
    (u.G.servers[0] as unknown as { leak: number }).leak = 95;
  });
  await expect.poll(() => up(page, (u) => !!(u.G.servers[0] as unknown as { fail: unknown }).fail), { timeout: 10_000 }).toBe(true);
  await expect(tut).toBeHidden();
});
