import { expect, test, type Page } from '@playwright/test';

/** The game's test hook (as in the prototype): screen positions of the nodes and the game state. */
interface Net {
  G: { nodes: { x: number; y: number }[]; tut: number; t: number; over: boolean; offer: unknown; placing: boolean; ghost: unknown; toast: { msg: string } | null };
  toScreen(n: { x: number; y: number }): { x: number; y: number };
  pick(i: number): void;
  placeSw(p: unknown): void;
  suggestSpot(): unknown;
}

/** Taps node `i` (0 = the data centre, 1 = the first house, 2 = the guided second house) on the canvas. */
async function tapNode(page: Page, i: number) {
  const p = await page.evaluate((i) => {
    const n = (window as unknown as { __net: Net }).__net;
    return n.toScreen(n.G.nodes[i]!);
  }, i);
  const box = (await page.getByTestId('nb-canvas').boundingBox())!;
  await page.mouse.click(box.x + p.x, box.y + p.y);
}

test('Netzbau (door 1): the guided opening, houses pass data on, pause, game over, then the door goes on', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?heute=2026-12-24&speed=4#/advent');
  await page.getByTestId('advent-day-1').click();
  await expect(page.getByTestId('advent-door')).toHaveAttribute('data-door', 'NB');
  await expect(page.getByTestId('advent-door')).toContainText('Rechenzentrum');
  await page.getByTestId('advent-next').click();

  // The game opens full screen; the first cable is guided.
  await expect(page.getByTestId('stage')).toBeVisible();
  const hint = page.getByTestId('nb-hint');
  await expect(hint).toHaveText('Tippe das Haus an.');
  await expect(page.getByTestId('nb-cables')).toHaveText('3');
  await tapNode(page, 1);
  await expect(hint).toHaveText('Jetzt das Rechenzentrum antippen.');
  await tapNode(page, 0);
  await expect(page.getByTestId('nb-cables')).toHaveText('2');

  // A second house comes, out of the data centre's reach: it goes online through house 1.
  await expect(hint).toHaveText('Neues Haus! Tippe es an.');
  await tapNode(page, 2);
  await expect(hint).toContainText('Das Rechenzentrum ist zu weit. Tippe das erste Haus an.');
  await tapNode(page, 1);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __net: Net }).__net.G.tut)).toBe(2);
  expect(await page.evaluate(() => (window as unknown as { __net: Net }).__net.G.toast?.msg)).toBe('Häuser leiten Daten weiter!');

  // Closing the game holds the world still; "Weiterspielen" goes on.
  await page.getByTestId('stage-exit').click();
  await expect(page.getByTestId('stage')).toBeHidden();
  const t0 = await page.evaluate(() => (window as unknown as { __net: Net }).__net.G.t);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as unknown as { __net: Net }).__net.G.t)).toBe(t0);
  await page.getByTestId('stage-resume').click();
  await expect(page.getByTestId('stage')).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __net: Net }).__net.G.t)).toBeGreaterThan(t0);

  // Doing nothing more: the houses' rings run out, three lives are lost (deliveries are picked so time goes on).
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const n = (window as unknown as { __net: Net }).__net;
          if (n.G.offer) n.pick(0);
          else if (n.G.placing) n.placeSw(n.G.ghost ?? n.suggestSpot());
          return n.G.over;
        }),
      { timeout: 90_000, intervals: [250] },
    )
    .toBe(true);
  await expect(page.getByTestId('nb-end')).toBeVisible();
  await expect(page.getByTestId('nb-end')).toContainText('Daten');
  await expect(page.getByTestId('nb-again')).toHaveText('Noch mal');
  await expect(page.getByTestId('stage-exit')).toHaveClass(/ready/);
  await page.getByTestId('stage-next').click();

  // No quiz: straight to the Auflösung.
  await expect(page.getByTestId('stage')).toBeHidden();
  await expect(page.getByTestId('advent-resolution')).toBeVisible();
  await expect(page.getByTestId('advent-resolution')).toContainText('Redundanz');
});
