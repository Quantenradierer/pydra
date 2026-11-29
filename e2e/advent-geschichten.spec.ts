import { expect, test, type Page } from '@playwright/test';

/** Opens door `day` (one of the Geschichten) and starts its game: the story's intro card, then "Los geht’s". */
async function openStory(page: Page, day: number, title: string) {
  await page.goto('/?heute=2026-12-24&speed=4#/advent');
  await page.getByTestId(`advent-day-${day}`).click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await expect(stage.locator('.card h2')).toHaveText(title);
  await stage.getByRole('button', { name: 'Los geht’s' }).click();
  await expect(stage.locator('#gs-stg')).toContainText('1/5');
  await expect(stage.getByTestId('stage-exit')).toBeVisible();
  return stage;
}

test('Die Postkarten: turning the first card back one step', async ({ page }) => {
  const stage = await openStory(page, 2, 'Die Postkarten');
  await stage.locator('[data-k="p"]').click();
  await expect(stage.locator('#gs-plabel')).toContainText('Zurückgedreht um 1 Stelle');
});

test('Die Fässer: turning the place digit one up', async ({ page }) => {
  const stage = await openStory(page, 6, 'Die Fässer');
  await stage.getByRole('button', { name: 'Ziffer +1' }).click();
  await expect(stage.locator('#gs-plabel')).toContainText('Jonas fährt zu: Platz 3 (Wald)');
});

test('Der Leuchtturm: passing on the first grid', async ({ page }) => {
  const stage = await openStory(page, 9, 'Der Leuchtturm');
  await stage.getByRole('button', { name: 'abschreiben und weitergeben ▶' }).click();
  await expect(stage.locator('#gs-log')).toContainText('abgeschrieben');
});

test('Das Losungswort: noting the password', async ({ page }) => {
  const stage = await openStory(page, 11, 'Das Losungswort');
  await stage.locator('[data-k="w:EISVOGEL"]').click();
  await expect(stage.locator('#gs-strip')).toContainText('Losung: EISVOGEL');
});

test('Die Kleinanzeigen: reading the first letters', async ({ page }) => {
  const stage = await openStory(page, 15, 'Die Kleinanzeigen');
  await stage.getByRole('button', { name: 'erste Buchstaben' }).click();
  await expect(stage.locator('#gs-log')).toContainText('Ergibt: GUTSHOF');
});

test('Die Goldmaske: finding what they want to steal', async ({ page }) => {
  const stage = await openStory(page, 18, 'Die Goldmaske');
  await stage.locator('[data-k="w:GOLDMASKE"]').click();
  await expect(stage.locator('#gs-strip')).toContainText('Goldmaske');
});

test('Die Übergabe: sending your own lock', async ({ page }) => {
  const stage = await openStory(page, 21, 'Die Übergabe');
  await stage.locator('[data-k="swap"]').click();
  await expect(stage.locator('#gs-log')).toContainText('Fuchs’ Schloss bleibt bei dir. Rabe bekommt deins.');
});
