import { expect, test, type Page } from '@playwright/test';
import { DAY_TO_DOOR } from '../web/src/advent/calendar.ts';
import { stored } from './helpers.ts';

/** The day T4 (Das Gold des Drachen) is on for now (the order is provisional). */
const T4_DAY = DAY_TO_DOOR.indexOf('T4') + 1;

/** Opens the calendar as if today were `date` (the `?heute=` override). */
async function openCalendar(page: Page, date: string) {
  await page.goto(`/?heute=${date}#/advent`);
  await expect(page.getByTestId('advent-grid')).toBeVisible();
}

const door = (page: Page, day: number) => page.getByTestId(`advent-day-${day}`);
const left = async (page: Page) => {
  const box = page.getByTestId('dragon-left');
  return { lo: Number(await box.getAttribute('data-lo')), hi: Number(await box.getAttribute('data-hi')) };
};

async function guess(page: Page, value: number) {
  await page.getByTestId('dragon-input').fill(String(value));
  await page.getByTestId('dragon-guess').click();
}

/** Guesses the middle of the golden part until the dragon gives up; returns how many tries it took. */
async function halve(page: Page): Promise<number> {
  let tries = 0;
  while (!(await page.getByTestId('advent-next').isVisible())) {
    const { lo, hi } = await left(page);
    await guess(page, Math.floor((lo + hi) / 2));
    tries++;
    expect(tries).toBeLessThanOrEqual(20);
  }
  return tries;
}

test('the calendar is on Home; in November every door is still shut', async ({ page }) => {
  await page.goto('/?heute=2026-11-16#/');
  await expect(page.getByTestId('start-advent')).toContainText('Adventskalender');
  await expect(page.getByTestId('stats-advent')).toHaveText('Noch 15 Tage bis zum ersten Türchen.');
  await page.getByTestId('start-advent').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adventskalender');
  await expect(page.locator('.advent-door')).toHaveCount(24);
  await expect(page.locator('.advent-door[data-status="locked"]')).toHaveCount(24);
  await door(page, 1).click();
  await expect(page.getByTestId('advent-notice')).toHaveText('Geduld! Türchen 1 öffnet sich am 1. Dezember.');
  // Back goes home.
  await page.getByTestId('advent-back').click();
  await expect(page.getByTestId('start-advent')).toBeVisible();
});

test('in December the doors open day by day; unbuilt doors say so', async ({ page }) => {
  await page.goto('/?heute=2026-12-02#/');
  await expect(page.getByTestId('stats-advent')).toHaveText('Heute offen: Türchen 2');
  await openCalendar(page, '2026-12-02');
  await expect(page.getByTestId('advent-today')).toHaveText('Heute ist der 2. Dezember: Türchen 2 ist offen.');
  await expect(door(page, 3)).toHaveAttribute('data-status', 'locked');
  if (T4_DAY <= 2) await expect(door(page, T4_DAY)).toHaveAttribute('data-status', 'open');
  const other = T4_DAY === 1 ? 2 : 1;
  await expect(door(page, other)).toHaveAttribute('data-status', 'building');
  await door(page, other).click();
  await expect(page.getByTestId('advent-notice')).toContainText('wird noch gebaut');
});

