import { expect, test, type Page } from '@playwright/test';

/** Opens the calendar as if today were `date` (the `?heute=` override). */
async function openCalendar(page: Page, date: string) {
  await page.goto(`/?heute=${date}#/advent`);
  await expect(page.getByTestId('advent-grid')).toBeVisible();
}

const door = (page: Page, day: number) => page.getByTestId(`advent-day-${day}`);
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
  await expect(page.getByTestId('advent-today')).toHaveText('Heute ist der 2. Dezember: Türchen 2 ist offen – Das Losungswort.');
  // The doors hang on a fir as a search tree: 11 alone on top under the star, 1 at the bottom left, 24 at the bottom
  // right; today's door glows.
  const y = async (day: number) => (await door(page, day).boundingBox())!.y;
  const x = async (day: number) => (await door(page, day).boundingBox())!.x;
  expect(await y(11)).toBeLessThan(await y(16));
  expect(await y(10)).toBe(await y(16));
  expect(await x(10)).toBeLessThan(await x(16));
  expect(await y(6)).toBeLessThan(await y(3));
  expect(await y(24)).toBe(await y(1));
  expect(await x(1)).toBeLessThan(await x(24));
  expect(await y(2)).toBeLessThan(await y(1));
  for (const day of [1, 11, 24]) expect((await door(page, day).boundingBox())!.width).toBeGreaterThanOrEqual(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(door(page, 2)).toHaveClass(/today/);
  await expect(door(page, 2)).toHaveAttribute('aria-current', 'date');
  await expect(door(page, 1)).not.toHaveClass(/today/);
  await expect(door(page, 3)).toHaveAttribute('data-status', 'locked');
  // Days 1 and 2 have their doors; an open day whose door is not built yet says so.
  await expect(door(page, 1)).toHaveAttribute('data-status', 'open');
  await openCalendar(page, '2026-12-08');
  await expect(door(page, 8)).toHaveAttribute('data-status', 'building');
  await door(page, 8).click();
  await expect(page.getByTestId('advent-notice')).toContainText('wird noch gebaut');
});

