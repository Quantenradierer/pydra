import { CH0, solution } from './robot-ids.ts';
import { expect, test, type Page } from '@playwright/test';
import { fillCode, runFight, startFight, openGame } from './helpers.ts';

/** The fight is played, slowly, on the arena; the verdict only comes when it is over. And nothing on the task page is decoration. */

async function openTask(page: Page, step = 'first-contact', script = 'forward()\nfire()', solved: string[] = []) {
  await page.goto('/');
  await page.evaluate(([code, solved]) => localStorage.setItem('pydra.v1.robot', JSON.stringify({ solved, script: code, runs: 1, wins: 0 })), [script, solved] as const);
  await page.reload();
  await openGame(page, 'robot');
  await page.getByTestId(`robot-step-${step}`).click();
}

/** What a player sees changing during a fight: where the robots are, which line lights up, the step counter. */
const sample = (page: Page) =>
  page.evaluate(() => ({
    robots: [...document.querySelectorAll<HTMLElement>('.rb-unit')].map((u) => `${u.dataset.robot}:${u.style.left},${u.style.top}`).join(' '),
    line: document.querySelector('.robot-listing li.active')?.getAttribute('data-line') ?? '',
    where: `${document.querySelector('.robot-listing li.active')?.getAttribute('data-line') ?? ''}|${document.querySelector('[data-testid="robot-position"]')?.textContent ?? ''}|${document.querySelector('[data-testid="robot-narration"]')?.textContent ?? ''}`,
    hint: [...document.querySelectorAll('.robot-listing .robot-note-inline')].map((e) => e.textContent).join('|'),
    verdict: document.querySelector('[data-testid="robot-outcome"]') !== null && !document.querySelector('[data-testid="robot-result"]')!.hasAttribute('hidden'),
  }));

test('pressing "Kampf starten" plays the fight slowly: robots move, the line lights up, the verdict comes last', async ({ page }) => {
  await openTask(page, 'first-contact', 'forward()\nforward()\nfire()\nfire()');
  const before = await sample(page);
  const t0 = Date.now();
  await startFight(page);
  // Right after the click: the fight is running, no verdict, "Zum Ergebnis" instead of a result button.
  await expect(page.getByTestId('robot-play')).toHaveAttribute('aria-label', 'Pause');
  expect((await sample(page)).verdict).toBe(false);
  await expect(page.getByTestId('robot-skip')).toBeVisible();
  const samples = [await sample(page)];
  while (Date.now() - t0 < 5200) {
    await page.waitForTimeout(700);
    samples.push(await sample(page));
  }
  // Several different states in a row, not one jump: positions and the highlighted line change over time.
  expect(new Set(samples.map((s) => s.robots)).size).toBeGreaterThanOrEqual(3);
  expect(new Set(samples.map((s) => s.line)).size).toBeGreaterThanOrEqual(3);
  expect(new Set(samples.map((s) => s.where)).size).toBeGreaterThanOrEqual(5);
  expect(samples[0]!.robots).toBe(before.robots);
  // The verdict is hidden while it plays (the first samples) ...
  expect(samples.slice(0, 4).every((s) => !s.verdict)).toBe(true);
  // ... and appears on its own after the last step, together with the points and the "next" button.
  await expect(page.getByTestId('robot-outcome')).toContainText('Gewonnen!', { timeout: 20_000 });
  await expect(page.getByTestId('robot-next')).toBeVisible();
  // At about one step per second: 8 steps (4 lines + 4 rounds) took several seconds, not an instant.
  expect(Date.now() - t0).toBeGreaterThan(4000);
});

