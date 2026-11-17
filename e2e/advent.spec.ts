import { expect, test, type Page } from '@playwright/test';
import { DAY_TO_DOOR } from '../web/src/advent/calendar.ts';
import { stored } from './helpers.ts';

/** The days T4 (Das Gold des Drachen), S13 (Das Postbuch), C2 (Zwei Schreiber, ein Kassenbuch), N12 (Der Löwe der Herzogin), S3 (Das Schnappschloss), T14 (Die Kapelle bis zur Christmette), N6 (Die Kurzschrift des Mönchs) and C7 (Die Sanduhr der Audienz) are on for now (the order is provisional). */
const T4_DAY = DAY_TO_DOOR.indexOf('T4') + 1;
const C2_DAY = DAY_TO_DOOR.indexOf('C2') + 1;
const S3_DAY = DAY_TO_DOOR.indexOf('S3') + 1;
const C7_DAY = DAY_TO_DOOR.indexOf('C7') + 1;
const S13_DAY = DAY_TO_DOOR.indexOf('S13') + 1;
const N12_DAY = DAY_TO_DOOR.indexOf('N12') + 1;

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
  await expect(page.getByTestId('advent-today')).toHaveText('Heute ist der 2. Dezember: Türchen 2 ist offen – Das Postbuch.');
  await openCalendar(page, '2026-12-08');
  await expect(page.getByTestId('advent-today')).toHaveText('Heute ist der 8. Dezember: Türchen 8 ist offen – Die Sanduhr der Audienz.');
  await openCalendar(page, '2026-12-02');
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
  for (const day of [T4_DAY, S13_DAY]) if (day <= 2) await expect(door(page, day)).toHaveAttribute('data-status', 'open');
  // A day whose door is not built yet says so.
  await openCalendar(page, '2026-12-09');
  const unbuilt = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => !['T4', 'S13', 'C2', 'N12', 'S3', 'T14', 'N6', 'C7'].includes(DAY_TO_DOOR[d - 1]!))!;
  await expect(door(page, unbuilt)).toHaveAttribute('data-status', 'building');
  await door(page, unbuilt).click();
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

test('Lichterkette: the doors keep their look and still open', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-01');
  await page.getByTestId('advent-lights').click();
  await lightWick(page);
  await expect(door(page, T4_DAY)).toHaveAttribute('data-status', 'open');
  await expect(door(page, 2)).toHaveAttribute('data-status', 'locked');
  await door(page, T4_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Das Gold des Drachen');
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
  // What Hans did has a name: a folded card below the game.
  await expect(page.getByTestId('t4-explain-linear')).toBeVisible();
  await page.getByTestId('t4-explain-linear').locator('summary').click();
  await expect(page.getByTestId('t4-explain-linear')).toContainText('Lineare Suche');
  await page.getByTestId('advent-next').click();

  // Schritt 2: 700 → "weniger", 699 left (the dragon keeps the bigger side).
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Selbst raten');
  // The dragon's wish in one line; the tries left stand on the sun; the pile beckons until a number is picked.
  await expect(page.getByTestId('dragon-say')).toHaveText('„Rate meine Zahl von 1 bis 1000, bevor die Sonne sinkt!“');
  await expect(page.getByTestId('dragon-sun-n')).toHaveText('10');
  await expect(page.getByTestId('dragon-pile')).toHaveClass(/dragon-beckon/);
  await expect(page.getByTestId('t4-explain-binary')).toBeHidden();
  // The sun is the try counter.
  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-sun', '10');
  await expect(page.locator('.dragon-sun-path circle:not(.gone)')).toHaveCount(9);
  // In the first round, picking a number shows no counts over the pile: the halving is for the player to find.
  const bar = page.locator('.pile-bar');
  const box = (await bar.boundingBox())!;
  await bar.click({ position: { x: box.width * 0.7, y: box.height / 2 } });
  await expect(page.getByTestId('dragon-guess')).toHaveText(/raten$/);
  await expect(page.getByTestId('dragon-split-below')).toBeHidden();
  await guess(page, 700);
  await expect(page.getByTestId('dragon-say')).toHaveText('700? „Weniger.“');
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '699');
  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-react', 'bad');
  await expect(page.getByTestId('dragon-input')).toHaveAttribute('placeholder', '1 bis 699');
  // The trail of counts waits for the end of the round.
  await expect(page.getByTestId('dragon-trail')).toBeHidden();
  // A number he already ruled out wastes a try.
  await guess(page, 800);
  await expect(page.getByTestId('dragon-say')).toContainText('Das habe ich dir doch schon gesagt.');
  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-react', 'wasted');
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '699');
  // Nonsense costs nothing.
  await guess(page, 5000);
  await expect(page.locator('.dragon-problem')).toContainText('ganze Zahl von 1 bis 1.000');
  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-sun', '8');
  // Waste the rest: the sun sets and he tells his trick.
  for (let i = 0; i < 6; i++) await guess(page, 1);
  await expect(page.getByTestId('dragon-tries')).toHaveText('Noch 2 Versuche!');
  for (let i = 0; i < 2; i++) await guess(page, 1);
  await expect(page.getByTestId('dragon-trail')).toHaveText('1.000 → 699 → 699 → 698 → 698 → 698 → 698 → 698 → 698 → 698 → 698');
  await expect(page.getByTestId('dragon-after')).toContainText('Ich hatte mir gar keine Zahl gemerkt.');
  await expect(page.getByTestId('advent-next')).toBeHidden();

  // Again, with all three levels of help: the third marks the middle of the gold.
  await page.getByTestId('dragon-again').click();
  await expect(page.getByTestId('dragon-left')).toHaveAttribute('data-left', '1000');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('je nachdem was der Drache sagt');
  await expect(page.getByTestId('dragon-help-mark')).toBeHidden();
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('beide Antworten gleich viel');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-help')).toBeDisabled();
  await expect(page.getByTestId('dragon-help-mark')).toBeVisible();
  await expect(page.getByTestId('dragon-help-mark')).toHaveAttribute('data-value', '500');
  await guess(page, 500);
  await expect(page.getByTestId('dragon-help-mark')).toHaveAttribute('data-value', '750');

  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-react', 'good');
  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-mood', 'sly');
  // After a lost round (and with help), tapping the pile shows above it what each side would keep; the button names it.
  await bar.click({ position: { x: box.width * 0.75, y: box.height / 2 } });
  const picked = Number(await page.getByTestId('dragon-input').inputValue());
  expect(picked).toBeGreaterThan(500);
  await expect(page.getByTestId('dragon-guess')).toHaveText(`${picked} raten`);
  await expect(page.getByTestId('dragon-split-below')).toHaveAttribute('data-n', String(picked - 501));
  await expect(page.getByTestId('dragon-split-above')).toHaveAttribute('data-n', String(1000 - picked));
  // After the guess his word stands on the pile.
  await page.getByTestId('dragon-guess').click();
  await expect(page.getByTestId('dragon-word')).toBeVisible();
  await expect(page.getByTestId('dragon-split-below')).toBeHidden();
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
  await page.getByTestId('t4-explain-binary').locator('summary').click();
  await expect(page.getByTestId('t4-explain-binary')).toContainText('Binäre Suche');
  await page.getByTestId('advent-next').click();

  // Schritt 3: the estimate is a choice with a scene; every choice leads on.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Neue Lage');
  await page.getByRole('button', { name: '2000' }).click();
  await expect(page.getByTestId('advent-scene')).toContainText('So lange scheint keine Sonne.');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Bis zu einer Million');
  await expect(page.getByTestId('dragon-scene')).toHaveAttribute('data-sun', '20');
  // In the million round the counts over the pile show from the start.
  const bar = page.locator('.pile-bar');
  const box = (await bar.boundingBox())!;
  await bar.click({ position: { x: box.width * 0.5, y: box.height / 2 } });
  await expect(page.getByTestId('dragon-split-above')).toBeVisible();
  expect(await halve(page)).toBe(20);
  await expect(page.getByTestId('dragon-after')).toContainText('Gebraucht hast du 20 Versuche, getippt hattest du 2000.');
  await page.getByTestId('t4-explain-log').locator('summary').click();
  await expect(page.getByTestId('t4-explain-log')).toContainText('print(versuche(1000000))  # 20');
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

// ------------------------------------------------------------------ C2

/** Presses "Weiter" for these people (0, 1, 2 …) one after the other. */
async function turns(page: Page, ...who: number[]) {
  for (const w of who) await page.getByTestId(`timeline-go-${w}`).click();
}
const book = (page: Page) => page.getByTestId('ledger-value');