test('Lichterkette: always there, even in November; search a number, step by step, found or not; no door opens', async ({ page }) => {
  test.setTimeout(90_000);
  await openCalendar(page, '2026-11-20');
  await page.getByTestId('advent-lights').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lichterkette');
  const say = page.getByTestId('lights-say');
  // Only the search: the keypad right away, no order card, no wishes.
  await expect(say).toHaveText('Die Türchen hängen sortiert: links die kleineren Zahlen, rechts die größeren. Such dir eine Zahl aus, irgendeine!');
  await expect(page.getByTestId('lights-search')).toBeVisible();
  await expect(page.locator('[data-testid="lights-card"], [data-testid="lights-action"], [data-testid^="lights-tag-"]')).toHaveCount(0);
  await expect(page.getByTestId('lights-explain')).toBeHidden();
  const cmp = page.getByTestId('lights-cmp');
  await expect(cmp).toBeHidden();
  // The keypad, the number and Suchen fit on the phone screen below the tree; nothing to scroll.
  const go = page.getByTestId('lights-search-go');
  const goBox = (await go.boundingBox())!;
  // Where Suchen sits on the page (independent of scrolling): it must not move between searches.
  const goAt = () => go.evaluate((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height]; });
  const goFirst = await goAt();
  expect(goBox.y + goBox.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  const key = (k: string) => page.getByTestId(`lights-key-${k}`);
  const value = page.getByTestId('lights-search-value');
  // No leading zeros, at most three digits, ⌫ takes one back.
  await key('0').click();
  await key('2').click();
  await key('5').click();
  await key('5').click();
  await expect(value).toHaveText('255');
  await key('back').click();
  await expect(value).toHaveText('25');
  // Not on the tree: 25 > 11 goes right, and right again at every candle down to 24, whose right branch is empty.
  await go.click();
  await expect(go).toHaveText('Schneller');
  await expect(key('1')).toBeDisabled();
  await expect(cmp).toHaveText('25>11↘');
  await expect(cmp).toHaveAttribute('data-day', '11');
  await expect(say).toHaveText('25 ist größer als 11. Größere Zahlen hängen rechts, also nach rechts.');
  await expect(page.locator('.advent-tree-node[data-day="10"]')).toHaveClass(/lt-skip/);
  await expect(say).toHaveText('Die 25 hängt nicht am Baum. Das war nach 6 von 24 Kerzen klar.', { timeout: 15_000 });
  await expect(cmp).toHaveText('25>24↘leer');
  await expect(page.getByTestId('lights-count')).toHaveText('6 von 24 Kerzen angeschaut');
  await expect(page.locator('.advent-tree-node.lt-lit')).toHaveCount(6);
  await expect(page.locator('.advent-tree-node.lt-skip')).toHaveCount(18);
  await expect(page.getByTestId('lights-vs-tree')).toHaveText('6');
  // Then the same number one by one, door 1, 2, 3, …: not on the tree, so all 24.
  await expect(say).toHaveText('Und jetzt ohne den Baum: der Reihe nach, 1, 2, 3 … Wo ist die 25?');
  await expect(go).toHaveText('Schneller');
  await expect(page.getByTestId('advent-tree')).not.toHaveAttribute('data-running', '1', { timeout: 20_000 });
  await expect(page.getByTestId('lights-vs-tree')).toHaveText('6');
  await expect(page.getByTestId('lights-vs-row')).toHaveText('24');
  await expect(say).toHaveText('Am Baum 6 Kerzen, der Reihe nach 24. Der Reihe nach merkst du erst ganz am Ende, dass die 25 fehlt.');
  await expect(page.locator('.advent-tree-node.lt-row')).toHaveCount(24);
  await expect(go).toHaveText('Suchen');
  // "Was steckt dahinter?" after the first search: the search tree, the search as Python.
  await page.getByTestId('lights-explain').locator('summary').click();
  await expect(page.getByTestId('lights-explain')).toContainText('Suchbaum');
  await expect(page.getByTestId('lights-code')).toContainText('def suche(kerze, zahl):');
  await expect(page.getByTestId('lights-explain-row')).toContainText('lineare Suche');
  await expect(page.getByTestId('lights-code-row')).toContainText('for t in tuerchen:');
  // Again right away, nothing to clear: the next digit starts a new number; 14 is there, five candles down. Nothing moved.
  await key('1').click();
  await expect(value).toHaveText('1');
  await key('4').click();
  await go.click();
  expect(await goAt()).toEqual(goFirst);
  await go.click();
  await expect(say).toHaveText('Gefunden! Nur 5 von 24 Kerzen angeschaut.', { timeout: 15_000 });
  // Schneller still works one by one.
  await expect(say).toHaveText(/^Und jetzt ohne den Baum/);
  await expect(page.getByTestId('advent-tree')).not.toHaveAttribute('data-running', '1', { timeout: 10_000 });
  await expect(page.getByTestId('lights-vs-tree')).toHaveText('5');
  await expect(page.getByTestId('lights-vs-row')).toHaveText('14');
  await expect(say).toHaveText('Am Baum 5 Kerzen, der Reihe nach 14. Am Baum fällt bei jeder Kerze ein ganzer Ast weg.');
  await expect(page.locator('.advent-tree-node[data-day="14"]')).toHaveClass(/lt-found/);
  await expect(page.locator('.advent-tree-node.lt-row')).toHaveCount(14);
  await expect(page.getByTestId('lights-explain')).toHaveAttribute('open', '');
  await expect(page.getByTestId('lights-explain-last')).toContainText('Deine Suche nach 14: 5 von 24');
  await expect(page.getByTestId('lights-explain-row')).toContainText('bei 14 waren das 14');
  expect(await goAt()).toEqual(goFirst);

  // No door opened: all still shut in November, and tapping one says so.
  await expect(page.locator('.advent-door[data-status="locked"]')).toHaveCount(24);
  await door(page, 1).click();
  await expect(page.getByTestId('advent-notice')).toHaveText('Geduld! Türchen 1 öffnet sich am 1. Dezember.');
  // The way out: back to the calendar's fir.
  await page.getByTestId('lights-to-tree').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adventskalender');
  await expect(page.getByTestId('advent-grid')).toBeVisible();
});

test('Lichterkette: the doors keep their look and still answer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-08');
  await page.getByTestId('advent-lights').click();
  // A small number goes left: 3 < 11, 3 < 10, 3 < 6, then 3 itself.
  await page.getByTestId('lights-key-3').click();
  await page.getByTestId('lights-search-go').click();
  await expect(page.getByTestId('advent-tree')).not.toHaveAttribute('data-running', '1', { timeout: 15_000 });
  await expect(page.getByTestId('advent-tree')).toHaveAttribute('data-found', '3');
  // Reduced motion: no run one by one, just the result. Here the row wins: 3 is near the front.
  await expect(page.getByTestId('lights-vs-tree')).toHaveText('4');
  await expect(page.getByTestId('lights-vs-row')).toHaveText('3');
  await expect(page.getByTestId('lights-say')).toHaveText('Diesmal war der Reihe nach schneller: die 3 hängt ganz vorn. Meistens gewinnt aber der Baum, weil bei jeder Kerze ein ganzer Ast wegfällt.');
  await expect(door(page, 8)).toHaveAttribute('data-status', 'building');
  await expect(door(page, 9)).toHaveAttribute('data-status', 'locked');
  await door(page, 8).click();
  await expect(page.getByTestId('advent-notice')).toContainText('wird noch gebaut');
});
