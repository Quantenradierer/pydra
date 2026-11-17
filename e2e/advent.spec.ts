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
  await expect(page.getByTestId('advent-today')).toHaveText('Heute ist der 2. Dezember: Türchen 2 ist offen.');
  // The doors hang on a fir: 24 alone on top under the star, 1 … 7 on the bottom row; today's door glows.
  const y = async (day: number) => (await door(page, day).boundingBox())!.y;
  expect(await y(24)).toBeLessThan(await y(23));
  expect(await y(22)).toBe(await y(23));
  expect(await y(19)).toBeLessThan(await y(14));
  expect(await y(7)).toBe(await y(1));
  expect(await y(8)).toBeLessThan(await y(1));
  for (const day of [1, 7, 24]) expect((await door(page, day).boundingBox())!.width).toBeGreaterThanOrEqual(40);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(door(page, 2)).toHaveClass(/today/);
  await expect(door(page, 2)).toHaveAttribute('aria-current', 'date');
  await expect(door(page, 1)).not.toHaveClass(/today/);
  await expect(door(page, 3)).toHaveAttribute('data-status', 'locked');
  // Day 1 is built; day 2 is open but not built yet and says so.
  await expect(door(page, 1)).toHaveAttribute('data-status', 'open');
  await expect(door(page, 2)).toHaveAttribute('data-status', 'building');
  await door(page, 2).click();
  await expect(page.getByTestId('advent-notice')).toContainText('wird noch gebaut');
});

/** Lights the wick with "Anzünden", hurries it with "Schneller" and waits until the flame has stopped. */
async function lightWick(page: Page) {
  await page.getByTestId('lights-action').filter({ hasText: 'Anzünden' }).click();
  await page.getByTestId('lights-action').filter({ hasText: 'Schneller' }).click();
  await expect(page.getByTestId('advent-tree')).not.toHaveAttribute('data-running', '1', { timeout: 15_000 });
  await expect(page.getByTestId('advent-tree')).toHaveAttribute('data-lit', '24');
}

const part = (page: Page, p: 'self' | 'left' | 'right') => page.getByTestId(`lights-part-${p}`);