test('pause, one step and the speed button work while the fight is on; skipping shows the verdict at once', async ({ page }) => {
  await openTask(page);
  await startFight(page);
  await page.getByTestId('robot-play').click(); // pause
  await expect(page.getByTestId('robot-play')).toHaveAttribute('aria-label', 'Abspielen');
  const paused = await sample(page);
  await page.waitForTimeout(1800);
  expect(await sample(page)).toEqual(paused);
  await page.getByTestId('robot-step').click();
  expect((await sample(page)).where).not.toBe(paused.where);
  await expect(page.getByTestId('robot-outcome')).toBeHidden();
  await page.getByTestId('robot-speed').click();
  await expect(page.getByTestId('robot-speed')).toHaveText('⏱ schnell');
  await page.getByTestId('robot-skip').click();
  await expect(page.getByTestId('robot-outcome')).toBeVisible();
});

test('the points toast of a first win only comes with the verdict', async ({ page }) => {
  await openTask(page);
  await startFight(page);
  await page.waitForTimeout(1500);
  await expect(page.locator('.toast, [role="status"]:has-text("XP")')).toHaveCount(0);
  await page.getByTestId('robot-skip').click();
  await expect(page.getByText(/\+\d+ XP/)).toBeVisible();
});

test('nothing on the task page is decoration: no share, no automatic menu, no pictures row, the title is a task sentence', async ({ page }) => {
  for (const [lang, goal] of [['de', 'Zerstöre den Gegner.'], ['en', 'Destroy the enemy.']] as const) {
    await page.goto('/');
    await page.evaluate((l) => localStorage.setItem('pydra.v1.language', JSON.stringify(l)), lang);
    await openTask(page);
    await expect(page.getByTestId('robot-catch')).toContainText(goal);
    await expect(page.getByTestId('robot-catch')).not.toContainText(/Erster Kontakt|First Contact/);
    await expect(page.locator('.rb-vs, .rb-pictures, .robot-foes')).toHaveCount(0);
    await startFight(page);
    await page.getByTestId('robot-skip').click();
    await expect(page.getByTestId('robot-outcome')).toBeVisible();
    const text = (await page.locator('main.robot').innerText()).toLowerCase();
    for (const word of ['teilen', 'share', 'automatisch', 'automatic', 'continue automatically', 'teile']) expect(text, word).not.toContain(word);
    await expect(page.locator('main.robot [data-testid*="share"], main.robot [aria-label*="hare"], main.robot [aria-label*="eilen"]')).toHaveCount(0);
  }
});

test('a lost fight whose script ended does not play 200 empty rounds: the waiting is one step, the verdict comes in seconds', async ({ page }) => {
  await openTask(page, 'side-dummy', 'forward()\nfire()', ['first-contact']);
  const t0 = Date.now();
  await startFight(page);
  await expect(page.getByTestId('robot-outcome')).toContainText('Verloren', { timeout: 15_000 });
  expect(Date.now() - t0).toBeLessThan(12_000);
  await expect(page.getByTestId('robot-narration')).toHaveText('');
});

test('on a phone the verdict and the next button are scrolled into view when the fight ends', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await openTask(page, 'first-contact', 'forward()\nforward()\nfire()\nfire()');
  await startFight(page);
  await expect(page.getByTestId('robot-outcome')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('robot-next')).toBeInViewport({ ratio: 0.9 });
  await expect(page.getByTestId('robot-outcome')).toBeInViewport({ ratio: 0.9 });
});

test('pills: moving between challenges (pills, next button) never rewrites the script, a fix in progress stays', async ({ page }) => {
  await openTask(page, 'side-dummy', '', ['first-contact', 'side-dummy']);
  await page.getByTestId('robot-code').fill('forward()\nfire()\nfire()\nprint("x")');
  await page.getByTestId('level-3').click();
  await expect(page.getByTestId('robot-code')).toHaveValue('forward()\nfire()\nfire()\nprint("x")');
  await page.getByTestId('level-2').click();
  await page.getByTestId('level-1').click();
  await page.getByTestId('level-3').click();
  await expect(page.getByTestId('robot-code')).toHaveValue('forward()\nfire()\nfire()\nprint("x")');
});