test('T4: Hans’ dream, then guessing against the dragon who never commits, help, a lost round and a new one', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-24');
  await door(page, T4_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Das Gold des Drachen');
  await expect(page.getByTestId('advent-door')).toContainText('Im Glutberg haust der alte Drache Glutzahn.');
  await page.getByTestId('advent-next').click();

  // Schritt 1: Hans rät 1, 2, 3 …; the sun sets with 990 left.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Hans’ Art');
  await expect(page.getByTestId('dragon-after')).toContainText('noch 990 Zahlen sind möglich');
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '990');
  await page.getByTestId('advent-next').click();

  // Schritt 2: 700 → "weniger", 699 left (the dragon keeps the bigger side).
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Selbst raten');
  await expect(page.getByTestId('dragon-tries')).toHaveText('Die Sonne reicht noch für 10 Versuche.');
  await guess(page, 700);
  await expect(page.getByTestId('dragon-say')).toHaveText('700? „Weniger.“');
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '699');
  await expect(page.getByTestId('dragon-trail')).toHaveText('1.000 → 699');
  // A number he already ruled out wastes a try.
  await guess(page, 800);
  await expect(page.getByTestId('dragon-say')).toContainText('Das habe ich dir doch schon gesagt.');
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '699');
  // Nonsense costs nothing.
  await guess(page, 5000);
  await expect(page.locator('.dragon-problem')).toContainText('ganze Zahl von 1 bis 1.000');
  await expect(page.getByTestId('dragon-tries')).toHaveText('Die Sonne reicht noch für 8 Versuche.');
  // Waste the rest: the sun sets and he tells his trick.
  for (let i = 0; i < 8; i++) await guess(page, 1);
  await expect(page.getByTestId('dragon-after')).toContainText('Ich hatte mir gar keine Zahl gemerkt.');
  await expect(page.getByTestId('advent-next')).toBeHidden();

  // Again, with all three levels of help: the third marks the middle of the gold.
  await page.getByTestId('dragon-again').click();
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '1000');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('egal was der Drache sagt');
  await expect(page.getByTestId('dragon-help-mark')).toBeHidden();
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('beide Antworten gleich viel');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-help')).toBeDisabled();
  await expect(page.getByTestId('dragon-help-mark')).toBeVisible();
  await expect(page.getByTestId('dragon-help-mark')).toHaveAttribute('data-value', '500');
  await guess(page, 500);
  await expect(page.getByTestId('dragon-help-mark')).toHaveAttribute('data-value', '750');

  // Tapping the pile picks a number to guess.
  const bar = page.locator('.pile-bar');
  const box = (await bar.boundingBox())!;
  await bar.click({ position: { x: box.width * 0.75, y: box.height / 2 } });
  expect(Number(await page.getByTestId('dragon-input').inputValue())).toBeGreaterThan(1);
});

test('T4 to the end: halving wins in 10, the million in 20, then "Wo gibt es das heute?" and the Auflösung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-24');
  await door(page, T4_DAY).click();
  await page.getByTestId('advent-next').click();
  await page.getByTestId('advent-next').click();

  expect(await halve(page)).toBe(10);
  await expect(page.getByTestId('dragon-trail')).toHaveText('1.000 → 500 → 250 → 125 → 62 → 31 → 15 → 7 → 3 → 1 → 1');
  await expect(page.getByTestId('dragon-after')).toContainText('Ich hatte mir gar keine Zahl gemerkt.');
  await page.getByTestId('advent-next').click();

  // Schritt 3: the estimate is a choice with a scene; every choice leads on.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Neue Lage');
  await page.getByRole('button', { name: '2000' }).click();
  await expect(page.getByTestId('advent-scene')).toContainText('So lange scheint keine Sonne.');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Bis zu einer Million');
  await expect(page.getByTestId('dragon-tries')).toHaveText('Die Sonne reicht noch für 20 Versuche.');
  expect(await halve(page)).toBe(20);
  await expect(page.getByTestId('dragon-after')).toContainText('Gebraucht hast du 20 Versuche, getippt hattest du 2000.');
  await page.getByTestId('advent-next').click();

  // Wo gibt es das heute? A wrong answer gets a reply, the right one the Auflösung.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Von vorn Seite für Seite/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('So hat Hans geraten');
  await expect(page.getByTestId('advent-resolution')).toBeHidden();
  await page.getByRole('button', { name: /In der Mitte aufschlagen/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('binäre Suche');
  expect(await stored(page, 'advent')).toEqual({ finished: ['T4'] });
  // No points for doors.
  expect(await stored(page, 'points')).toBeNull();

  await page.getByTestId('advent-done').click();
  await expect(door(page, T4_DAY)).toHaveAttribute('data-status', 'finished');
});
