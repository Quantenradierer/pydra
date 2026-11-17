import { describe, expect, it } from 'vitest';
import { clampTo, pointOn, ring, threadCurve } from './threads.ts';

describe('the Fadenbrett', () => {
  it('a thread starts and ends at its pins and sags; the way back bends to the other side', () => {
    const a = { x: 0, y: 0 };
    const b = { x: 100, y: 0 };
    const there = threadCurve(a, b);
    expect(pointOn(there, 0)).toEqual(a);
    expect(pointOn(there, 1)).toEqual(b);
    const back = threadCurve(b, a);
    expect(Math.sign(there.c.y - 8)).toBe(-Math.sign(back.c.y - 8));
    // Repeated threads fan out.
    expect(Math.abs(threadCurve(a, b, 2).c.y - 8)).toBeGreaterThan(Math.abs(there.c.y - 8));
  });

  it('a ring of pins stays on the board; a turned ring has two pins on top and one in the middle of each side', () => {
    const pins = ring(10, 360, 350, { x: 30, y: 40 }, 0.5);
    for (const p of pins) expect(clampTo(p, 360, 350, 48, 70)).toEqual(p);
    const top = Math.min(...pins.map((p) => p.y));
    expect(pins.filter((p) => Math.abs(p.y - top) < 0.01)).toHaveLength(2);
    expect(pins.filter((p) => Math.abs(p.y - 175) < 0.01)).toHaveLength(2);
    expect(clampTo({ x: -5, y: 400 }, 360, 350, 48, 70)).toEqual({ x: 24, y: 315 });
  });
});
