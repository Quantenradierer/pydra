/**
 * Das Fadenbrett in the browser (geometry in threads.ts): a corkboard with pins (the door draws each one: S13 a
 * portrait in a frame, T13 could draw a coat of arms), threads between pins (faint, plain or bold, red or gold, with a
 * small arrow for the direction), small envelopes that fly along a thread, a badge per pin that bumps when it
 * changes, and speech bubbles over (or, near the top edge, under) a pin.
 *
 * Pins can be dragged around (the threads follow); a tap without moving calls `onTap`, a tap on a thread `onTapThread`.
 * `onMove(id, at, done)` tells the door where a pin is while it is dragged and where it was dropped (T13: snap a knight
 * to a table with `place`). Only the pins take the touch; the cork around them still scrolls the page.
 */
import { h } from '../dom.ts';
import { angleOn, clampTo, pathOf, pointOn, threadCurve, type Point } from './threads.ts';

const NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}, ...children: (Node | string)[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, String(v));
  for (const c of children) e.append(c);
  return e;
}

/** Markup parsed in the SVG namespace, appended to `g`. */
function fill(g: SVGGElement, markup: string) {
  const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}">${markup}</svg>`, 'image/svg+xml');
  g.replaceChildren(...[...doc.documentElement.childNodes].map((c) => document.importNode(c, true)));
}

export interface BoardPin {
  id: string;
  at: Point;
  /** Under the pin. */
  label?: string;
  /** For screen readers (default: the label). */
  title?: string;
}

export interface ThreadLook {
  id: string;
  from: string;
  to: string;
  /** Repeated threads between the same two pins fan out. */
  lane?: number;
  tone?: 'faint' | 'plain' | 'bold';
  color?: 'red' | 'gold';
  /** A small arrow from `from` to `to` (default true). */
  arrow?: boolean;
}

export interface BoardBubble {
  text: string;
  /** Red, green or plain parchment. */
  mood?: 'bad' | 'good';
}

export interface ThreadBoardOptions {
  width: number;
  height: number;
  pins: readonly BoardPin[];
  /** Every pin's size on the board (for dragging, bubbles and the label). */
  pinSize: { w: number; h: number };
  /** The pin's drawing, centred on 0,0; `look` is the door's word for a mood or state. */
  drawPin(id: string, look: string): string;
  label: string;
  onTap?(id: string): void;
  onTapThread?(id: string): void;
  onMove?(id: string, at: Point, done: boolean): void;
}

export interface FlyOptions {
  ms: number;
  lane?: number;
  /** Called the moment the envelope arrives (at once with `ms` 0). */
  onArrive?(): void;
}

export interface ThreadBoard {
  root: HTMLElement;
  setThreads(threads: readonly ThreadLook[]): void;
  /** A small envelope flies along the thread from `from` to `to`; resolves when it has arrived (or was stopped). */
  fly(from: string, to: string, opts: FlyOptions): Promise<void>;
  /** Redraws a pin with another look (a face, a state). */
  look(id: string, look: string): void;
  /** Toggles a class on a pin (`tb-<name>` in the CSS: selected, marked, jailed, …). */
  mark(id: string, name: string, on: boolean): void;
  /** The pin's badge; a changed text bumps once; undefined hides it. */
  badge(id: string, text: string | undefined): void;
  bubble(id: string, b: BoardBubble | undefined): void;
  clearBubbles(): void;
  /** Moves a pin (kept on the board). */
  place(id: string, at: Point): void;
  positions(): Record<string, Point>;
  /** Pins glide to new places together (the threads follow); `ms` 0 jumps. */
  glide(to: Readonly<Record<string, Point>>, ms: number): Promise<void>;
  /** Stops envelopes in flight and gliding pins (their promises resolve). */
  stop(): void;
}

