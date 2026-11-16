import { expect, test, type Page } from '@playwright/test';
import { DAY_TO_DOOR } from '../web/src/advent/calendar.ts';
import { stored } from './helpers.ts';

/** The days T4 (Das Gold des Drachen), C2 (Zwei Schreiber, ein Kassenbuch) and S3 (Das Schnappschloss) are on for now (the order is provisional). */
const T4_DAY = DAY_TO_DOOR.indexOf('T4') + 1;
const C2_DAY = DAY_TO_DOOR.indexOf('C2') + 1;
const S3_DAY = DAY_TO_DOOR.indexOf('S3') + 1;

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
  await expect(page.getByTestId('advent-door')).toContainText('In der Schatzkammer der Stadt Lindau steht ein Kassenbuch.');
  await page.getByTestId('advent-next').click();

  // Aufgabe 1: Arnold, then Berthold: 110.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 1: Nachspielen');
  await expect(page.getByTestId('ledger-task')).toContainText('Aufgabe 1 von 3');
  await expect(book(page)).toHaveText('100');
  await turns(page, 0);
  await expect(page.getByTestId('timeline-holding-0')).toContainText('Tafel: 100');
  await turns(page, 0, 0);
  await expect(page.getByTestId('timeline-actor-0')).toHaveAttribute('data-state', 'done');
  await turns(page, 1, 1, 1);
  await expect(book(page)).toHaveText('110');
  await expect(page.getByTestId('ledger-after')).toContainText('So sollte es sein.');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('ledger-next-task').click();

  // Aufgabe 2: 110 is not what was asked; the story's order gives 80.
  await expect(page.getByTestId('ledger-task')).toContainText('Bring das Buch auf 80');
  await turns(page, 0, 0, 0, 1, 1, 1);
  await expect(page.getByTestId('ledger-after')).toContainText('Das Buch zeigt 110, nicht 80.');
  await page.getByTestId('timeline-reset').click();
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-steps', '0');
  await turns(page, 0, 1, 0, 1, 0, 1);
  await expect(book(page)).toHaveText('80');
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
  await turns(page, 1, 1, 1, 1, 0);
  await expect(book(page)).toHaveText('130');
  await expect(page.getByTestId('ledger-after')).toContainText('zwischen Nachsehen und Eintragen passt ein anderer hinein');

  // The book goes along: the other waits on the bench; the scholar finds no way to 80 or 130.
  await page.getByTestId('ledger-rule-2').click();
  await turns(page, 0);
  await expect(page.getByTestId('timeline-actor-1')).toHaveAttribute('data-state', 'waiting');
  await expect(page.getByTestId('timeline-go-1')).toBeDisabled();
  await expect(page.getByTestId('ledger-where')).toHaveText('Das Pult ist leer: Das Buch ist bei Arnold.');
  for (let i = 0; i < 3; i++) await page.getByTestId('advent-help').click();
  await expect(page.getByTestId('ledger-scholar')).toContainText('keinen Weg zu 80 oder 130');
  await turns(page, 0, 0, 1, 1, 1);
  await expect(book(page)).toHaveText('110');
  await expect(page.getByTestId('ledger-after')).toContainText('nur noch 2 Reihenfolgen, und beide ergeben 110');
  await expect(page.getByTestId('advent-next')).toBeVisible();
});

test('C2: Neue Lage with the Ratsherren, then "Wo gibt es das heute?" and the Auflösung', async ({ page }) => {
  await c2Step(page, 4);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 4: Neue Lage');
  // With the book rule, Lambert has to wait while Gotthard has the book.
  await turns(page, 1);
  await expect(page.getByTestId('timeline-actor-2')).toHaveAttribute('data-state', 'waiting');
  await expect(page.getByTestId('ledger-after')).toContainText('Lambert muss auf die Bank, bis Gotthard das Buch zurückbringt.');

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
  await turns(page, 1, 2, 0);
  await expect(page.getByTestId('timeline-actor-1')).toHaveAttribute('data-state', 'done');
  await turns(page, 0, 0);
  await expect(page.getByTestId('ledger-after')).toContainText('Gotthard und Lambert haben zusammen hineingesehen');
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
  for (let i = 0; i < 3; i++) await page.getByTestId('s3-month-button').click();
  await expect(page.getByTestId('s3-read')).toHaveText('0');
  await expect(page.getByTestId('s3-order-1')).toBeDisabled();
  await page.getByTestId('s3-month-button').click();
  await expect(page.getByTestId('s3-latest')).toContainText('Diebe brechen in die Burg Ried ein');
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

  // Own locks: Bertram's key is copied at the Furt on its way out.
  await sixMonths(page, 1);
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
  await expect(page.getByTestId('s3-basket')).toHaveAttribute('data-shut', '1');
  await expect(page.getByTestId('s3-basket')).toHaveAttribute('data-thrown', 'true');
  await expect(page.getByTestId('s3-basket-scene')).toContainText('wirft ihn in den Fluss');
  await page.getByTestId('advent-next').click();

  // Schritt 3: the king's lock spoils the surprise, Bertram's key is copied, his own snap lock works.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Schritt 3: Neue Lage');
  await page.getByTestId('s3-gift-0').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('Die Überraschung ist dahin.');
  await expect(page.getByTestId('s3-gift-0')).toHaveClass(/tried/);
  await page.getByTestId('s3-gift-3').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('drückt den Schlüssel in Wachs');
  await page.getByTestId('s3-gift-1').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('steht verschlossen bei Bertram herum');
  await expect(page.getByTestId('advent-next')).toBeHidden();
  await page.getByTestId('s3-gift-2').click();
  await expect(page.getByTestId('s3-gift-scene')).toContainText('Lesen kann sie nur er');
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