test('C2: replaying the autumn on the Zeitleiste (110, 80, 130 with the scholar), all 20 orders, and who did it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-24');
  await door(page, C2_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Zwei Schreiber, ein Kassenbuch');
  await expect(page.getByTestId('advent-door')).toContainText('In der Schatzkammer der Stadt Lindau steht ein Kassenbuch mit 100 Talern.');
  await page.getByTestId('advent-next').click();

  // Aufgabe 1: Arnold, then Berthold: 110.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Nachspielen');
  await expect(page.getByTestId('ledger-task')).toContainText('Aufgabe 1 von 3');
  await expect(book(page)).toHaveText('100');
  // The goal stands dashed where the seal will land; Arnold's button beckons until the first tap.
  await expect(page.getByTestId('ledger-goal')).toHaveText('Ziel110');
  await expect(page.getByTestId('timeline-go-0')).toHaveClass(/beckon/);
  await turns(page, 0);
  await expect(page.getByTestId('timeline-go-0')).not.toHaveClass(/beckon/);
  await expect(page.getByTestId('timeline-holding-0')).toContainText('Tafel: 100');
  await turns(page, 0, 0);
  await expect(page.getByTestId('timeline-actor-0')).toHaveAttribute('data-state', 'done');
  await expect(page.getByTestId('timeline-preview-1')).toHaveText('liest 130');
  await turns(page, 1, 1);
  await expect(page.getByTestId('timeline-preview-1')).toHaveText('Buch 130 → 110');
  await expect(page.getByTestId('timeline-preview-1')).not.toHaveClass(/warn/);
  await turns(page, 1);
  await expect(book(page)).toHaveText('110');
  await expect(page.getByTestId('ledger-seal')).toHaveText('Stimmt');
  await expect(page.getByTestId('ledger-kaemmerer')).toHaveClass(/pleased/);
  await expect(page.getByTestId('ledger-after')).toContainText('So sollte es sein.');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('ledger-next-task').click();

  // Aufgabe 2: 110 is not what was asked; the story's order gives 80.
  await expect(page.getByTestId('ledger-task')).toContainText('Bring das Buch auf 80');
  await turns(page, 0, 0, 0, 1, 1, 1);
  await expect(page.getByTestId('ledger-after')).toContainText('Das Buch zeigt 110, nicht 80.');
  await page.getByTestId('timeline-reset').click();
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-steps', '0');
  await turns(page, 0, 1, 0, 1, 0);
  // Before Berthold writes, his button says what it will do to the book; not in red yet, that would give the task away.
  await expect(page.getByTestId('timeline-preview-1')).toHaveText('Buch 130 → 80');
  await expect(page.getByTestId('timeline-preview-1')).not.toHaveClass(/warn/);
  await turns(page, 1);
  await expect(book(page)).toHaveText('80');
  await expect(page.getByTestId('ledger-old')).toHaveText('130');
  await expect(page.getByTestId('ledger-seal')).toHaveText('Es fehlen 30 Taler');
  await expect(page.getByTestId('timeline-log')).toContainText('Berthold trägt ein: 80 (vorher 130).');
  await page.getByTestId('ledger-next-task').click();

  // Aufgabe 3 with all three levels of help: the scholar makes the first step, then points the way to 130.
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('Was steht auf Bertholds Tafel');
  await page.getByTestId('advent-help').click();
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-steps', '1');
  for (let i = 0; i < 6 && !(await page.getByTestId('ledger-next-task').isVisible()); i++) await page.locator('[data-pointed]').click();
  await expect(book(page)).toHaveText('130');
  await expect(page.getByTestId('ledger-after')).toContainText('Jetzt fehlen die 20 Taler für die Fackeln');

  // All orders at a glance; tapping one plays it.
  await page.getByTestId('ledger-next-task').click();
  await expect(page.getByTestId('ledger-overview')).toContainText('Es gibt 20 Reihenfolgen für die sechs Schritte. Nur 2 ergeben 110, 9 ergeben 80, 9 ergeben 130.');
  await expect(page.locator('.ledger-order')).toHaveCount(20);
  // What the player has seen: the race condition, as a program.
  await page.getByTestId('ledger-explain-race').locator('summary').click();
  await expect(page.getByTestId('ledger-explain-race')).toContainText('Wettlaufsituation');
  await expect(page.getByTestId('ledger-explain-race')).toContainText('print(buch)  # 80');
  await page.getByTestId('ledger-order-110-1').click();
  await expect(book(page)).toHaveText('110');
  await expect(page.getByTestId('timeline-log').locator('li')).toHaveCount(6);
  await expect(page.getByTestId('timeline-log').locator('li').first()).toHaveText('Berthold liest ab: 100.');
  await page.getByTestId('timeline-program-toggle').click();
  await expect(page.getByTestId('timeline-program')).toContainText('# Berthold\ntafel = buch\ntafel = tafel - 20\nbuch = tafel\n# Arnold');
  await page.getByTestId('advent-next').click();

  // Wer war es? Wrong guesses get a scene and the player chooses again.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Wer war es?');
  await page.getByRole('button', { name: 'Arnold.' }).click();
  await expect(page.getByTestId('advent-scene')).toContainText('Arnold hat die 30 Taler richtig eingetragen');
  await page.getByRole('button', { name: /Niemand/ }).click();
  await expect(page.getByTestId('advent-scene')).toContainText('Dann lässt er Arnold gehen.');
  await page.getByTestId('advent-next').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Eine Regel finden');
});

/** Opens C2 and goes on to step `n` (3: Eine Regel finden), solving the steps before it. */
async function c2Step(page: Page, n: 3 | 4) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-24');
  await door(page, C2_DAY).click();
  await page.getByTestId('advent-next').click();
  for (const goal of [[0, 0, 0, 1, 1, 1], [0, 1, 0, 1, 0, 1], [1, 0, 1, 0, 1, 0]]) {
    await turns(page, ...goal);
    await page.getByTestId('ledger-next-task').click();
  }
  await page.getByTestId('advent-next').click();
  await page.getByRole('button', { name: /Niemand/ }).click();
  await page.getByTestId('advent-next').click();
  if (n === 4) {
    await page.getByTestId('ledger-rule-2').click();
    await turns(page, 0, 0, 0, 1, 1, 1);
    await page.getByTestId('advent-next').click();
  }
}

test('C2: the Kämmerer’s rules: quick reckoning and checking break, taking the book along always gives 110', async ({ page }) => {
  await c2Step(page, 3);
  // Schneller rechnen: only two cards each, and 80 still happens.
  await page.getByTestId('ledger-rule-0').click();
  await expect(page.getByTestId('ledger-rule-scene')).toContainText('Rechnet schneller');
  await expect(page.getByTestId('timeline-actor-0').locator('.tl-card')).toHaveCount(2);
  await expect(page.getByTestId('ledger-rule-1')).toBeDisabled();
  await turns(page, 0, 1, 0, 1);
  await expect(book(page)).toHaveText('80');
  await expect(page.getByTestId('ledger-after')).toContainText('Wie schnell sie rechnen, ist egal.');
  await expect(page.getByTestId('ledger-rule-0')).toBeDisabled();
  await expect(page.getByTestId('ledger-rule-0')).toHaveClass(/tried/);

  // Nachsehen: Arnold checks, Berthold slips in, Arnold writes: 130.
  await page.getByTestId('ledger-rule-1').click();
  await expect(page.getByTestId('timeline-actor-0').locator('.tl-card')).toHaveCount(4);
  await turns(page, 0, 0, 0);
  await expect(page.getByTestId('timeline-log')).toContainText('Arnold sieht nach: Es steht noch 100 im Buch, alles stimmt.');
  await turns(page, 1, 1, 1, 1);
  // From here on the button warns in red before an entry is written over.
  await expect(page.getByTestId('timeline-preview-0')).toHaveText('Buch 80 → 130');
  await expect(page.getByTestId('timeline-preview-0')).toHaveClass(/warn/);
  await turns(page, 0);
  await expect(book(page)).toHaveText('130');
  await expect(page.getByTestId('ledger-kaemmerer')).toHaveClass(/grumpy/);
  await expect(page.getByTestId('ledger-after')).toContainText('zwischen Nachsehen und Eintragen passt ein anderer hinein');

  // The book goes along: the other waits on the bench; the scholar finds no way to 80 or 130.
  await page.getByTestId('ledger-rule-2').click();
  await turns(page, 0);
  await expect(page.getByTestId('timeline-actor-1')).toHaveAttribute('data-state', 'waiting');
  await expect(page.getByTestId('timeline-go-1')).toHaveText('Wartet');
  await turns(page, 1);
  await expect(page.getByTestId('timeline-bubble-1')).toHaveText('Das Buch ist bei Arnold. Berthold setzt sich auf die Bank.');
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-steps', '1');
  await expect(page.getByTestId('ledger-where')).toHaveText('Das Pult ist leer: Das Buch ist bei Arnold.');
  for (let i = 0; i < 3; i++) await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('ledger-scholar')).toContainText('keinen Weg zu 80 oder 130');
  await turns(page, 0, 0, 1, 1, 1);
  await expect(book(page)).toHaveText('110');
  await expect(page.getByTestId('ledger-after')).toContainText('nur noch 2 Reihenfolgen, und beide ergeben 110');
  await expect(page.getByTestId('advent-next')).toBeVisible();
  await page.getByTestId('ledger-explain-lock').locator('summary').click();
  await expect(page.getByTestId('ledger-explain-lock')).toContainText('with sperre:  # Buch mitnehmen');
});

