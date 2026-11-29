import { expect, test } from '@playwright/test';

/** Door 7 "Wenn – dann": the game opens full screen; one rule "Wand → umdrehen" wins level 1. (?fast: quick ticks) */
test('door 7: Wenn – dann opens full screen and one rule brings the bots home', async ({ page }) => {
  await page.goto('/?heute=2026-12-24&fast#/advent');
  await page.getByTestId('advent-day-7').click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await expect(stage).toBeVisible();
  await expect(stage.locator('#wd-ovT')).toHaveText('1/3 · Eine Regel');
  await expect(stage.locator('header [data-testid=stage-exit]')).toBeVisible();
  await stage.getByRole('button', { name: 'Los' }).click();

  // Rule 1 waits for its action; the bots start at once. Pause, choose, go on.
  await stage.locator('#wd-pause').click();
  await expect(stage.locator('#wd-r0a')).toHaveClass(/pulse/);
  await stage.locator('#wd-r0a').click();
  await expect(stage.locator('#wd-shT')).toHaveText('Regel 1: … dann soll er');
  await stage.locator('#wd-opts .opt[data-v=umdrehen]').click();
  await expect(stage.locator('#wd-r0a')).toContainText('umdrehen');
  await stage.locator('#wd-pause').click();
  await expect(stage.locator('#wd-ovT')).toHaveText(/^Geschafft: \d von 6$/, { timeout: 20_000 });
  await stage.locator('#wd-go').click();
  await expect(stage.locator('#wd-ovT')).toHaveText('2/3 · Das Loch');
});

/** Door 13 "Wenn – dann, Teil 2": stands alone, opens at its own level 1 with the program a player carries in. */
test('door 13: Teil 2 opens at its first level with a recap and a program already in place', async ({ page }) => {
  await page.goto('/?heute=2026-12-24#/advent');
  await page.getByTestId('advent-day-13').click();
  await page.getByTestId('advent-next').click();
  const stage = page.getByTestId('stage');
  await expect(stage.locator('#wd-ovT')).toHaveText('Teil 2 · 1/3 · Die Treppe');
  await expect(stage.locator('#wd-ovB')).toContainText('Kurz zur Erinnerung');
  await stage.getByRole('button', { name: 'Los' }).click();
  await expect(stage.locator('#wd-ttl')).toHaveText('1/3 · Die Treppe');
  await expect(stage.locator('#wd-r0a')).toContainText('umdrehen');
  await expect(stage.locator('#wd-r1a')).toContainText('reinfallen');
  await expect(stage.locator('#wd-slots')).toHaveText('2 von 2 Plätzen');
});