test('"Aufgabe 1" is never ambiguous: the map card names the chapter, the next button when it changes chapter', async ({ page }) => {
  await page.goto('/');
  await page.evaluate((solved) => localStorage.setItem('pydra.v1.robot', JSON.stringify({ solved, script: 'forward()', runs: 0, wins: 0 })), CH0);
  await page.reload();
  await openGame(page, 'robot');
  await expect(page.getByTestId('robot-continue')).toContainText('Kapitel 1: Zahlen und Variablen · Aufgabe 1');
});

test('the arena shows each enemy\'s hit points: one bar segment per HP, so different HP looks different', async ({ page }) => {
  await openTask(page, 'sign-dummy', 'forward()', ['first-contact', 'side-dummy', 'move-and-turn', 'circle-dummy', 'tough-walker', 'roamer', 'dodge', 'turner', 'two-steps', 'far-dummy']);
  const segments = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.rb-unit.enemy')].map((u) => u.querySelectorAll('.rb-hp i').length).sort(),
  );
  expect(segments).toEqual([2, 2, 3]);
});

test('"Gegner-Code" shows the code the enemy really runs, steps through it, and brings the own script back', async ({ page }) => {
  await openTask(page, 'tough-walker', 'wait()', ['first-contact', 'side-dummy', 'move-and-turn', 'circle-dummy']);
  const listing = page.getByTestId('robot-listing');
  await page.getByTestId('robot-enemy-code').click();
  await expect(listing).toContainText('turn_right()');
  await expect(page.getByTestId('robot-code')).toBeHidden();
  await page.getByTestId('robot-step').click();
  await expect(listing.locator('li.active')).toHaveCount(1);
  expect(await page.locator('.rb-unit.rb-watched').count()).toBe(1);
  await page.getByTestId('robot-enemy-code').click();
  await expect(page.getByTestId('robot-code')).toHaveValue('wait()');
  await expect(page.locator('.rb-unit.rb-watched')).toHaveCount(0);
  // during and after a real fight the button swaps the listing, too
  await startFight(page);
  await page.getByTestId('robot-enemy-code').click();
  await expect(listing).toContainText('turn_right()');
  await page.getByTestId('robot-enemy-code').click();
  await expect(listing).toContainText('wait()');
  const box = await page.getByTestId('robot-enemy-code').boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('"Gegner-Code" is there only for an enemy with code: not for the dummies, and the first robot with code reads like the player\'s own', async ({ page }) => {
  await openTask(page, 'move-and-turn', 'forward()', ['first-contact', 'side-dummy']);
  await expect(page.getByTestId('robot-enemy-code')).toHaveCount(0);
  await page.getByRole('button', { name: 'Zurück', exact: true }).click();
  await page.evaluate(() => localStorage.setItem('pydra.v1.robot', JSON.stringify({ solved: ['first-contact', 'side-dummy', 'move-and-turn'], script: 'forward()', runs: 1, wins: 0 })));
  await page.reload();
  await openGame(page, 'robot');
  await page.getByTestId('robot-step-circle-dummy').click();
  await page.getByTestId('robot-enemy-code').click();
  const listing = page.getByTestId('robot-listing');
  await expect(listing).toContainText('while True:');
  await expect(listing).toContainText('forward()');
  await expect(listing).toContainText('turn_right()');
  await expect(listing.locator('li')).toHaveCount(3);
});

test('the duels after Chapter 0: enemies with short code that shoot back; timing, leaving the line and reading the code win', async ({ page }) => {
  const fight = async (script: string) => {
    await fillCode(page, script);
    await runFight(page);
    return page.getByTestId('robot-outcome');
  };
  const enemyCode = async () => {
    await page.getByTestId('robot-enemy-code').click();
    const code = await page.locator('.robot-listing li').allInnerTexts();
    await page.getByTestId('robot-enemy-code').click();
    return code.length;
  };
  // Quick Draw: the enemy code fits the box; firing early misses, the right moment wins.
  await openTask(page, 'roamer', solution('tough-walker'), CH0);
  expect(await enemyCode()).toBeLessThanOrEqual(6);
  await expect(await fight('fire()\nfire()\nfire()\nfire()')).toContainText('muss jeder Schuss treffen');
  await expect(await fight('wait()\nwait()\nfire()')).toContainText('Gewonnen! ★★★');
  // Out of the Line: a shoot-out costs a hit and does not count; the way round from the side wins.
  await page.getByTestId('robot-next').click();
  expect(await enemyCode()).toBeLessThanOrEqual(5);
  await expect(await fight('fire()\nfire()\nfire()')).toContainText('kein Schuss treffen');
  await expect(await fight(solution('dodge'))).toContainText('Gewonnen!');
  // Turner: the same way is hit by its shot to the east; waiting for it wins.
  await page.getByTestId('robot-next').click();
  await expect(await fight(solution('dodge'))).toContainText('kein Schuss treffen');
  await expect(await fight(solution('turner'))).toContainText('Gewonnen!');
});

test('distance() pays off: Runaway is fought from three starts; a fixed number wins one and loses the next, the measured d wins all', async ({ page }) => {
  await openTask(page, 'far-dummy', solution('two-steps'), [...CH0, 'roamer', 'dodge', 'turner', 'two-steps']);
  const starts = page.getByTestId('robot-starts');
  await expect(starts).toBeVisible();
  await expect(starts.locator('button')).toHaveCount(3);
  // Before the fight a tap on a start shows it: the runner stands in another row.
  const runnerTop = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.rb-unit.enemy')].map((u) => u.style.top).sort().join(' '));
  const first = await runnerTop();
  await page.getByTestId('robot-start-2').click();
  await expect(page.getByTestId('robot-start-2')).toHaveAttribute('aria-pressed', 'true');
  expect(await runnerTop()).not.toBe(first);
  // The hard-coded way: start 1 is won, start 2 decides and says why.
  await fillCode(page, 'forward(2)\nfire()\nfire()\nforward(4)\nturn_right()\nfire()\nfire()');
  await runFight(page);
  await expect(page.getByTestId('robot-outcome')).toContainText('Start 2 von 3:');
  await expect(page.getByTestId('robot-starts-note')).toContainText('feste Zahl');
  await expect(page.getByTestId('robot-start-1')).toHaveAttribute('data-mark', 'won');
  await expect(page.getByTestId('robot-start-2')).toHaveAttribute('data-mark', 'lost');
  // A played start can be watched again after the verdict.
  await page.getByTestId('robot-start-1').click();
  await expect(page.getByTestId('robot-start-1')).toHaveAttribute('aria-pressed', 'true');
  // Measured: every start is won.
  await fillCode(page, solution('far-dummy'));
  await runFight(page);
  await expect(page.getByTestId('robot-outcome')).toContainText('Gewonnen! Alle 3 Starts geschafft.');
  for (const k of [1, 2, 3]) await expect(page.getByTestId(`robot-start-${k}`)).toHaveAttribute('data-mark', 'won');
});

test('several starts play one after the other on the arena: the pill of the start being played is marked', async ({ page }) => {
  await openTask(page, 'far-dummy', solution('far-dummy'), [...CH0, 'roamer', 'dodge', 'turner', 'two-steps']);
  await startFight(page);
  await expect(page.getByTestId('robot-start-1')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('robot-start-1')).toBeDisabled();
  await expect(page.getByTestId('robot-start-2')).toHaveAttribute('aria-pressed', 'true', { timeout: 40_000 });
  await expect(page.getByTestId('robot-start-1')).toHaveAttribute('data-mark', 'won');
  await expect(page.getByTestId('robot-result')).toBeHidden();
  await page.getByTestId('robot-skip').click();
  await expect(page.getByTestId('robot-outcome')).toContainText('Alle 3 Starts');
  await expect(page.getByTestId('robot-start-3')).toHaveAttribute('aria-pressed', 'true');
});