test('Lichterkette: always there, even in November; the Küster’s rows, the four wishes with “Was steckt dahinter?”, rows against depth; no door opens', async ({ page }) => {
  test.setTimeout(90_000);
  await openCalendar(page, '2026-11-20');
  await page.getByTestId('advent-lights').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lichterkette');
  const say = page.getByTestId('lights-say');
  // The Küster's wish, the goal at the star, one button; the card comes later.
  await expect(say).toHaveText('Der Stern leuchtet erst, wenn alles unter ihm brennt. Zünd an!');
  await expect(page.getByTestId('lights-tag-end')).toHaveAttribute('data-at', 'star');
  await expect(page.getByTestId('lights-tag-start')).toBeHidden();
  await expect(page.getByTestId('lights-card')).toBeHidden();
  await expect(page.getByTestId('lights-action')).toHaveClass(/lt-pulse/);
  // Tree, card and button on one phone screen.
  const action = (await page.getByTestId('lights-action').boundingBox())!;
  expect(action.y + action.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(action.height).toBeGreaterThanOrEqual(40);

  // Row by row from the top: the flame ends at 7, the star stays dark.
  await lightWick(page);
  await expect(say).toContainText('Der Stern bleibt dunkel');
  await expect(page.getByTestId('lights-tag-end')).toHaveClass(/lt-bad/);
  await expect(page.locator('.at-star')).not.toHaveClass(/lit/);
  await expect(page.locator('.advent-tree-node[data-day="7"]')).toHaveClass(/lt-last/);

  // The card: candle first, then left (right follows): ends at 7 again.
  await expect(page.getByTestId('lights-card')).toBeVisible({ timeout: 5_000 });
  await expect(say).toContainText('Leg du die Schnur neu');
  const before = (await page.getByTestId('lights-card').boundingBox())!;
  // The order as slots „1. ___ 2. ___ 3. ___“: the next empty one is marked, a tapped part fills it.
  await expect(page.getByTestId('lights-slot-1')).toHaveClass(/lt-slot-next/);
  await part(page, 'self').click();
  await expect(page.getByTestId('lights-slot-1')).toHaveText('1.Kerze');
  await expect(page.getByTestId('lights-slot-2')).toHaveClass(/lt-slot-next/);
  await part(page, 'left').click();
  await expect(page.getByTestId('lights-card')).toHaveAttribute('data-order', 'self-left-right');
  await expect(page.getByTestId('lights-slot-3')).toHaveText('3.rechts');
  expect((await page.getByTestId('lights-card').boundingBox())!.x).toBe(before.x);
  await lightWick(page);
  await expect(say).toHaveText('Endet bei Kerze 7. Der Stern bleibt dunkel.');
  // Both branches, then the candle: the star lights last.
  await part(page, 'left').click();
  await part(page, 'right').click();
  await expect(page.getByTestId('lights-card')).toHaveAttribute('data-order', 'left-right-self');
  await lightWick(page);
  await expect(page.locator('.at-star')).toHaveClass(/lit/);
  await expect(page.getByTestId('lights-tag-end')).toHaveClass(/lt-ok/);
  await expect(say).toContainText('zuletzt der Stern');
  // "Was steckt dahinter?": folded, opens to the name, the rule as Python with the candle's line lit, an example.
  const explain = page.getByTestId('lights-explain');
  await expect(explain).toBeVisible();
  await expect(explain).not.toHaveAttribute('open', '');
  await explain.locator('summary').click();
  await expect(explain).toContainText('Postorder');
  await expect(explain.locator('.lt-py-hot')).toHaveText(/zuenden\(kerze\)/);
  await expect(explain.getByTestId('lights-code')).toContainText('kette(kerze.links)');
  await expect(explain).toContainText('löscht dein Rechner einen Ordner');

  // The children stand at the other corner (7): the same order starts at 1.
  await page.getByTestId('lights-action').filter({ hasText: 'Nächster Wunsch' }).click();
  await expect(say).toContainText('Anfang unten bei Kerze 7');
  await expect(page.getByTestId('lights-explain')).toBeHidden();
  await expect(page.getByTestId('lights-tag-start')).toHaveAttribute('data-at', '7');
  // A new wish starts with an empty card; a tapped part shows its branch on the tree.
  await expect(page.getByTestId('lights-card')).toHaveAttribute('data-order', '');
  await part(page, 'left').click();
  await expect(page.locator('.advent-tree-node.lt-flash')).toHaveCount(10);
  await expect(say).toHaveText('Und was kommt als Zweites?');
  await part(page, 'right').click();
  await expect(say).toHaveText('Erst links, dann rechts, dann die Kerze. Zünd an!');
  await lightWick(page);
  await expect(page.getByTestId('lights-tag-start')).toHaveClass(/lt-bad/);
  await expect(say).toHaveText('Fängt bei Kerze 1 an. Wir stehen doch bei 7!');
  await part(page, 'right').click();
  await part(page, 'left').click();
  await lightWick(page);
  await expect(page.getByTestId('lights-tag-start')).toHaveClass(/lt-ok/);
  await expect(say).toContainText('Juhu');

  // The Küster on the ladder: from the top to the children.
  await page.getByTestId('lights-action').filter({ hasText: 'Nächster Wunsch' }).click();
  await expect(page.getByTestId('lights-tag-start')).toHaveAttribute('data-at', '24');
  await expect(page.getByTestId('lights-tag-end')).toHaveAttribute('data-at', '7');
  await part(page, 'self').click();
  await part(page, 'right').click();
  await lightWick(page);
  await expect(say).toHaveText('Endet bei Kerze 1. Die Kinder stehen bei 7!');
  await part(page, 'self').click();
  await part(page, 'left').click();
  await lightWick(page);
  await expect(say).toContainText('Jede Kerze brennt vor ihren Ästen');
  await expect(page.locator('.lt-last')).toHaveCount(0);
  await expect(page.getByTestId('lights-explain')).toHaveAttribute('data-kind', 'self-left-right');
  await page.getByTestId('lights-explain').locator('summary').click();
  await expect(page.getByTestId('lights-explain')).toContainText('Preorder');

  // The children's greeting: letters on the candles, a ribbon on the tub; only left, candle, right reads it.
  await page.getByTestId('lights-action').filter({ hasText: 'Nächster Wunsch' }).click();
  await expect(say).toContainText('Die Kette soll unseren Gruß lesen');
  await expect(page.getByTestId('lights-letters')).toBeVisible();
  await expect(page.getByTestId('lights-ribbon')).toBeVisible();
  await expect(page.getByTestId('lights-tag-start')).toBeHidden();
  await part(page, 'left').click();
  await part(page, 'right').click();
  await lightWick(page);
  await expect(say).toContainText('Das kann keiner lesen!');
  await expect(page.locator('.lt-cell.lt-wrong').first()).toBeVisible();
  await part(page, 'left').click();
  await part(page, 'self').click();
  await lightWick(page);
  await expect(page.getByTestId('lights-ribbon')).toHaveAttribute('data-read', 'SCHÖNEWEIHNACHTEUCHALLEN');
  await expect(page.locator('.lt-cell.lt-wrong')).toHaveCount(0);
  await expect(say).toContainText('Schöne Weihnacht euch allen');
  await page.getByTestId('lights-explain').locator('summary').click();
  await expect(page.getByTestId('lights-explain')).toContainText('Suchbaum');
  await expect(page.getByTestId('lights-explain')).toContainText('sortiert');

  // The end scene: the Küster's rows, then the player's own wick from the top; then breadth against depth.
  await page.getByTestId('lights-action').filter({ hasText: 'Weiter' }).click();
  await expect(page.getByTestId('lights-letters')).toBeHidden();
  await page.getByTestId('lights-action').filter({ hasText: 'Meinen zeigen' }).click();
  await page.getByTestId('lights-action').filter({ hasText: 'Schneller' }).click();
  await page.getByTestId('lights-action').filter({ hasText: 'Deine zeigen' }).click({ timeout: 15_000 });
  await page.getByTestId('lights-action').filter({ hasText: 'Schneller' }).click();
  await expect(page.getByTestId('lights')).toHaveAttribute('data-done', '1', { timeout: 15_000 });
  await expect(say).toContainText('Meine geht in die Breite, deine in die Tiefe');
  await page.getByTestId('lights-explain').locator('summary').click();
  await expect(page.getByTestId('lights-explain')).toContainText('Breitensuche');
  await expect(page.locator('.lt-mini')).toHaveCount(2);
  await page.getByTestId('lights-action').filter({ hasText: 'Frei legen' }).click();
  await expect(page.getByTestId('lights-tag-start')).toBeHidden();

  // No door opened: all still shut in November, and tapping one says so.
  await expect(page.locator('.advent-door[data-status="locked"]')).toHaveCount(24);
  await door(page, 1).click();
  await expect(page.getByTestId('advent-notice')).toHaveText('Geduld! Türchen 1 öffnet sich am 1. Dezember.');
  await page.getByTestId('advent-back').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Adventskalender');
});

test('Lichterkette: the doors keep their look and still answer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-02');
  await page.getByTestId('advent-lights').click();
  await lightWick(page);
  await expect(door(page, 2)).toHaveAttribute('data-status', 'building');
  await expect(door(page, 3)).toHaveAttribute('data-status', 'locked');
  await door(page, 2).click();
  await expect(page.getByTestId('advent-notice')).toContainText('wird noch gebaut');
});
