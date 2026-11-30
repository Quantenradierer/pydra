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

  // ✕ leaves the door straight back to the calendar.
  await page.getByTestId('stage-exit').click();
  await expect(page.getByTestId('advent-day-4')).toBeVisible();
});

/** Days 2 and 3 use Day 1's houses and windows; the new "Verwerfen" bin sits beside the Internet strip. */
test('door 4: Day 2 shows the Day-1 layout with the Verwerfen bin', async ({ page }) => {
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-4').click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await stage.getByRole('button', { name: 'Schicht beginnen' }).click();
  await page.evaluate(() => (window as unknown as { __game: { memo(d: number): void } }).__game.memo(2));
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText('Tag 2');
  await stage.getByRole('button', { name: 'Schalter öffnen' }).click();

  await expect(stage.locator('#rs-top')).toContainText('Tag 2');
  await expect(stage.locator('#rs-stamps')).toHaveCount(0);
  await expect(stage.locator('#rs-w-oma')).toBeVisible();
  await expect(stage.locator('#rs-w-papa')).toBeVisible();
  await expect(stage.locator('#rs-world .bld.net')).toBeVisible();
  await expect(stage.locator('#rs-bin')).toContainText('Verwerfen');
  await expect(stage.locator('#rs-drules')).toContainText('Falsche Oma');
  await expect(stage.locator('#rs-pc')).toContainText('PAKET 1 / 20');
  // The first packet is Oma asking Lena: it goes to Lena's window.
  await expect(stage.locator('#rs-pc')).toContainText('Kommst du Samstag zum Kaffee');
  await stage.locator('#rs-w-lena').click();
  await expect(stage.locator('#rs-score')).toHaveText('✓ 1');
  await expect(stage.locator('#rs-pc')).toContainText('PAKET 2 / 20');
});
