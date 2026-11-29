import { expect, test } from '@playwright/test';

// Door 3 "Geheimbotschaft knacken": the game opens full screen; Botschaft 1 is a shift, the tallest bar is E.
test('door 3 opens the Geheimbotschaft and the tallest bar cracks Botschaft 1', async ({ page }) => {
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-3').click();
  await expect(page.getByTestId('advent-door')).toContainText('Zwei Banden suchen denselben Schatz.');
  await page.getByTestId('advent-next').click();

  const stage = page.getByTestId('stage');
  await expect(stage).toBeVisible();
  await expect(stage.locator('#gb-lvl')).toHaveText('Botschaft 1 von 5');
  const hint = page.getByTestId('gb-hint');
  await expect(hint).toContainText('Abgefangen! Die Bande schreibt Deutsch.');
  // The exit button sits in the game's top bar.
  await expect(stage.locator('#gb-top').getByTestId('stage-exit')).toBeVisible();

  // The first bar is the tallest; the wrong letter says "Kein Deutsch", E cracks it.
  const top = stage.locator('.bar').first();
  const sign = (await top.getAttribute('data-c'))!;
  await top.click();
  await expect(hint).toContainText(`${sign.toLowerCase()} steht 14-mal da!`, { ignoreCase: true });
  await stage.locator('.key[data-p=N]').click();
  await expect(hint).toContainText('Kein Deutsch.');
  await stage.locator('.key[data-p=E]').click();
  await expect(hint).toHaveText('Geknackt!');
  await expect(page.getByTestId('gb-card')).toBeVisible();
  await expect(page.getByTestId('gb-card')).toContainText('um 3 Stellen verschoben');
  await page.getByTestId('gb-card-button').click();
  await expect(stage.locator('#gb-lvl')).toHaveText('Botschaft 2 von 5');

  // ✕ closes the game; "Weiterspielen" brings it back as it was.
  await page.getByTestId('stage-exit').click();
  await expect(stage).toBeHidden();
  await page.getByTestId('stage-resume').click();
  await expect(stage.locator('#gb-lvl')).toHaveText('Botschaft 2 von 5');
});