export function createThreadBoard(o: ThreadBoardOptions): ThreadBoard {
  const { width: W, height: H } = o;
  const { w: PW, h: PH } = o.pinSize;
  const at = new Map(o.pins.map((p) => [p.id, { ...p.at }]));
  const looks = new Map(o.pins.map((p) => [p.id, 'calm']));
  let threads: readonly ThreadLook[] = [];

  const art = el('svg', { class: 'tb-board', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label });
  const cork = el('rect', { class: 'tb-cork', x: 0, y: 0, width: W, height: H, rx: 6 });
  const corkDots = el('g', { class: 'tb-cork-dots' });
  for (let i = 0; i < 70; i++) {
    // A fixed scatter of darker specks: the cork's grain.
    const x = (i * 97.3) % W;
    const y = (i * 53.7 + (i % 7) * 19) % H;
    corkDots.append(el('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: (0.8 + (i % 3) * 0.5).toFixed(1) }));
  }
  const threadLayer = el('g', { class: 'tb-threads' });
  const flightLayer = el('g', { class: 'tb-flights' });
  const pinLayer = el('g', { class: 'tb-pins' });
  const bubbleLayer = el('g', { class: 'tb-bubbles' });
  art.append(cork, corkDots, threadLayer, pinLayer, flightLayer, bubbleLayer);
  const root = h('div', { class: 'tb-wrap' });
  root.append(art);

  const pinEls = new Map<string, { g: SVGGElement; inner: SVGGElement; badge: SVGGElement; badgeText: SVGTextElement }>();
  const bubbleEls = new Map<string, SVGGElement>();
  const bubbleOf = new Map<string, BoardBubble>();

  const drawThreads = () => {
    threadLayer.replaceChildren(
      ...threads.map((t) => {
        const a = at.get(t.from);
        const b = at.get(t.to);
        if (!a || !b) return el('g');
        const curve = threadCurve(a, b, t.lane ?? 0);
        const d = pathOf(curve);
        const g = el('g', {
          class: `tb-thread tb-${t.tone ?? 'plain'}${t.color ? ` tb-${t.color}` : ''}`,
          'data-thread': t.id,
          'data-from': t.from,
          'data-to': t.to,
          ...(t.color ? { 'data-color': t.color } : {}),
        });
        g.append(el('path', { class: 'tb-thread-line', d }));
        if (t.arrow !== false) {
          const p = pointOn(curve, 0.62);
          g.append(el('path', { class: 'tb-thread-arrow', d: 'M-3.2 -2.8 L1.8 0 L-3.2 2.8', transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angleOn(curve, 0.62).toFixed(0)})` }));
        }
        if (o.onTapThread) {
          const hit = el('path', { class: 'tb-thread-hit', d });
          hit.addEventListener('click', () => o.onTapThread?.(t.id));
          g.append(hit);
        }
        return g;
      }),
    );
  };

  const placeBubble = (id: string) => {
    bubbleEls.get(id)?.remove();
    bubbleEls.delete(id);
    const b = bubbleOf.get(id);
    const p = at.get(id);
    if (!b || !p) return;
    const w = Math.max(20, b.text.length * 5.7 + 12);
    // Over the pin if there is room and it hides no other pin's face or name; else under it, if that hides less.
    const left0 = Math.min(W - 2 - w, Math.max(2, p.x - w / 2));
    const covers = (top: number) =>
      [...at].filter(([other, q]) => other !== id && left0 < q.x + PW / 2 && left0 + w > q.x - PW / 2 && top < q.y + PH / 2 + 14 && top + 20 > q.y - PH / 2).length;
    const roomAbove = p.y - PH / 2 - 22 >= 0;
    const roomBelow = p.y + PH / 2 + 32 <= H;
    const above = roomAbove && (!roomBelow || covers(p.y - PH / 2 - 17) <= covers(p.y + PH / 2 + 12));
    const tipY = above ? p.y - PH / 2 + 2 : p.y + PH / 2 + 12;
    const left = Math.min(W - 2 - w, Math.max(2, p.x - w / 2));
    const sx = left + w / 2 - p.x;
    const body = above
      ? `M${(sx - w / 2).toFixed(1)} -19 h${w.toFixed(1)} v14 H4 l-4 5 l-4 -5 H${(sx - w / 2).toFixed(1)}Z`
      : `M${(sx - w / 2).toFixed(1)} 19 h${w.toFixed(1)} v-14 H4 l-4 -5 l-4 5 H${(sx - w / 2).toFixed(1)}Z`;
    const g = el(
      'g',
      { class: `tb-bubble${b.mood ? ` tb-bubble-${b.mood}` : ''}`, transform: `translate(${p.x.toFixed(1)} ${tipY.toFixed(1)})`, 'data-bubble': id },
      el('g', { class: `tb-bubble-pop${above ? '' : ' tb-below'}` }, el('path', { d: body }), el('text', { x: sx.toFixed(1), y: above ? -8.4 : 15.6 }, b.text)),
    );
    bubbleEls.set(id, g);
    bubbleLayer.append(g);
  };

  const movePin = (id: string, p: Point) => {
    const q = clampTo(p, W, H, PW, PH + 12);
    at.set(id, q);
    pinEls.get(id)?.g.setAttribute('transform', `translate(${q.x.toFixed(1)} ${q.y.toFixed(1)})`);
  };

  const toBoard = (e: PointerEvent): Point => {
    const m = art.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: pt.x, y: pt.y };
  };

  for (const pin of o.pins) {
    const inner = el('g', { class: 'tb-pin-art' });
    fill(inner, o.drawPin(pin.id, 'calm'));
    const badgeText = el('text', { class: 'tb-badge-text', x: 0, y: 3.4 });
    const badge = el('g', { class: 'tb-badge', transform: `translate(${(PW / 2 - 3).toFixed(1)} ${(-PH / 2 + 3).toFixed(1)})`, visibility: 'hidden' }, el('g', { class: 'tb-badge-pop' }, el('circle', { r: 7.5 }), badgeText));
    const g = el(
      'g',
      { class: 'tb-pin', 'data-pin': pin.id, tabindex: 0, role: 'button', 'aria-label': pin.title ?? pin.label ?? pin.id },
      el('rect', { class: 'tb-pin-hit', x: -PW / 2, y: -PH / 2, width: PW, height: PH + 12 }),
      inner,
      ...(pin.label ? [el('text', { class: 'tb-label', x: 0, y: (PH / 2 + 10).toFixed(1) }, pin.label)] : []),
      badge,
    );
    pinEls.set(pin.id, { g, inner, badge, badgeText });
    pinLayer.append(g);
    movePin(pin.id, pin.at);

    let start: { p: Point; pin: Point; id: number } | undefined;
    let dragging = false;
    g.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      start = { p: toBoard(e), pin: { ...at.get(pin.id)! }, id: e.pointerId };
      dragging = false;
      g.setPointerCapture?.(e.pointerId);
    });
    g.addEventListener('pointermove', (e) => {
      if (!start || e.pointerId !== start.id) return;
      const p = toBoard(e);
      const dx = p.x - start.p.x;
      const dy = p.y - start.p.y;
      if (!dragging && Math.hypot(dx, dy) < 6) return;
      if (!dragging) {
        dragging = true;
        g.classList.add('tb-dragging');
        pinLayer.append(g);
      }
      movePin(pin.id, { x: start.pin.x + dx, y: start.pin.y + dy });
      drawThreads();
      if (bubbleOf.has(pin.id)) placeBubble(pin.id);
      o.onMove?.(pin.id, at.get(pin.id)!, false);
    });
    const end = (e: PointerEvent, cancelled: boolean) => {
      if (!start || e.pointerId !== start.id) return;
      start = undefined;
      g.classList.remove('tb-dragging');
      if (dragging) o.onMove?.(pin.id, at.get(pin.id)!, true);
      else if (!cancelled) o.onTap?.(pin.id);
      dragging = false;
    };
    g.addEventListener('pointerup', (e) => end(e, false));
    g.addEventListener('pointercancel', (e) => end(e, true));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        o.onTap?.(pin.id);
      }
    });
  }

  const flights = new Set<{ frame?: number; done: () => void }>();

  return {
    root,
    setThreads(next) {
      threads = next;
      drawThreads();
    },
    fly(from, to, opts) {
      const a = at.get(from);
      const b = at.get(to);
      if (!a || !b || opts.ms <= 0) {
        opts.onArrive?.();
        return Promise.resolve();
      }
      const curve = threadCurve(a, b, opts.lane ?? 0);
      const env = el(
        'g',
        { class: 'tb-envelope', 'data-from': from, 'data-to': to },
        el('rect', { x: -7, y: -5, width: 14, height: 10, rx: 1.2 }),
        el('path', { class: 'tb-envelope-fold', d: 'M-7 -5 L0 1 L7 -5' }),
        el('circle', { class: 'tb-envelope-seal', cx: 0, cy: 1.4, r: 2 }),
      );
      flightLayer.append(env);
      return new Promise<void>((resolve) => {
        const t0 = performance.now();
        const flight: { frame?: number; done: () => void } = {
          done: () => {
            if (flight.frame !== undefined) cancelAnimationFrame(flight.frame);
            env.remove();
            flights.delete(flight);
            resolve();
          },
        };
        flights.add(flight);
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / opts.ms);
          // Ease in and out, and a little hop in the middle.
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          const p = pointOn(curve, e);
          const hop = Math.sin(Math.PI * e) * 10;
          env.setAttribute('transform', `translate(${p.x.toFixed(1)} ${(p.y - hop).toFixed(1)}) rotate(${(Math.sin(e * 6) * 8).toFixed(0)})`);
          if (t >= 1) {
            opts.onArrive?.();
            flight.done();
          } else flight.frame = requestAnimationFrame(tick);
        };
        flight.frame = requestAnimationFrame(tick);
      });
    },
    look(id, look) {
      const p = pinEls.get(id);
      if (!p || looks.get(id) === look) return;
      looks.set(id, look);
      fill(p.inner, o.drawPin(id, look));
      p.g.dataset.look = look;
    },
    mark(id, name, on) {
      pinEls.get(id)?.g.classList.toggle(`tb-${name}`, on);
    },
    badge(id, text) {
      const p = pinEls.get(id);
      if (!p) return;
      const before = p.badge.getAttribute('visibility') === 'hidden' ? undefined : p.badgeText.textContent;
      p.badge.setAttribute('visibility', text === undefined ? 'hidden' : 'visible');
      p.badgeText.textContent = text ?? '';
      p.g.dataset.badge = text ?? '';
      if (text !== undefined && before !== text) {
        p.badge.classList.remove('tb-bump');
        void p.badge.getBoundingClientRect();
        p.badge.classList.add('tb-bump');
      }
    },
    bubble(id, b) {
      if (b) bubbleOf.set(id, b);
      else bubbleOf.delete(id);
      placeBubble(id);
    },
    clearBubbles() {
      bubbleOf.clear();
      bubbleEls.clear();
      bubbleLayer.replaceChildren();
    },
    place(id, p) {
      movePin(id, p);
      drawThreads();
      if (bubbleOf.has(id)) placeBubble(id);
    },
    positions() {
      return Object.fromEntries([...at].map(([id, p]) => [id, { ...p }]));
    },
    glide(to, ms) {
      const from = Object.fromEntries(Object.keys(to).map((id) => [id, { ...(at.get(id) ?? to[id]!) }]));
      const step = (e: number) => {
        for (const [id, b] of Object.entries(to)) {
          const a = from[id]!;
          movePin(id, { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e });
        }
        drawThreads();
        for (const id of bubbleOf.keys()) placeBubble(id);
      };
      if (ms <= 0) {
        step(1);
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        const t0 = performance.now();
        const flight: { frame?: number; done: () => void } = {
          done: () => {
            if (flight.frame !== undefined) cancelAnimationFrame(flight.frame);
            flights.delete(flight);
            resolve();
          },
        };
        flights.add(flight);
        const tick = (now: number) => {
          const t = Math.min(1, (now - t0) / ms);
          step(t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
          if (t >= 1) flight.done();
          else flight.frame = requestAnimationFrame(tick);
        };
        flight.frame = requestAnimationFrame(tick);
      });
    },
    stop() {
      for (const f of [...flights]) f.done();
    },
  };
}
