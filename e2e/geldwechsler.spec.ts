import { expect, test, type Page } from '@playwright/test';

/** Opens day 1 (Der Geldwechsler) as if it were December 1 and goes to chapter 1's game. */
async function openDoor(page: Page) {
  await page.goto('/?heute=2026-12-01#/advent');
  await page.getByTestId('advent-day-1').click();
  await expect(page.getByTestId('advent-door')).toHaveAttribute('data-door', 'G1');
  await page.getByTestId('advent-next').click();
}

const count = async (page: Page) => Number((await page.getByTestId('sc-count').textContent())!.replace(/\D/g, ''));
const coin = (page: Page, l: string) => page.getByTestId(`sc-coin-${l}`);
const letters = async (page: Page, area: string) => (await page.locator(`[data-testid="${area}"] .sc-coin`).allTextContents()).map((t) => t[0]!);

/** No coin, mark or line may ever say "undefined" (or NaN). Checked after every tap. */
async function clean(page: Page) {
  const text = await page.getByTestId('scale').innerText();
  expect(text).not.toMatch(/undefined|NaN|null/);
}

async function tap(page: Page, id: string) {
  await page.getByTestId(id).click();
  await clean(page);
}

/** Weigh two coins by tapping both; says whether `a` is the lighter. */
async function weigh(page: Page, a: string, b: string): Promise<boolean> {
  await tap(page, `sc-coin-${a}`);
  await tap(page, `sc-coin-${b}`);
  const note = (await page.getByTestId('sc-note').textContent())!;
  const m = note.match(/^([A-J]) ist leichter als ([A-J])\./) ?? note.match(/Das weißt du schon: ([A-J]) < ([A-J])/);
  expect(m).not.toBeNull();
  return m![1] === a;
}

/** A player who only uses the scale: binary insertion of every coin on the table, then the unproven neighbours. */
async function solve(page: Page) {
  const solved = page.getByTestId('sc-solved');
  for (let guard = 0; guard < 40 && !(await solved.isVisible()); guard++) {
    const onTable = await letters(page, 'sc-table');
    if (onTable.length > 0) {
      const id = onTable[0]!;
      let lo = 0;
      let hi = (await letters(page, 'sc-shelf')).length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        const shelf = await letters(page, 'sc-shelf');
        if (await weigh(page, id, shelf[mid]!)) hi = mid;
        else lo = mid + 1;
      }
      await tap(page, `sc-coin-${id}`);
      await tap(page, `sc-gap-${lo}`);
      continue;
    }
    const marks = await page.locator('[data-testid^="sc-gap-"]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.mark));
    const i = marks.findIndex((m) => m === '?' || m === '>');
    if (i < 0) break;
    const shelf = await letters(page, 'sc-shelf');
    if (!(await weigh(page, shelf[i - 1]!, shelf[i]!))) {
      // Wrong way round (proven): swap by moving the heavier one behind.
      await tap(page, `sc-coin-${shelf[i - 1]!}`);
      await tap(page, `sc-gap-${i + 1}`);
    }
  }
  await expect(solved).toBeVisible();
}

test('Der Geldwechsler 1.1: weights are hidden, a chain gives "Das weißt du schon", solving shows the weights', async ({ page }) => {
  await openDoor(page);
  await expect(page.getByTestId('sc-goal')).toContainText('alle Münzen im Regal');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await expect(page.locator('.sc-w')).toHaveCount(0);
  await expect(page.getByTestId('scale')).not.toContainText(/\d+ g/);
  await expect(page.getByTestId('sc-best')).toHaveCount(0);
  // Weigh A with B, then A with C: whatever the weights are, the two answers may prove a third pair.
  await weigh(page, 'A', 'B');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 1');
  await expect(page.getByTestId('sc-slate')).toContainText(/[AB] < [AB]/);
  // Level 1 is A=23 B=9 C=31 D=17: B < A and A < C prove B < C.
  await weigh(page, 'A', 'C');
  await expect(page.getByTestId('sc-note')).toContainText('Daraus folgt auch: B < C');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 2');
  await weigh(page, 'B', 'C');
  await expect(page.getByTestId('sc-note')).toContainText('Das weißt du schon: B < C');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 2');
  // Placing is free and a green mark needs a proof.
  await tap(page, 'sc-coin-B');
  await tap(page, 'sc-gap-0');
  await tap(page, 'sc-coin-C');
  await tap(page, 'sc-gap-1');
  await expect(page.getByTestId('sc-gap-1')).toHaveAttribute('data-mark', '<');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 2');
  await expect(page.getByTestId('sc-solved')).toHaveCount(0);
  await solve(page);
  const n = await count(page);
  await expect(page.getByTestId('sc-best')).toHaveText(`Bestwert: ${n}`);
  await expect(page.getByTestId('sc-hint')).toContainText('erster Versuch');
  await expect(page.locator('[data-testid="sc-shelf"] .sc-w')).toHaveText(['9 g', '17 g', '23 g', '31 g']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByTestId('scale-explain')).toBeVisible();
  await page.getByTestId('sc-again').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await expect(page.locator('.sc-w')).toHaveCount(0);
});

test('Der Geldwechsler: lucky placing without weighing does not solve it', async ({ page }) => {
  await openDoor(page);
  for (const l of ['B', 'D', 'A', 'C']) {
    await tap(page, `sc-coin-${l}`);
    await tap(page, `sc-gap-${(await letters(page, 'sc-shelf')).length}`);
  }
  await expect(page.getByTestId('sc-solved')).toHaveCount(0);
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
});

test('Der Geldwechsler: through all four chapters, then "Wo gibt es das heute?"', async ({ page }) => {
  await openDoor(page);
  await solve(page);
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('scale')).toHaveAttribute('data-chapter', '2');
  // Two rows of 3, each proven in order: green marks inside the rows without a single weighing.
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await expect(page.locator('[data-testid="sc-table"] .sc-pairmark', { hasText: '<' })).toHaveCount(4);
  await solve(page);
  expect(await count(page)).toBeLessThanOrEqual(8);
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('scale')).toHaveAttribute('data-chapter', '3');
  // The Teiler: every other coin is weighed once with it and goes left or right.
  await tap(page, 'sc-divider');
  await tap(page, 'sc-coin-A');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  for (const l of 'BCDEFG') await tap(page, `sc-coin-${l}`);
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 6');
  await expect(page.getByTestId('sc-split')).toHaveCount(0);
  await solve(page);
  expect(await count(page)).toBeLessThan(21);
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('scale')).toHaveAttribute('data-chapter', '4');
  await solve(page);
  await page.getByTestId('advent-next').click();
  await page.getByTestId('advent-answer-0').waitFor();
  await page.locator('[data-testid^="advent-answer-"][data-correct="true"]').click();
  await expect(page.getByTestId('advent-resolution')).toBeVisible();
  await page.getByTestId('advent-done').click();
  await expect(page.getByTestId('advent-day-1')).toHaveAttribute('data-status', 'finished');
});

test('Der Geldwechsler 2.3: one weighing of the two ends and the chains do the rest', async ({ page }) => {
  await openDoor(page);
  await solve(page);
  await page.getByTestId('advent-next').click();
  await page.getByTestId('sc-level-3').click();
  await weigh(page, 'D', 'E');
  for (const l of 'ABCDEFGH') {
    await tap(page, `sc-coin-${l}`);
    await tap(page, `sc-gap-${(await letters(page, 'sc-shelf')).length}`);
  }
  await expect(page.getByTestId('sc-solved')).toBeVisible();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 1');
});
