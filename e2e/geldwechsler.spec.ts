import { expect, test, type Page } from '@playwright/test';

/** Opens day 1 (Der Geldwechsler) as if it were December 1 and goes to chapter `n`'s game. */
async function openDoor(page: Page) {
  await page.goto('/?heute=2026-12-01#/advent');
  await page.getByTestId('advent-day-1').click();
  await expect(page.getByTestId('advent-door')).toHaveAttribute('data-door', 'G1');
  await page.getByTestId('advent-next').click();
}

/** Is there an enabled element with this test id right now (no waiting)? */
const ready = async (page: Page, id: string) => (await page.locator(`[data-testid="${id}"]:not([disabled])`).count()) > 0;

const count = async (page: Page) => Number((await page.getByTestId('sc-count').textContent())!.replace(/\D/g, ''));

/** Chapters 1 and 2: weigh every coin with the first substack's top (or bottom), else start a stack; then merge the first two. */
async function solveStacks(page: Page, chapter: 1 | 2) {
  const solved = page.getByTestId('sc-solved');
  for (let guard = 0; guard < 400 && !(await solved.isVisible()); guard++) {
    if (await ready(page, 'sc-old-top')) await page.getByTestId('sc-old-top').click();
    else if (await ready(page, 'sc-top-0')) {
      await page.getByTestId('sc-top-0').click();
      // Heavier: it stays in the hand (the buttons are locked for a moment while the scale shows it).
      await page.waitForTimeout(500);
      if (chapter === 2 && (await page.getByTestId('sc-hand').locator('.sc-coin').count()) > 0) {
        await page.getByTestId('sc-bottom-0').click();
        await page.waitForTimeout(500);
      }
      if ((await page.getByTestId('sc-hand').locator('.sc-coin').count()) > 0) await page.getByTestId('sc-newsub').click();
    } else if (await ready(page, 'sc-newsub')) await page.getByTestId('sc-newsub').click();
    else if (await ready(page, 'sc-sub-0')) {
      await page.getByTestId('sc-sub-0').click();
      await page.getByTestId('sc-sub-1').click();
    } else await page.waitForTimeout(50); // the scale is showing a weighing
  }
  await expect(solved).toBeVisible();
}

/** Chapter 3: draw a divider, weigh every coin with it, open a pile, until the row is sorted. */
async function solveDivider(page: Page) {
  const solved = page.getByTestId('sc-solved');
  for (let guard = 0; guard < 600 && !(await solved.isVisible()); guard++) {
    if (await ready(page, 'sc-draw')) await page.getByTestId('sc-draw').click();
    else if (await ready(page, 'sc-weigh-divider')) await page.getByTestId('sc-weigh-divider').click();
    else if (await ready(page, 'sc-old-top')) await page.getByTestId('sc-old-top').click();
    else {
      const pile = page.locator('[data-testid^="sc-pile-"]:not([disabled])').first();
      if ((await pile.count()) > 0) await pile.click();
      else await page.waitForTimeout(50);
    }
  }
  await expect(solved).toBeVisible();
}

test('Der Geldwechsler: the goal is in the picture, only weighings are counted, Nochmal restores the stack', async ({ page }) => {
  await openDoor(page);
  await expect(page.getByTestId('advent-door')).toContainText('Sortiere den Stapel: die leichteste Münze nach oben.');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await expect(page.getByTestId('sc-best')).toHaveCount(0);
  await expect(page.locator('[data-testid="sc-old"] .sc-coin')).toHaveCount(5);
  // Taking a coin and starting a stack are free; the first weighing counts.
  await page.getByTestId('sc-old-top').click();
  await expect(page.getByTestId('sc-hand')).toContainText('17 g');
  await page.getByTestId('sc-newsub').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await page.getByTestId('sc-old-top').click();
  await expect(page.getByTestId('sc-hand')).toContainText('9 g');
  await page.getByTestId('sc-top-0').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 1');
  await expect(page.getByTestId('sc-scale')).toContainText('9 g < 17 g');
  // The picture says what the weighing did.
  await expect(page.getByTestId('sc-note')).toHaveText('9 g ist leichter: sie liegt obenauf.');
  // Nochmal (via level tab) restores the stack and the counter.
  await page.getByTestId('sc-level-1').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await expect(page.locator('[data-testid="sc-old"] .sc-coin')).toHaveCount(5);
  await solveStacks(page, 1);
  const n = await count(page);
  await expect(page.getByTestId('sc-best')).toHaveText(`Bestwert: ${n}`);
  await expect(page.getByTestId('sc-hint')).toContainText('Sortiert');
  await expect(page.getByTestId('sc-hint')).toContainText('erster Versuch');
  const weights = await page.locator('[data-testid="sc-new"] .sc-coin').allTextContents();
  expect(weights).toEqual(['9 g', '12 g', '17 g', '23 g', '30 g']);
  await page.getByTestId('sc-again').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await expect(page.locator('[data-testid="sc-old"] .sc-coin')).toHaveCount(5);
  await expect(page.getByTestId('sc-best')).toHaveText(`Bestwert: ${n}`);
  // The folded card appears once a level of the chapter is solved.
  await expect(page.getByTestId('scale-explain')).toBeVisible();
});

test('Der Geldwechsler: through all four chapters, then "Wo gibt es das heute?"', async ({ page }) => {
  await openDoor(page);
  await solveStacks(page, 1);
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('sc-scale')).toBeVisible();
  await expect(page.getByTestId('scale')).toHaveAttribute('data-chapter', '2');
  await solveStacks(page, 2);
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('scale')).toHaveAttribute('data-chapter', '3');
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await page.getByTestId('sc-draw').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await page.getByTestId('sc-old-top').click();
  await page.getByTestId('sc-weigh-divider').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 1');
  await page.getByTestId('sc-level-1').click();
  await expect(page.getByTestId('sc-count')).toHaveText('Wägungen: 0');
  await solveDivider(page);
  const n = await count(page);
  expect(n).toBeGreaterThanOrEqual(4);
  expect(n).toBeLessThanOrEqual(10);
  await expect(page.locator('[data-testid="sc-new"] .sc-coin')).toHaveText(['9 g', '12 g', '17 g', '23 g', '30 g']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByTestId('advent-next').click();
  await expect(page.getByTestId('scale')).toHaveAttribute('data-chapter', '4');
  await expect(page.getByTestId('sc-want')).toHaveText('Gesucht: Platz 4 von 7, von leicht nach schwer.');
  await solveDivider(page);
  await expect(page.getByTestId('sc-hint')).toContainText('Gefunden: 23 g liegt auf Platz 4');
  await expect(page.locator('[data-testid="sc-new"] .sc-coin')).toHaveText(['23 g']);
  await page.getByTestId('advent-next').click();
  await page.getByTestId('advent-answer-0').waitFor();
  await page.locator('[data-testid^="advent-answer-"][data-correct="true"]').click();
  await expect(page.getByTestId('advent-resolution')).toBeVisible();
  await page.getByTestId('advent-done').click();
  await expect(page.getByTestId('advent-day-1')).toHaveAttribute('data-status', 'finished');
});