test('C2: Neue Lage with the Ratsherren, then "Wo gibt es das heute?" and the Auflösung', async ({ page }) => {
  await c2Step(page, 4);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Neue Lage');
  // With the book rule, Lambert has to wait while Gotthard has the book: Gotthard beckons first, then Lambert.
  await expect(page.getByTestId('timeline-go-1')).toHaveClass(/beckon/);
  await turns(page, 1);
  await expect(page.getByTestId('timeline-go-2')).toHaveClass(/beckon/);
  await expect(page.getByTestId('timeline-actor-2')).toHaveAttribute('data-state', 'waiting');
  await expect(page.getByTestId('ledger-council-0')).toBeHidden();
  // Sending Lambert anyway: he says why he waits, and the council has had enough.
  await turns(page, 2);
  await expect(page.getByTestId('timeline-bubble-2')).toHaveText('Das Buch ist bei Gotthard. Lambert setzt sich auf die Bank.');
  await expect(page.getByTestId('ledger-queue')).toContainText('Lambert muss auf die Bank, bis Gotthard das Buch zurückbringt.');

  // Not looking at all: the council doesn't know what it can spend.
  await page.getByTestId('ledger-council-0').click();
  await expect(page.getByTestId('ledger-rule-scene')).toContainText('Der Rat weiß nicht mehr, was er ausgeben kann.');
  await expect(page.getByTestId('ledger-council-0')).toBeDisabled();

  // Looking whenever they want: Gotthard reads 100 while Berthold is changing it.
  await page.getByTestId('ledger-council-1').click();
  await turns(page, 0, 1, 0, 0);
  await expect(page.getByTestId('ledger-after')).toContainText('Gotthard hat 100 Taler gelesen, während Berthold noch rechnete');
  await expect(book(page)).toHaveText('80');

  // Readers together, a writer alone.
  await page.getByTestId('ledger-council-2').click();
  await turns(page, 1, 2);
  await expect(page.getByTestId('ledger-where')).toHaveText('Gotthard und Lambert sehen hinein.');
  await expect(page.getByTestId('timeline-actor-0')).toHaveAttribute('data-state', 'waiting');
  await turns(page, 0);
  await expect(page.getByTestId('timeline-bubble-0')).toHaveText('Gotthard und Lambert lesen gerade. Berthold wartet, bis keiner mehr liest.');
  await expect(page.getByTestId('timeline-actor-0')).toHaveAttribute('data-state', 'waiting');
  await turns(page, 1, 2, 0);
  await expect(page.getByTestId('timeline-actor-1')).toHaveAttribute('data-state', 'done');
  await turns(page, 0, 0);
  await expect(page.getByTestId('ledger-after')).toContainText('Gotthard und Lambert haben zusammen hineingesehen');
  await page.getByTestId('ledger-explain-rw').locator('summary').click();
  await expect(page.getByTestId('ledger-explain-rw')).toContainText('Lese-Schreib-Sperre');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Nichts, Computer sind schnell genug/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('Schneller rechnen hat beim Kassenbuch auch nicht geholfen');
  await page.getByRole('button', { name: /Den Platz beim Ansehen und Buchen/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('Wettlaufsituation');
  await expect(page.getByTestId('advent-resolution').locator('code')).toHaveText('with sperre:');
  expect(await stored(page, 'advent')).toEqual({ finished: ['C2'] });
  expect(await stored(page, 'points')).toBeNull();
  await page.getByTestId('advent-done').click();
  await expect(door(page, C2_DAY)).toHaveAttribute('data-status', 'finished');
});

// ------------------------------------------------------------------ S3

/** Picks how the reports travel (0 shared, 1 own, 2 escort, 3 snap) and lets six months pass. */
async function sixMonths(page: Page, order: number) {
  await page.getByTestId(`s3-order-${order}`).click();
  await expect(page.getByTestId('s3-month')).toHaveText('Noch ist kein Monat vergangen.');
  for (let i = 1; i <= 6; i++) {
    await page.getByTestId('s3-month-button').click();
    await expect(page.getByTestId('s3-month')).toHaveAttribute('data-month', String(i));
  }
  await expect(page.getByTestId('s3-month-button')).toBeHidden();
}

async function openS3(page: Page) {
  await openCalendar(page, '2026-12-24');
  await door(page, S3_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Das Schnappschloss');
  await expect(page.getByTestId('advent-door')).toContainText('König Balduin will von seinen zwölf Fürsten jeden Monat geheime Berichte');
  await page.getByTestId('advent-next').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Wie reisen die Berichte?');
}

test('S3: a month on the map: the messengers walk, then the month is over', async ({ page }) => {
  await openS3(page);
  await expect(page.getByTestId('realm-map').locator('[data-place]')).toHaveCount(18);
  await expect(page.getByTestId('realm-map').locator('[data-figure]')).toHaveCount(3);
  await page.getByTestId('s3-order-0').click();
  await page.getByTestId('s3-month-button').click();
  await expect(page.getByTestId('s3-month-button')).toBeDisabled();
  await expect(page.locator('.rm-walker')).toHaveCount(12);
  await expect(page.getByTestId('s3-month')).toHaveAttribute('data-month', '1', { timeout: 10_000 });
  await expect(page.getByTestId('s3-latest')).toContainText('Im März:');
  await expect(page.getByTestId('s3-month-button')).toBeEnabled();
});

test('S3: six months with each order: one lock for all, own locks, armed men, then the snap locks with the smith', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openS3(page);
  await expect(page.getByTestId('s3-read')).toHaveText('0');

  // One lock for all: three good months, then the key from Ried opens everything in the Dunkelwald.
  await page.getByTestId('s3-order-0').click();
  // While the months run the choices step aside; the picked order stays above the map.
  await expect(page.getByTestId('s3-order-1')).toBeHidden();
  await expect(page.getByTestId('s3-picked')).toContainText('Ein Schloss für alle');
  for (let i = 0; i < 3; i++) await page.getByTestId('s3-month-button').click();
  await expect(page.getByTestId('s3-read')).toHaveText('0');
  await page.getByTestId('s3-month-button').click();
  await expect(page.getByTestId('s3-latest')).toContainText('Diebe brechen in die Burg Ried ein');
  // The key from Ried opens Friedrich's chest the same month: the robber's bubble says so.
  await expect(page.locator('[data-bubble="dunkelwald"]')).toContainText('Offen!');
  await expect(page.getByTestId('s3-read')).toHaveText('1');
  await expect(page.getByTestId('s3-sacks').locator('[data-robber="dunkelwald"] [aria-label="Schlüssel aus Ried"]')).toBeVisible();
  await page.getByTestId('s3-month-button').click();
  await page.getByTestId('s3-month-button').click();
  await expect(page.getByTestId('s3-read')).toHaveText('7');
  await expect(page.getByTestId('s3-verdict')).toContainText('Und jeder meiner zwölf Fürsten hat so einen Schlüssel?');
  await expect(page.getByTestId('s3-order-0')).toHaveClass(/tried/);
  await expect(page.getByTestId('s3-order-0')).toBeDisabled();
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('s3-slow-button').click();
  await expect(page.getByTestId('s3-slow')).toContainText('Juni: Hier ging es schief');
  await expect(page.locator('[data-place="dunkelwald"].mark-alert')).toHaveCount(1);
  await expect(page.locator('[data-bubble="dunkelwald"]')).toContainText('Ein Schlüssel!');

  // Own locks: Bertram's key is copied at the Furt on its way out. "Bis August" halts once in March, where it went wrong.
  await page.getByTestId('s3-order-1').click();
  await page.getByTestId('s3-run').click();
  await expect(page.getByTestId('s3-month')).toHaveAttribute('data-month', '1');
  await expect(page.locator('[data-bubble="furt"]')).toContainText('Abdruck!');
  await expect(page.getByTestId('s3-run')).toBeEnabled();
  await page.getByTestId('s3-run').click();
  await expect(page.getByTestId('s3-month')).toHaveAttribute('data-month', '6');
  await expect(page.getByTestId('s3-read')).toHaveText('4');
  await expect(page.getByTestId('s3-board')).toContainText('Mai: Bertram');
  await expect(page.getByTestId('s3-sacks').locator('[data-robber="furt"]')).toHaveAttribute('data-count', '1');
  await page.getByTestId('s3-slow-button').click();
  await expect(page.getByTestId('s3-slow')).toContainText('März: Hier ging es schief: Bertrams Schlüssel musste über die Furt.');

  // Armed men: most robbers driven off, two chests opened all the same.
  await sixMonths(page, 2);
  await expect(page.getByTestId('s3-read')).toHaveText('2');
  await expect(page.getByTestId('s3-verdict')).toContainText('kosten mehr, als Ried im ganzen Jahr erntet');

  // The scholar takes the player to the smith and points at the snap locks.
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('was ein Räuber erbeuten kann');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('Gibt es ein Schloss, für das gar kein Schlüssel reisen muss?');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('s3-smithy')).toBeVisible();
  await page.getByTestId('s3-smith-press').click();
  await expect(page.getByTestId('s3-smith-lock')).toHaveAttribute('data-shut', 'true');
  await page.getByTestId('s3-smith-open').click();
  await expect(page.getByTestId('s3-smithy')).toContainText('Verschicken muss man nur offene Schlösser');
  await expect(page.getByTestId('s3-order-3')).toHaveAttribute('data-pointed', '');

  // Snap locks: a basket is taken and replaced, nothing is read.
  await sixMonths(page, 3);
  await expect(page.getByTestId('s3-read')).toHaveText('0');
  await expect(page.getByTestId('s3-chronicle')).toContainText('Der König schickt Adelheid einen neuen Korb.');
  await expect(page.getByTestId('s3-verdict')).toContainText('kein Bericht wurde gelesen');
  await expect(page.getByTestId('s3-plaque')).toHaveClass(/none-read/);
  await expect(page.locator('[data-place="burg"].mark-good')).toHaveCount(1);
  await expect(page.locator('[data-bubble="burg"]')).toContainText('Alles nur für mich!');
  await expect(page.getByTestId('s3-order-0')).toBeHidden();
  await expect(page.getByTestId('s3-slow-button')).toBeHidden();
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('S3: the robber’s basket, the gift for Bertram, then "Wo gibt es das heute?" and the Auflösung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openS3(page);
  await sixMonths(page, 3);
  await page.getByTestId('advent-next').click();

  // Schritt 2: nothing he tries opens anything; then the basket goes into the river.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Was erbeutet der Räuber?');
  await page.getByTestId('s3-try-0').click();
  await expect(page.getByTestId('s3-basket-scene')).toContainText('Die Truhe bleibt zu.');
  await page.getByTestId('s3-try-2').click();
  await expect(page.getByTestId('s3-basket-scene')).toContainText('Ein Schlüssel war nie dabei.');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('s3-try-1').click();
  await expect(page.getByTestId('s3-basket')).toContainText('Pah! Weg damit!');
  await expect(page.getByTestId('s3-basket')).toHaveAttribute('data-shut', '1');
  await expect(page.getByTestId('s3-basket')).toHaveAttribute('data-thrown', 'true');
  await expect(page.getByTestId('s3-basket-scene')).toContainText('wirft den Korb in den Fluss');
  await page.getByTestId('advent-next').click();

  // Schritt 3: the king's lock spoils the surprise, Bertram's key is copied, his own snap lock works.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Neue Lage');
  await expect(page.locator('[data-place="mathilde"]')).toBeHidden();
  await page.getByTestId('s3-gift-0').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('Die Überraschung ist dahin.');
  await expect(page.locator('[data-bubble="bertram"]')).toContainText('Geht nicht auf!');
  await expect(page.getByTestId('s3-gift-0')).toHaveClass(/tried/);
  await page.getByTestId('s3-gift-3').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('drückt ihn in Wachs');
  await page.getByTestId('s3-gift-1').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('steht verschlossen bei Bertram herum');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('s3-gift-2').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('Lesen kann sie nur er');
  await expect(page.locator('[data-bubble="bertram"]')).toContainText('Offen! Nur für mich.');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Die Bank hat heute geschlossen/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('Denk an den Korb');
  await page.getByRole('button', { name: /ihr „offenes Schloss“ geschickt/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('Verschlüsselung mit öffentlichem Schlüssel');
  expect(await stored(page, 'advent')).toEqual({ finished: ['S3'] });
  expect(await stored(page, 'points')).toBeNull();
  await page.getByTestId('advent-done').click();
  await expect(door(page, S3_DAY)).toHaveAttribute('data-status', 'finished');
});

async function openC7(page: Page) {
  await openCalendar(page, '2026-12-24');
  await door(page, C7_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Die Sanduhr der Audienz');
  await expect(page.getByTestId('advent-door')).toContainText('Jeden Donnerstag hält Königin Mechthild Audienz');
  await page.getByTestId('advent-next').click();
}

/** Sets the hourglass on the slider (its stops are 1, 5, 10, … 120 minutes) and lets the day run. */
async function glassDay(page: Page, minutes: number) {
  const index = minutes === 1 ? 0 : minutes / 5;
  await page.getByTestId('c7-slider').fill(String(index));
  await expect(page.getByTestId('c7-glass-value')).toHaveText(minutes === 1 ? '1 Minute' : `${minutes} Minuten`);
  await page.getByTestId('c7-day').click();
  await expect(page.getByTestId('c7-hall')).toHaveAttribute('data-over', 'true');
}

test('C7: the day runs in the throne hall: the people move, the speaker steps forward, the bell rings', async ({ page }) => {
  await openC7(page);
  await expect(page.locator('.c7-fig')).toHaveCount(20);
  await expect(page.getByTestId('c7-clock')).toHaveText('8:00');
  await page.getByTestId('c7-start').click();
  await expect(page.locator('.c7-bubble[data-voice="queen"]')).toHaveText('Die Audienz beginnt!');
  await expect(page.getByTestId('c7-say')).toContainText('Gerbrand: die Wollpreise');
  await expect(page.getByTestId('c7-clock')).not.toHaveText('8:00');
  await expect(page.locator('.c7-bubble[data-voice="gerbrand"]')).toContainText('Jahr');
  await page.getByTestId('queue-fast').click();
  await expect(page.getByTestId('queue-fast')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('queue-skip').click();
  await expect(page.getByTestId('c7-clock')).toHaveText('18:00');
  await expect(page.getByTestId('c7-say')).toHaveText('Die Abendglocke läutet. Wer noch wartet, geht heim.');
  await expect(page.locator('.c7-fig.gone')).toHaveCount(20);
  // Nobody is left in the hall, so nobody's bubble hangs in it.
  await expect(page.locator('.c7-bubble[data-voice="gerbrand"]')).toHaveCount(0);
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('C7: as before, the rules, the hourglass on the slider with the scribe’s board, help', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openC7(page);

  // Schritt 1: Gerbrand talks all day.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Wie bisher');
  await page.getByTestId('c7-start').click();
  await expect(page.getByTestId('c7-tally')).toHaveText('Durch die rechte Tür: 0 von 20.');
  await expect(page.getByTestId('c7-hall')).toHaveAttribute('data-left', '20');
  await page.getByTestId('advent-next').click();

  // Schritt 2: three rules fail, the hourglass works but is too big.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Eine Regel');
  await page.getByTestId('c7-rule-0').click();
  await expect(page.getByTestId('c7-result')).toContainText('Der Graf ist um 8:42 fertig.');
  await expect(page.getByTestId('c7-result')).toContainText('1 von 20');
  await expect(page.getByTestId('c7-rule-0')).toHaveClass(/tried/);
  await page.getByTestId('c7-rule-1').click();
  await expect(page.getByTestId('c7-result')).toContainText('Nur ganz kurz, Majestät.');
  await expect(page.getByTestId('c7-result')).toContainText('0 von 20');
  await page.getByTestId('c7-rule-2').click();
  await expect(page.getByTestId('c7-result')).toContainText('Um 9:00 ist der Saal leer.');
  await expect(page.getByTestId('c7-hall')).toHaveAttribute('data-left', '10');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('c7-rule-3').click();
  await expect(page.getByTestId('c7-result')).toContainText('Um 10:02 ist der Sand durchgelaufen');
  await expect(page.getByTestId('c7-result')).toContainText('die Witwe stand bis 10:14 im Saal, und der Junge bis 10:18');
  await expect(page.getByTestId('c7-hall')).toHaveAttribute('data-right', '18');
  await page.getByTestId('advent-next').click();

  // Schritt 3: the doc's table, row by row, sorted by the size of the hourglass.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Die Sanduhr einstellen');
  await glassDay(page, 120);
  await expect(page.getByTestId('c7-result')).toContainText('„Das geht besser“');
  await glassDay(page, 1);
  await expect(page.getByTestId('c7-result')).toContainText('400 Minuten gingen allein fürs Vortreten');
  await glassDay(page, 5);
  await expect(page.getByTestId('advent-next')).toBeHidden();
  const rows = page.getByTestId('c7-board').locator('tbody tr');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toHaveText(['1 Min.', '13', '9:09', '15:27', '400 Min.'].join(''));
  await expect(rows.nth(1)).toHaveText(['5 Min.', '17', '8:18', '10:28', '178 Min.'].join(''));
  await expect(rows.nth(2)).toHaveText(['120 Min.', '18', '10:18', '10:14', '40 Min.'].join(''));

  // Help: the scholar sets the slider to 15.
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('Wo geht die Zeit hin?');
  await page.getByTestId('advent-help').click();
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('c7-scholar')).toContainText('auf 15 Minuten');
  await expect(page.getByTestId('c7-glass-value')).toHaveText('15 Minuten');
  await page.getByTestId('c7-day').click();
  await expect(page.getByTestId('c7-result')).toContainText('Die Witwe ist um 8:29 fertig, der Junge um 8:33, und 18 gehen zufrieden');
  await expect(rows.nth(2)).toHaveText(['15 Min.', '18', '8:33', '8:29', '86 Min.'].join(''));
  await expect(rows.nth(2)).toHaveAttribute('data-met', 'true');
  await expect(page.getByTestId('advent-next')).toBeVisible();
  await glassDay(page, 30);
  await expect(rows.nth(3)).toHaveText(['30 Min.', '18', '8:48', '8:44', '60 Min.'].join(''));
});

test('C7: Neue Lage with Gerbrand’s sheet, then "Wo gibt es das heute?" and the Auflösung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openC7(page);
  await page.getByTestId('c7-start').click();
  await page.getByTestId('advent-next').click();
  await page.getByTestId('c7-rule-3').click();
  await page.getByTestId('advent-next').click();
  await glassDay(page, 20);
  await expect(page.getByTestId('c7-result')).toContainText('So soll meine Audienz sein.');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Neue Lage');
  await page.getByTestId('c7-week-0').click();
  await expect(page.getByTestId('c7-scene')).toContainText('wieder wie am ersten Donnerstag');
  await page.getByTestId('c7-week-1').click();
  await expect(page.getByTestId('c7-scene')).toContainText('niemand hört ihn an');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('c7-week-2').click();
  await expect(page.getByTestId('c7-sheet')).toContainText('Sanduhr: 20 Minuten');
  await expect(page.getByTestId('c7-sheet')).toContainText('1. Donnerstag: 100 Minuten, stehen geblieben in Jahr 2.');
  await expect(page.getByTestId('c7-sheet')).toContainText('6. Donnerstag: 68 Minuten, fertig mit Jahr 10.');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Nur das Programm im Vordergrund/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('Dann würde die Musik verstummen');
  await page.getByRole('button', { name: /viele hundertmal in der Sekunde/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('Zeitscheiben-Verfahren');
  expect(await stored(page, 'advent')).toEqual({ finished: ['C7'] });
  expect(await stored(page, 'points')).toBeNull();
  await page.getByTestId('advent-done').click();
  await expect(door(page, C7_DAY)).toHaveAttribute('data-status', 'finished');
});

async function openS13(page: Page) {
  await openCalendar(page, '2026-12-02');
  await door(page, S13_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Das Postbuch');
  await expect(page.getByTestId('advent-door')).toContainText('Postbuch');
  await page.getByTestId('advent-next').click();
}
const pin = (page: Page, who: string) => page.locator(`[data-pin="${who}"]`);
const thread = (page: Page, key: string) => page.locator(`[data-thread="${key}"]`);

test('S13: day 1 comes in with envelopes; breaking Albrecht’s seal finds a recipe, and the book goes quiet', async ({ page }) => {
  await openS13(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Der erste Einfall');
  await expect(page.locator('.tb-pin')).toHaveCount(10);
  await expect(page.locator('.tb-envelope').first()).toBeVisible();
  await expect(page.getByTestId('s13-dayline')).toHaveText('Tag 1: Albrecht hat zwei Briefe bekommen.');
  await expect(page.getByTestId('s13-wish')).toHaveText('Albrecht bekommt die meisten Briefe. Sein Siegel brechen?');
  await expect(pin(page, 'albrecht')).toHaveAttribute('data-badge', '2');
  await expect(page.locator('.tb-thread')).toHaveCount(4);
  await expect(page.getByTestId('s13-entries')).toContainText('Irmgard→Hartwig');
  await page.getByTestId('s13-break').click();
  await expect(page.getByTestId('s13-recipe')).toContainText('Apfelkuchen');
  await expect(page.locator('[data-bubble="albrecht"]')).toHaveText('Mein Siegel!');
  await expect(page.getByTestId('advent-next')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('s13-wish')).toHaveText('Jetzt sind sie gewarnt, und keiner von ihnen schreibt mehr.');
  await expect(page.getByTestId('s13-scene')).toContainText('Diesmal bleibt jedes Siegel heil');
  // No plotter wrote after day 1.
  for (const who of ['hartwig', 'albrecht', 'bertram', 'konrad', 'gerold', 'ulrich']) await expect(page.locator(`.tb-thread[data-from="${who}"]`)).toHaveCount(0);
  await page.getByTestId('advent-next').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Den Kopf finden');
  await expect(page.getByTestId('s13-dayline')).toHaveText('Das Postbuch ist noch leer.');
});

test('S13: the week in the Postbuch, wrong heads, threads coloured red, help, then Hartwig', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openS13(page);
  await page.getByTestId('s13-look').click();
  await expect(page.getByTestId('s13-wish')).toContainText('Kein Siegel brechen');
  await page.getByTestId('advent-next').click();

  // One day at a time; the board keeps only the open day (bold) and the day before (faint), no "Alle" yet.
  await expect(page.getByTestId('s13-slot')).toHaveAttribute('data-state', 'empty');
  await expect(page.getByTestId('s13-day-all')).toHaveCount(0);
  await page.getByTestId('s13-next-day').click();
  await expect(page.getByTestId('s13-dayline')).toHaveText('Tag 1 von 8');
  await expect(page.getByTestId('s13-day-2')).toBeDisabled();
  for (let d = 2; d <= 8; d++) await page.getByTestId('s13-next-day').click();
  await expect(page.getByTestId('s13-dayline')).toHaveText('Die Woche ist um: 8 Tage im Postbuch.');
  // Day 8 has 3 letters, day 7 has 4: never the week's 31 at once.
  await expect(page.locator('.tb-thread.tb-bold')).toHaveCount(3);
  await expect(page.locator('.tb-thread')).toHaveCount(7);
  await expect(page.getByTestId('s13-day-all')).toHaveCount(0);
  await expect(page.getByTestId('s13-next-day')).toBeHidden();
  await expect(pin(page, 'albrecht')).toHaveAttribute('data-badge', '6');

  // Ruprecht writes the most: the guard fetches him, and lets him go.
  await pin(page, 'ruprecht').click();
  await expect(page.getByTestId('s13-who')).toHaveText('Weinhändler Ruprecht: schreibt 11, bekommt 0');
  await page.getByTestId('s13-accuse').click();
  await expect(page.locator('[data-bubble="ruprecht"]')).toHaveText('Ich verkaufe Wein!');
  await expect(page.getByTestId('s13-wish')).toContainText('Viele Briefe heißt nur: viel Arbeit.');
  await pin(page, 'gerold').click();
  await page.getByTestId('s13-accuse').click();
  await expect(page.getByTestId('s13-wish')).toContainText('schreibt danach genau einem. Wem?');
  await pin(page, 'adelheid').click();
  await page.getByTestId('s13-accuse').click();
  await expect(page.getByTestId('s13-wish')).toContainText('hängen mit keinem der anderen zusammen');
  await expect(page.getByTestId('advent-next')).toBeHidden();

  // Paging to day 3: its threads are bold; a line in the book colours its thread red.
  await page.getByTestId('s13-day-3').click();
  await expect(page.getByTestId('s13-page-head')).toHaveText('Tag 3');
  await expect(page.locator('.tb-thread.tb-bold')).toHaveCount(4);
  await page.getByTestId('s13-entry-3-hartwig-bertram').click();
  await expect(thread(page, '3:hartwig>bertram')).toHaveAttribute('data-color', 'red');
  await page.getByTestId('s13-entry-3-hartwig-bertram').click();
  await expect(thread(page, '3:hartwig>bertram')).not.toHaveAttribute('data-color', 'red');

  // Help: level 2 pages to day 3 and 4, level 3 colours the chain.
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('advent-hints')).toContainText('Achte darauf, wann.');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('s13-page-head')).toHaveText('Tag 4');
  await page.getByTestId('advent-help').click();
  await expect(page.locator('.tb-thread[data-color="red"]')).toHaveCount(9);
  await expect(thread(page, '6:gerold>hartwig')).toHaveAttribute('data-color', 'red');

  await pin(page, 'hartwig').click();
  await page.getByTestId('s13-accuse').click();
  await expect(page.getByTestId('s13-wish')).toContainText('Mein eigener Kämmerer.');
  await expect(page.getByTestId('s13-slot')).toHaveAttribute('data-state', 'found');
  await expect(page.getByTestId('advent-next')).toBeVisible();
  // Only now the whole week: "Alle".
  await expect(page.getByTestId('s13-day-all')).toBeVisible();
  await expect(page.getByTestId('s13-accuse')).toBeHidden();
});

test('S13: who else to arrest, Hartwig reads the book in the Neue Lage, then "Wo gibt es das heute?" and the Auflösung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openS13(page);
  await page.getByTestId('s13-look').click();
  await page.getByTestId('advent-next').click();
  for (let d = 1; d <= 8; d++) await page.getByTestId('s13-next-day').click();
  await expect(page.getByTestId('s13-dayline')).toHaveText('Die Woche ist um: 8 Tage im Postbuch.');
  await pin(page, 'hartwig').click();
  await page.getByTestId('s13-accuse').click();
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Wer gehört dazu?');
  await expect(page.getByTestId('s13-list')).toHaveText('Hartwig');
  await expect(page.getByTestId('s13-arrest')).toBeHidden();
  for (const who of ['albrecht', 'bertram', 'konrad', 'gerold', 'adelheid']) await pin(page, who).click();
  // The chancellor names one mistake at a time: first Ulrich is missing, then Adelheid is too many.
  await page.getByTestId('s13-arrest').click();
  await expect(page.locator('[data-bubble="ulrich"]')).toHaveText('Ich öffne das Tor.');
  await expect(page.getByTestId('s13-wish')).toContainText('Wer öffnet sonst Hartwigs Freunden das Tor?');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await pin(page, 'ulrich').click();
  await page.getByTestId('s13-arrest').click();
  await expect(page.getByTestId('s13-wish')).toContainText('Adelheid schreibt ihrem Bruder jede Woche');
  await pin(page, 'adelheid').click();
  await expect(page.getByTestId('s13-list')).toHaveText('HartwigAlbrechtBertramKonradGeroldUlrich');
  await page.getByTestId('s13-arrest').click();
  await expect(page.getByTestId('s13-wish')).toContainText('Sechs Namen');
  await expect(page.locator('.s13-sheet')).toHaveAttribute('data-state', 'sealed');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Neue Lage');
  await page.getByTestId('s13-plan-0').click();
  await expect(page.getByTestId('s13-scene')).toContainText('Hartwig flieht in der Nacht.');
  await expect(page.getByTestId('s13-hartwig')).toHaveAttribute('data-look', 'gone');
  await expect(page.getByTestId('s13-goal-king')).toHaveAttribute('data-state', 'yes');
  await expect(page.getByTestId('s13-goal-quiet')).toHaveAttribute('data-state', 'no');
  await expect(page.getByTestId('s13-plan-0')).toHaveClass(/tried/);
  await page.getByTestId('s13-plan-1').click();
  await expect(page.getByTestId('s13-scene')).toContainText('Genau so eine Kette hast du eben selbst gefunden.');
  await page.getByTestId('s13-plan-2').click();
  await expect(page.getByTestId('s13-scene')).toContainText('Die Festnahme kommt zu spät.');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('s13-plan-3').click();
  await expect(page.getByTestId('s13-scene')).toContainText('Hartwig merkt nichts');
  await expect(page.getByTestId('s13-hartwig')).toHaveAttribute('data-look', 'jailed');
  await expect(page.getByTestId('s13-goal-quiet')).toHaveAttribute('data-state', 'yes');
  for (const d of [9, 10, 11, 12]) {
    await page.getByTestId(`s13-day-${d}`).click();
    await expect(page.getByTestId('s13-entries')).toContainText('Kanzler→König');
  }
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Gar nichts/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('Postschreiber');
  await page.getByRole('button', { name: /Wer wem wann schreibt/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('Metadaten');
  expect(await stored(page, 'advent')).toEqual({ finished: ['S13'] });
  expect(await stored(page, 'points')).toBeNull();
  await page.getByTestId('advent-done').click();
  await expect(door(page, S13_DAY)).toHaveAttribute('data-status', 'finished');
});

async function openN12(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, `2026-12-${String(N12_DAY).padStart(2, '0')}`);
  await door(page, N12_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Der Löwe der Herzogin');
  await expect(page.getByTestId('advent-door')).toContainText('Herzogin Kunigunde');
  await page.getByTestId('advent-next').click();
}
const loom = (page: Page, i: number) => page.getByTestId(`n12-loom-${i}`);
const woven = async (page: Page) => Promise.all([0, 1, 2].map((i) => loom(page, i).getAttribute('data-grid')));

/** Paints a few squares by dragging over the grid (row `row`, columns `from` to `to`). */
async function drag(page: Page, row: number, from: number, to: number) {
  const box = (await page.getByTestId('n12-grid').boundingBox())!;
  const cell = box.width / 12;
  await page.mouse.move(box.x + cell * (from + 0.5), box.y + cell * (row + 0.5));
  await page.mouse.down();
  await page.mouse.move(box.x + cell * (to + 0.5), box.y + cell * (row + 0.5), { steps: 8 });
  await page.mouse.up();
}

test('N12: how to send the lion: copied paintings drift, words differ, the letter weaves three equal lions', async ({ page }) => {
  await openN12(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Wie verschicken?');
  await expect(page.getByTestId('n12-say')).toContainText('Drei Banner');
  await page.getByTestId('n12-send-0').click();
  await expect(page.getByTestId('n12-say')).toContainText('Hundeschnauze');
  await expect(page.getByTestId('n12-bubble-2')).toContainText('Löwe?');
  // The marks between the looms: three different banners.
  await expect(page.getByTestId('n12-same-0')).toHaveAttribute('data-state', 'ne');
  await expect(page.getByTestId('n12-same-1')).toHaveAttribute('data-state', 'ne');
  let g = await woven(page);
  expect(new Set(g).size).toBe(3);
  await expect(page.getByTestId('n12-send-0')).toHaveClass(/tried/);
  await expect(page.getByTestId('advent-next')).toBeHidden();

  await page.getByTestId('n12-send-1').click();
  await expect(page.getByTestId('n12-say')).toContainText('keiner wie der andere');
  g = await woven(page);
  expect(new Set(g).size).toBe(3);

  await page.getByTestId('n12-send-2').click();
  await expect(page.getByTestId('n12-say')).toContainText('Drei gleiche Löwen');
  g = await woven(page);
  expect(g[0]).toMatch(/^12:/);
  expect(new Set(g).size).toBe(1);
  await expect(page.getByTestId('n12-same-0')).toHaveAttribute('data-state', 'eq');
  await expect(page.getByTestId('n12-same-1')).toHaveAttribute('data-state', 'eq');
  await expect(page.getByTestId('n12-send-scene')).toContainText('Die dritte Abschrift ist genau wie die erste');
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('N12: painting the letter square by square, the apprentice, which red, and the colour table', async ({ page }) => {
  await openN12(page);
  await page.getByTestId('n12-send-2').click();
  await page.getByTestId('advent-next').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Den Brief schreiben');
  // The first square to paint beckons; the letter can only go once the lion is there.
  await expect(page.getByTestId('n12-hint')).toBeVisible();
  await expect(page.getByTestId('n12-send-letter')).toBeHidden();
  await expect(page.locator('[data-testid="n12-letter"] li').first()).toHaveText('Reihe 1: Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold');
  // Dragging paints red; the letter writes itself.
  await drag(page, 0, 2, 2);
  await expect(page.locator('[data-testid="n12-letter"] li').first()).toHaveText('Reihe 1: Gold, Gold, Rot, Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold, Gold');
  await expect(page.getByTestId('n12-hint')).toHaveCount(0);
  await expect(page.locator('[data-testid="n12-letter"] li').first().locator('.n12-word-now')).toHaveText('Rot');
  await page.getByTestId('n12-wool-black').click();
  await drag(page, 2, 2, 2);
  await expect(page.locator('[data-testid="n12-letter"] li').nth(2)).toContainText('Reihe 3: Gold, Gold, Schwarz');
  await page.getByTestId('n12-wool-red').click();
  await drag(page, 1, 1, 5);
  await expect(page.getByTestId('n12-apprentice')).toBeVisible();
  await expect(page.getByTestId('n12-send-letter')).toBeHidden();
  await page.getByTestId('n12-apprentice').click();
  await expect(page.locator('[data-testid="n12-letter"] li').nth(1)).toHaveText('Reihe 2: Gold, Rot, Rot, Rot, Rot, Rot, Rot, Rot, Gold, Gold, Rot, Gold');
  await expect(page.getByTestId('n12-wish')).toContainText('Schick den Brief');
  await page.getByTestId('n12-send-letter').click();

  // Brügge weaves, Arras asks which red, Tournai has no German.
  await expect(page.getByTestId('n12-bubble-1')).toContainText('Welches Rot?');
  await expect(page.getByTestId('n12-bubble-2')).toContainText('Ich verstehe kein Deutsch.');
  await expect(loom(page, 0)).toHaveAttribute('data-rows', '12');
  await expect(loom(page, 1)).toHaveAttribute('data-rows', '0');
  await expect(page.getByTestId('n12-same-0')).toHaveAttribute('data-state', 'ne');
  // One weaver speaks at a time: only Tournai's bubble is left.
  await expect(page.getByTestId('n12-bubble-0')).toBeHidden();
  await expect(page.getByTestId('n12-bubble-1')).toBeHidden();

  await page.getByTestId('n12-colour-0').click();
  await expect(page.getByTestId('n12-say')).toContainText('Zwei verschiedene Rot');
  let g = await woven(page);
  expect(g[0]).not.toBe(g[1]);
  await page.getByTestId('n12-colour-1').click();
  await expect(page.getByTestId('n12-say')).toContainText('drei Fassungen');
  g = await woven(page);
  expect(new Set(g).size).toBe(3);
  await expect(page.getByTestId('advent-next')).toBeHidden();

  await page.getByTestId('n12-colour-2').click();
  await expect(page.getByTestId('n12-letter-table')).toBeVisible();
  await expect(page.locator('[data-testid="n12-letter"] li').nth(1)).toHaveText('Reihe 2: 1 2 2 2 2 2 2 2 1 1 2 1');
  await expect(page.getByTestId('n12-say')).toContainText('Drei gleiche Löwen');
  g = await woven(page);
  expect(new Set(g).size).toBe(1);
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('N12: how fine: the chapel door, 12 blocky, 48 too slow, 24 woven; then "Wo gibt es das heute?"', async ({ page }) => {
  await openN12(page);
  await page.getByTestId('n12-send-2').click();
  await page.getByTestId('advent-next').click();
  await page.getByTestId('advent-help').click();
  await page.getByTestId('advent-help').click();
  await page.getByTestId('advent-help').click();
  await page.getByTestId('n12-send-letter').click();
  await page.getByTestId('n12-colour-2').click();
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Wie fein?');
  await expect(page.getByTestId('n12-say')).toContainText('Bauklötze');
  // The two goals: how it looks from the chapel door is open until one stands there; the messenger rides after a week.
  const fine = page.getByTestId('n12-goal-door');
  const quick = page.getByTestId('n12-goal-time');
  await expect(fine).toHaveAttribute('data-state', 'open');
  await expect(quick).toHaveAttribute('data-state', 'yes');
  const facts = page.getByTestId('n12-facts');
  const days = page.getByTestId('n12-days');
  await expect(facts).toContainText('144 Kästchen');
  await expect(facts).toContainText('eine halbe Seite');
  await expect(days).toContainText('anderthalb Tage');
  await page.getByTestId('n12-size-24').click();
  await expect(facts).toContainText('576 Kästchen');
  await expect(facts).toContainText('2 Seiten');
  await expect(days).toContainText('6 Tage');
  await expect(page.getByTestId('n12-door')).toHaveClass(/n12-pointed/);
  await page.getByTestId('n12-size-48').click();
  await expect(facts).toContainText('2.304 Kästchen');
  await expect(facts).toContainText('8 Seiten');
  await expect(days).toContainText('24 Tage');
  await expect(quick).toHaveAttribute('data-state', 'no');

  // Help level 3 points at the chapel door; from there 48 looks as fine as 24.
  for (let i = 0; i < 3; i++) await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('n12-door')).toHaveClass(/n12-pointed/);
  await page.getByTestId('n12-door').click();
  await expect(page.getByTestId('n12-view')).toHaveAttribute('data-at', 'door');
  await expect(page.getByTestId('n12-say')).toContainText('Feiner sehe ich ihn von hier nicht');
  await expect(fine).toHaveAttribute('data-state', 'yes');
  await page.getByTestId('n12-size-12').click();
  await expect(page.getByTestId('n12-say')).toContainText('Bauklötze, sogar von hier hinten');
  await expect(fine).toHaveAttribute('data-state', 'no');

  await page.getByTestId('n12-order').click();
  await expect(page.getByTestId('n12-say')).toContainText('So nicht');
  await expect(page.getByTestId('n12-size-12')).toHaveClass(/tried/);
  await page.getByTestId('n12-size-48').click();
  await page.getByTestId('n12-order').click();
  await expect(page.getByTestId('n12-days')).toHaveAttribute('data-done', '24');
  await expect(page.getByTestId('n12-say')).toContainText('Drei Wochen');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('n12-size-24').click();
  await page.getByTestId('n12-order').click();
  await expect(page.getByTestId('n12-days')).toHaveAttribute('data-done', '6');
  await expect(page.getByTestId('n12-fine-scene')).toContainText('von wie weit man es anschaut');
  await expect(fine).toHaveAttribute('data-state', 'yes');
  await expect(quick).toHaveAttribute('data-state', 'yes');
  const g = await woven(page);
  expect(g[0]).toMatch(/^24:/);
  expect(new Set(g).size).toBe(1);
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /12 Kameras/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('So viele Augen hat kein Handy');
  await page.getByRole('button', { name: /12 Millionen Kästchen/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('Auflösung');
  await expect(page.getByTestId('advent-resolution')).toContainText('Jacquard');
  expect(await stored(page, 'advent')).toEqual({ finished: ['N12'] });
  await page.getByTestId('advent-done').click();
  await expect(door(page, N12_DAY)).toHaveAttribute('data-status', 'finished');
});

const T14_DAY = DAY_TO_DOOR.indexOf('T14') + 1;

async function openT14(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, '2026-12-06');
  await door(page, T14_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Die Kapelle bis zur Christmette');
  await expect(page.getByTestId('advent-door')).toContainText('Baumeisterin Irmgard');
  await page.getByTestId('advent-next').click();
}
const tab = (page: Page, w: string) => page.getByTestId(`t14-tablet-${w}`);
/** The doc's order of the tablets: three crews finish it in week 16 (the roof truss waits). */
const TABLE_ORDER = ['fundament', 'giessen', 'mauern', 'turm', 'geruest', 'rahmen', 'dachstuhl', 'dach', 'gewoelbe', 'glas', 'boden', 'altar', 'haengen'];

/** Schritt 1 and 2: Jost's row, then the tablets in the table's order. */
async function t14Row(page: Page) {
  await page.getByTestId('t14-jost').click();
  await page.getByTestId('advent-next').click();
  for (const w of TABLE_ORDER) {
    await tab(page, w).click();
    await expect(tab(page, w)).toHaveAttribute('data-state', 'built');
  }
  await page.getByTestId('advent-next').click();
}

test('T14: Jost’s alphabetical row puts the altar in the rain; one crew needs 27 weeks, what lacks its needs falls', async ({ page }) => {
  await openT14(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Jost’ Reihenfolge');
  await expect(page.getByTestId('t14-board')).toHaveAttribute('data-order', /^altar,boden,dach,dachstuhl,rahmen,fundament,/);
  await page.getByTestId('t14-jost').click();
  await expect(page.getByTestId('t14-say')).toContainText('Altar aufstellen braucht: Boden');
  await expect(tab(page, 'altar')).toHaveAttribute('data-state', 'fail');
  await expect(page.getByTestId('advent-next')).toBeVisible();
  await page.getByTestId('t14-jost-more').click();
  await expect(page.getByTestId('t14-say')).toContainText('4 Arbeiten stehen, 9 liegen im Gras');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Eine Reihe legen');
  await expect(tab(page, 'fundament')).toHaveAttribute('data-state', 'free');
  await expect(tab(page, 'glas')).toHaveAttribute('data-state', 'blocked');
  // Grey can be tried: the glass shatters and nothing is counted.
  await tab(page, 'glas').click();
  await expect(page.getByTestId('t14-say')).toContainText('Glas einsetzen braucht: Fensterrahmen und Gewölbe');
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-week', '0');
  await tab(page, 'fundament').click();
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-week', '2');
  await expect(tab(page, 'mauern')).toHaveAttribute('data-state', 'free');
  // Help 3: the scholar lays the next one himself.
  for (let i = 0; i < 3; i++) await page.getByTestId('advent-help').click();
  await expect(tab(page, 'giessen')).toHaveAttribute('data-state', 'built');
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-week', '5');
  for (const w of TABLE_ORDER.slice(2)) {
    await tab(page, w).click();
    await expect(tab(page, w)).toHaveAttribute('data-state', 'built');
  }
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-week', '27');
  await expect(page.getByTestId('t14-row-scene')).toContainText('27 Wochen');
  await page.getByTestId('t14-explain-order').click();
  await expect(page.getByTestId('t14-explain-order')).toContainText('Topologisches Sortieren');
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('T14: three crews are late with the roof truss behind, in time with it in front; a fourth crew changes nothing', async ({ page }) => {
  await openT14(page);
  await t14Row(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Drei Bautrupps');
  await expect(page.getByTestId('t14-board')).toHaveAttribute('data-order', TABLE_ORDER.join(','));
  await page.getByTestId('t14-crews-run').click();
  await expect(page.getByTestId('t14-bubble-people')).toContainText('Wo ist denn der Altar?');
  await expect(page.getByTestId('t14-say')).toContainText('Der Dachstuhl hätte in Woche 7 anfangen können, kam aber erst in Woche 8 dran');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await tab(page, 'dachstuhl').click();
  await expect(page.getByTestId('t14-board')).toHaveAttribute('data-order', /^dachstuhl,fundament,/);
  await page.getByTestId('t14-crews-run').click();
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-finish', '15');
  await expect(page.getByTestId('t14-say')).toContainText('Woche 15, eine Woche vor der Christmette');
  await page.getByTestId('t14-fourth').click();
  await expect(page.getByTestId('t14-say')).toContainText('Wieder Woche 15');
  await expect(page.getByTestId('t14-crews-scene')).toContainText('Der vierte Trupp saß');
  await expect(page.getByTestId('t14-explain-crews')).toBeVisible();
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('T14: a week longer shows what holds up, the red chain, the rain and the Fürst’s money; then "Wo gibt es das heute?"', async ({ page }) => {
  await openT14(page);
  await t14Row(page);
  await tab(page, 'dachstuhl').click();
  await page.getByTestId('t14-crews-run').click();
  await page.getByTestId('t14-fourth').click();
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Was hält alles auf?');
  await tab(page, 'turm').click();
  await expect(page.getByTestId('t14-say')).toContainText('Turm eine Woche länger: trotzdem in Woche 15 fertig. Nur Glocke aufhängen rückt nach.');
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-finish', '15');
  await tab(page, 'dachstuhl').click();
  await expect(page.getByTestId('t14-say')).toContainText('erst in Woche 16 fertig');
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-finish', '16');
  await expect(tab(page, 'altar')).toContainText('Woche 15 → 16');
  // What makes the chapel late goes on Irmgard's red chain; the tower has slack.
  const strip = page.getByTestId('t14-chain-strip');
  await expect(strip).toHaveAttribute('data-found', '1');
  await expect(tab(page, 'turm')).toContainText('hat Luft');
  let found = 1;
  for (const w of ['fundament', 'mauern', 'dach', 'gewoelbe', 'boden', 'altar']) {
    await tab(page, w).click();
    await expect(strip).toHaveAttribute('data-found', String(++found));
  }
  await expect(strip).toContainText('= 15 Wochen');
  await expect(page.getByTestId('t14-chain-scene')).toContainText('Diese Kette hält alles auf');
  await page.getByTestId('t14-explain-chain').click();
  await expect(page.getByTestId('t14-explain-chain')).toContainText('Kritischer Pfad');
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 5: Neue Lage');
  await expect(page.getByTestId('t14-say')).toContainText('erst in Woche 17 fertig');
  await expect(page.getByTestId('t14-rain-chain')).toContainText('= 17 Wochen');
  await expect(page.getByTestId('t14-rain-run')).toBeDisabled();
  await page.getByTestId('t14-speedup-turm').click();
  await page.getByTestId('t14-speedup-crew').click();
  await expect(page.getByTestId('t14-speedup-dach')).toBeDisabled();
  await page.getByTestId('t14-rain-run').click();
  await expect(page.getByTestId('t14-say')).toContainText('Erst in Woche 17 fertig');
  await expect(page.getByTestId('t14-rain-scene')).toContainText('Der Turm war früher fertig');
  await page.getByTestId('t14-speedup-crew').click();
  await page.getByTestId('t14-speedup-dachstuhl').click();
  await page.getByTestId('t14-rain-run').click();
  await expect(page.getByTestId('t14-say')).toContainText('Erst in Woche 16 fertig');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('t14-speedup-turm').click();
  await page.getByTestId('t14-speedup-dach').click();
  await page.getByTestId('t14-rain-run').click();
  await expect(page.getByTestId('t14-say')).toContainText('Woche 15, trotz des Regens');
  await expect(page.getByTestId('t14-stick')).toHaveAttribute('data-finish', '15');
  await expect(page.getByTestId('t14-rain-chain')).toContainText('= 15 Wochen');
  await expect(page.getByTestId('t14-explain-speedup')).toBeVisible();
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Werbung/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('Irmgards Täfelchen');
  await page.getByRole('button', { name: /Teile, die vorher da sein müssen/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('kritischer Pfad');
  expect(await stored(page, 'advent')).toEqual({ finished: ['T14'] });
  await page.getByTestId('advent-done').click();
  await expect(door(page, T14_DAY)).toHaveAttribute('data-status', 'finished');
});

const N6_DAY = DAY_TO_DOOR.indexOf('N6') + 1;

async function openN6(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCalendar(page, `2026-12-${String(N6_DAY).padStart(2, '0')}`);
  await door(page, N6_DAY).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Die Kurzschrift des Mönchs');
  await expect(page.getByTestId('advent-door')).toContainText('Bruder Notker');
  await page.getByTestId('advent-next').click();
}
const strip = (page: Page) => page.getByTestId('n6-strip');
const card = (page: Page, w: number) => page.getByTestId(`n6-card-${w}`);
/** Gives word `w` the sign `code` with the keys: first written out, then stroke by stroke. */
async function sign(page: Page, w: number, code: string) {
  await card(page, w).click();
  while ((await card(page, w).getAttribute('data-code')) !== '') await page.getByTestId('n6-key-back').click();
  for (const s of code) await page.getByTestId(s === '/' ? 'n6-key-slash' : 'n6-key-dash').click();
  await expect(card(page, w)).toHaveAttribute('data-code', code);
}

test('N6: Notker writes with his table, 103 → 63, and the abbot stops eleven times', async ({ page }) => {
  await openN6(page);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Notkers Tafel');
  await expect(strip(page)).toHaveAttribute('data-cost', '103');
  await expect(page.getByTestId('n6-parchment')).toContainText('ImWinterkamKönigHeinrich');
  await page.getByTestId('n6-write').click();
  await expect(page.getByTestId('advent-next')).toBeVisible();
  await expect(strip(page)).toHaveAttribute('data-cost', '63');
  await expect(page.getByTestId('n6-parchment')).toHaveAttribute('data-troubles', '11');
  await expect(page.getByTestId('n6-abbot-say')).toHaveText('„‚///‘ – ‚König‘? ‚und der‘? ‚der und‘? ‚und und und‘? Ich weiß nicht weiter.“');
  await expect(page.getByTestId('n6-after')).toContainText('Elf rote Stellen');
  // Another place: tap it and the abbot says what he could read there.
  await page.getByTestId('n6-trouble').nth(2).click();
  await expect(page.getByTestId('n6-abbot-say')).toContainText('‚/////‘');
  // What it was: a code that reads more than one way.
  await page.getByTestId('n6-explain-code').locator('summary').click();
  await expect(page.getByTestId('n6-explain-code')).toContainText('Morsealphabet');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('N6: an own table: the abbot stops at a prefix, Notker counts, the tree, then 61', async ({ page }) => {
  await openN6(page);
  await page.getByTestId('n6-write').click();
  await page.getByTestId('advent-next').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 2: Eine eigene Tafel');
  await expect(strip(page)).toHaveAttribute('data-cost', '103');
  // The goal in the picture: a scrap of parchment for 61, and the abbot reads all.
  await expect(page.getByTestId('n6-notker-say')).toContainText('Platz für 61 Zeichen');
  await expect(page.getByTestId('n6-goal-fit')).toHaveAttribute('data-ok', 'false');
  await expect(page.getByTestId('n6-goal-read')).toHaveAttribute('data-ok', 'true');
  // The key shows what a stroke would change before it is pressed.
  await expect(page.getByTestId('n6-key-slash')).toContainText('−20');
  await sign(page, 0, '/');
  await expect(strip(page)).toHaveAttribute('data-cost', '83');
  await sign(page, 1, '//');
  await expect(page.getByTestId('n6-abbot-say')).toContainText('Hier stocke ich');
  await expect(page.getByTestId('n6-goal-read')).toHaveAttribute('data-ok', 'false');
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('n6-abbot-say')).toContainText('‚/‘ ist der Anfang von ‚//‘');
  // Readable, but Notker sees what is still written out.
  await sign(page, 1, '-/');
  await expect(page.getByTestId('n6-abbot-say')).toHaveText('„Ich lese alles.“');
  await expect(page.getByTestId('n6-notker-say')).toContainText('‚König‘ steht noch ausgeschrieben da');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  // The tree: hang the words on twig ends.
  await page.getByTestId('advent-help').click();
  await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('n6-tree')).toBeVisible();
  await card(page, 2).click();
  await page.getByTestId('n6-node---/').click();
  await card(page, 3).click();
  await page.getByTestId('n6-node----/').click();
  await card(page, 4).click();
  await page.getByTestId('n6-node-----').click();
  await expect(strip(page)).toHaveAttribute('data-cost', '61');
  await expect(page.getByTestId('advent-next')).toBeVisible();
  await expect(page.getByTestId('n6-notker-say')).toContainText('61! Zwei Zeichen weniger als meine Tafel');
  await expect(page.getByTestId('n6-parchment')).toHaveAttribute('data-troubles', '0');
  await expect(page.getByTestId('n6-goal-fit')).toHaveAttribute('data-ok', 'true');
  await expect(page.getByTestId('n6-explain-prefix')).toBeVisible();
});

test('N6: the dragon chronicle: the old table 98, no dragons, an own table 60; then "Wo gibt es das heute?"', async ({ page }) => {
  await openN6(page);
  await page.getByTestId('n6-write').click();
  await page.getByTestId('advent-next').click();
  for (const [w, code] of [[0, '/'], [1, '-/'], [2, '--/'], [3, '---/'], [4, '----']] as const) await sign(page, w, code);
  await page.getByTestId('advent-next').click();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Die Drachenchronik');
  await expect(strip(page)).toHaveAttribute('data-cost', '122');
  await page.getByTestId('n6-dragon-0').click();
  await expect(strip(page)).toHaveAttribute('data-cost', '98');
  await expect(page.getByTestId('n6-dragon-0')).toHaveClass(/tried/);
  await page.getByTestId('n6-dragon-1').click();
  await expect(page.getByTestId('n6-abbot-say')).toContainText('Eine Chronik lässt nichts weg');
  await page.getByTestId('n6-dragon-2').click();
  await expect(strip(page)).toHaveAttribute('data-cost', '98');
  // The scholar hangs „Drache“ on the first twig.
  for (let i = 0; i < 3; i++) await page.getByTestId('advent-help').click();
  await expect(card(page, 0)).toHaveAttribute('data-code', '/');
  await sign(page, 1, '-/');
  await sign(page, 2, '--/');
  await sign(page, 3, '---/');
  await sign(page, 4, '----');
  await expect(strip(page)).toHaveAttribute('data-cost', '60');
  await expect(page.getByTestId('n6-front')).toContainText('Vorn im Buch');
  await page.getByTestId('n6-explain-huffman').locator('summary').click();
  await expect(page.getByTestId('n6-explain-huffman')).toContainText('Huffman');
  // Beginner code: no heapq, the merges add up to the 60 strokes.
  await expect(page.getByTestId('n6-explain-huffman')).not.toContainText('heapq');
  await expect(page.getByTestId('n6-explain-huffman')).toContainText('4 + 10 + 18 + 28 = 60');
  await expect(page.getByTestId('advent-next')).toBeVisible();
  await page.getByTestId('advent-next').click();

  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Wo gibt es das heute?');
  await page.getByRole('button', { name: /Seltene Wörter/ }).click();
  await expect(page.getByTestId('advent-reply')).toContainText('Eine Chronik lässt nichts weg');
  await page.getByRole('button', { name: /kein Zeichen ist der Anfang/ }).click();
  await expect(page.getByTestId('advent-resolution')).toContainText('präfixfrei');
  expect(await stored(page, 'advent')).toEqual({ finished: ['N6'] });
  await page.getByTestId('advent-done').click();
  await expect(door(page, N6_DAY)).toHaveAttribute('data-status', 'finished');
});
