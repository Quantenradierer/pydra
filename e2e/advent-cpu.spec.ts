import { expect, test } from '@playwright/test';

/** Door 5 "Du bist die CPU": the game opens full screen; the first line is guided (tap rax, type 5, OK). */
test('door 5: Du bist die CPU opens full screen and the guided first line puts 5 into rax', async ({ page }) => {
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-5').click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await expect(stage).toBeVisible();
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText('Du bist die CPU');
  await expect(page.getByTestId('stage-exit')).toBeVisible();
  await stage.getByRole('button', { name: 'Los' }).click();

  // Level 1: rip points at line 1, the coach card asks for rax; the exit sits in the top bar.
  await expect(stage.locator('#cpu-top')).toContainText('Level 1/6');
  await expect(stage.locator('#cpu-top [data-testid=stage-exit]')).toBeVisible();
  await expect(stage.locator('#cpu-ln-0')).toHaveClass(/cur/);
  await expect(stage.locator('#cpu-hint')).toContainText('Tippe auf rax.');
  await expect(stage.locator('#cpu-r-rax')).toHaveClass(/pulse/);
  await stage.locator('#cpu-r-rax').click();
  await expect(stage.locator('#cpu-hint')).toContainText('Tippe die neue Zahl ein: 5.');
  await stage.locator('#cpu-k5').click();
  await expect(stage.locator('#cpu-hint')).toContainText('Jetzt OK');
  await stage.locator('#cpu-ok').click();
  await expect(stage.locator('#cpu-r-rax .v')).toHaveText('5');
  await expect(stage.locator('#cpu-ln-1')).toHaveClass(/cur/);
  await expect(stage.locator('#cpu-hint')).toContainText('✓ rax ist jetzt 5. rip ist eine Zeile weitergerückt.');
  // The coach marks an instruction only the first time: the next mov has no mark and the plain question.
  await expect(stage.locator('.pulse')).toHaveCount(0);
  await expect(stage.locator('#cpu-hint')).not.toHaveClass(/coach/);
  await expect(stage.locator('#cpu-hint')).toContainText('Welches Register ändert sich?');

  // A wrong register explains itself in red.
  await stage.locator('#cpu-r-rcx').click();
  await expect(stage.locator('#cpu-fb')).toHaveText('mov rbx, 2 ändert nur rbx (das Ziel steht immer zuerst). rcx bleibt, wie es ist.');
});

/** Door 10 "Du bist die CPU, Teil 2": works on its own and opens at Teil 2, level 1 "Der Speicher". */
test('door 10: Teil 2 opens at its own intro and level 1 writes into memory', async ({ page }) => {
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-10').click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText('Du bist wieder die CPU');
  await stage.getByRole('button', { name: 'Los' }).click();
  await expect(stage.getByRole('heading', { level: 1 })).toHaveText('Der Speicher');
  await expect(stage.locator('.screen')).toContainText('Teil 2 · Level 1 von 9');
  await stage.getByRole('button', { name: 'Programm starten' }).click();

  await expect(stage.locator('#cpu-top')).toContainText('Teil 2 · Level 1/9');
  // Teil 2 can be played alone: its first mov is coached too.
  await expect(stage.locator('#cpu-r-rax')).toHaveClass(/pulse/);
  await expect(stage.locator('#cpu-hint')).toContainText('Tippe auf rax.');
  await stage.locator('#cpu-r-rax').click();
  await stage.locator('#cpu-k7').click();
  await stage.locator('#cpu-ok').click();
  await expect(stage.locator('#cpu-ln-1')).toHaveClass(/cur/);
  // mov [8], rax is new in Teil 2: the coach marks the memory cell before any tap.
  await expect(stage.locator('#cpu-r-m8')).toHaveClass(/pulse/);
  await expect(stage.locator('#cpu-hint')).toContainText('Tippe [8] an.');
  await stage.locator('#cpu-r-m8').click();
  await stage.locator('#cpu-k7').click();
  await stage.locator('#cpu-ok').click();
  await expect(stage.locator('#cpu-r-m8 .v')).toHaveText('7');
  await expect(stage.locator('#cpu-hint')).toContainText('✓ In Zelle 8 steht jetzt 7.');
});
