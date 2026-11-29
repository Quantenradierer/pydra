import { expect, test } from '@playwright/test';

/** Door 4 "Router-Schalter": the house router game opens full screen; Day 1 starts with a card for Papa. */
test('door 4: the Router-Schalter opens full screen and the first packet goes to Papa', async ({ page }) => {
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-4').click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await expect(stage).toBeVisible();
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText('Router-Schalter');
  await expect(page.getByTestId('stage-exit')).toBeVisible();
  await stage.getByRole('button', { name: 'Schicht beginnen' }).click();
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText('Tag 1');
  await expect(stage.locator('.memo')).toContainText('Notiz vom Netzbetrieb');
  await stage.getByRole('button', { name: 'Schalter öffnen' }).click();

  // The first card shows its receiver and a hint; Papa's window pulses. The exit sits in the top bar.
  await expect(stage.locator('#rs-top')).toContainText('Tag 1');
  await expect(stage.locator('#rs-top [data-testid=stage-exit]')).toBeVisible();
  await expect(stage.locator('#rs-pc')).toContainText('PAKET 1 / 19');
  await expect(stage.locator('#rs-pc')).toContainText('Tippe auf Papa!');
  await expect(stage.locator('#rs-w-papa')).toHaveClass(/pulse/);
  await stage.locator('#rs-w-papa').click();
  await expect(stage.locator('#rs-world .bub')).toContainText('Ja! Aber pssst!');
  await expect(stage.locator('#rs-score')).toHaveText('✓ 1');
  await expect(stage.locator('#rs-board .it[data-i="💡"]')).toHaveCount(1);
  await expect(stage.locator('#rs-chat')).toContainText('Oma wird Samstag 80!');
  await expect(stage.locator('#rs-pc')).toContainText('PAKET 2 / 19');

  // Leaving the game and coming back keeps the shift.
  await page.getByTestId('stage-exit').click();
  await expect(stage).toBeHidden();
  await page.getByTestId('stage-resume').click();
  await expect(stage.locator('#rs-pc')).toContainText('PAKET 2 / 19');
});
