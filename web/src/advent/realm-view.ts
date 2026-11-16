/**
 * Die Karte des Reiches in the browser (data and routes in realm.ts): land, the river, forests, roads (with their length
 * if the door wants it), castles, seats, the monastery, ford and bridge, each with its name. On top, door by door:
 * figures sitting at a place (robbers with their sack, a hut), messengers that walk routes carrying what they carry
 * (chest, open chest, key, basket, letter), marks on places and roads, small tags beside places (T6's tablets),
 * speech bubbles at a place (what a robber says when he stops a messenger: shown the moment it happens, at the spot),
 * and an overlay layer for anything else (S5's threads between people). Used by S3, later S5 and T6.
 *
 * `focus` zooms to a few places; names that would be cut off at the edge of the zoomed view are hidden.
 */
import { h, svg } from '../dom.ts';
import { drawnLength, placeOf, pointAlong, roadBetween, type Place, type Realm } from './realm.ts';

const NS = 'http://www.w3.org/2000/svg';

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number | undefined> = {}, ...children: (Node | string)[]): SVGElementTagNameMap[K] {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined) e.setAttribute(k, String(v));
  for (const c of children) e.append(c);
  return e;
}

/** Markup for a group, parsed in the SVG namespace. */
function group(markup: string, attrs: Record<string, string | number | undefined> = {}): SVGGElement {
  const g = el('g', attrs);
  const doc = new DOMParser().parseFromString(`<svg xmlns="${NS}">${markup}</svg>`, 'image/svg+xml');
  for (const c of [...doc.documentElement.childNodes]) g.append(document.importNode(c, true));
  return g;
}

// ------------------------------------------------------------------ drawings (local coordinates, 0,0 = the spot)

const ICON: Record<Place['kind'], string> = {
  castle: `<path class="rm-wall" d="M-14 8 V-6 h4 v-3 h3 v3 h4 v-3 h3 v3 h4 v-3 h3 v3 h4 V8Z"/>
    <path class="rm-wall rm-keep" d="M-5 8 V-14 h2 v-3 h3 v3 h3 v-3 h2 v3 h0 V8Z" transform="translate(0.5 0)"/>
    <path class="rm-door" d="M-2.5 8 v-5 a2.5 2.5 0 0 1 5 0 v5Z"/>
    <path class="rm-pole" d="M0 -17 V-26"/><path class="rm-flag rm-flag-king" d="M0 -26 h9 l-3 3 l3 3 h-9Z"/>`,
  seat: `<path class="rm-wall" d="M-7 6 V-5 h3 v-3 h2.5 v3 h3 v-3 h2.5 v3 h3 V6Z"/>
    <path class="rm-door" d="M-1.8 6 v-3.5 a1.8 1.8 0 0 1 3.6 0 v3.5Z"/>
    <path class="rm-pole" d="M0 -8 V-15"/><path class="rm-flag" d="M0 -15 h6 l-2 2 l2 2 h-6Z"/>`,
  monastery: `<path class="rm-church" d="M-9 7 V-2 L-3 -7 L3 -2 V7Z"/><path class="rm-church" d="M3 7 V-1 h7 V7Z"/>
    <path class="rm-cross" d="M-3 -7 V-14 M-5.5 -11.5 h5"/>`,
  village: `<path class="rm-house" d="M-8 6 v-6 l4 -4 l4 4 v6Z"/><path class="rm-house" d="M1 6 v-5 l3.5 -3.5 l3.5 3.5 v5Z"/>`,
  ford: `<ellipse class="rm-stone" cx="-5" cy="-3" rx="2.6" ry="1.8"/><ellipse class="rm-stone" cx="0" cy="0.5" rx="2.6" ry="1.8"/>
    <ellipse class="rm-stone" cx="5" cy="3.5" rx="2.6" ry="1.8"/>`,
  bridge: `<path class="rm-bridge" d="M-11 3 Q0 -7 11 3 v3 Q0 -3 -11 6Z"/><path class="rm-bridge-rail" d="M-10 0 Q0 -9 10 0"/>`,
  forest: '',
  crossroads: '<circle class="rm-cross-dot" r="2.5"/>',
};

/** Trees around a forest spot. */
const TREES = [
  [-22, -6, 1],
  [-12, -14, 1.1],
  [0, -18, 0.9],
  [13, -13, 1.15],
  [23, -4, 0.95],
  [-18, 9, 1.05],
  [18, 10, 1],
  [-6, 14, 0.9],
  [7, 15, 1.05],
] as const;
const tree = ([x, y, s]: readonly [number, number, number]) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path class="rm-trunk" d="M0 5 V9"/><path class="rm-tree" d="M0 -8 L6 5 H-6Z"/></g>`;

export type CarryLook = 'none' | 'chest' | 'chest-open' | 'key' | 'basket' | 'letter';

const CARRY: Record<CarryLook, string> = {
  none: '',
  chest: `<rect class="rm-chest" x="-6" y="-5" width="12" height="8" rx="1.2"/><path class="rm-chest-band" d="M-6 -1.5 h12"/>
    <rect class="rm-lock" x="-1.6" y="-2.6" width="3.2" height="3" rx="0.6"/>`,
  'chest-open': `<rect class="rm-chest rm-chest-read" x="-6" y="-3" width="12" height="6" rx="1.2"/>
    <path class="rm-chest rm-chest-read" d="M-6 -3 L-7 -10 h12 L6 -3Z"/><path class="rm-paper" d="M-3 -4 v-7 h6 v7"/><path class="rm-paper-lines" d="M-1.6 -9 h3.2 M-1.6 -7 h3.2"/>`,
  key: `<circle class="rm-key" cx="-3.5" cy="-1" r="2.6"/><path class="rm-key-bit" d="M-1 -1 h7 M4 -1 v2.6 M6 -1 v2"/>`,
  basket: `<path class="rm-basket" d="M-7 -3 h14 l-2 7 h-10Z"/><path class="rm-basket-weave" d="M-6 0 h12 M-3 -3 l-1 7 M1 -3 v7 M4.5 -3 l-0.5 7"/>
    <path class="rm-shackle" d="M-4 -3 v-2.5 a1.8 1.8 0 0 1 3.6 0"/><path class="rm-shackle" d="M1.5 -3 v-3.5 a1.8 1.8 0 0 1 3.6 0 v1"/>`,
  letter: `<rect class="rm-letter" x="-6" y="-4" width="12" height="8" rx="0.8"/><path class="rm-letter-fold" d="M-6 -4 L0 1 L6 -4"/>`,
};

export type WalkerLook = 'messenger' | 'escort' | 'thief';

const PERSON = (cls: string) => `<circle class="rm-head" cy="-11" r="3"/><path class="rm-body ${cls}" d="M0 -8 L5 4 H-5Z"/>`;
const WALKER: Record<WalkerLook, string> = {
  messenger: PERSON('rm-messenger'),
  escort: `<g transform="translate(-8 2)">${PERSON('rm-guard')}<path class="rm-spear" d="M5 -16 V4"/></g>${PERSON('rm-messenger')}`,
  thief: `<circle class="rm-head" cy="-11" r="3"/><path class="rm-body rm-thief" d="M0 -15 Q5 -13 4 -8 L6 4 H-6 L-4 -8 Q-5 -13 0 -15Z"/>`,
};

export type FigureLook = 'robber' | 'hut';
const FIGURE: Record<FigureLook, string> = {
  robber: `<path class="rm-body rm-robber" d="M0 -16 Q6 -14 5 -8 L7 5 H-7 L-5 -8 Q-6 -14 0 -16Z"/><circle class="rm-face" cy="-10" r="2.4"/>
    <path class="rm-sack" d="M6 -2 q6 -1 6 5 q0 4 -6 4 q-5 0 -4 -5 q0 -3 4 -4Z"/><path class="rm-sack-tie" d="M6 -2 l1.5 -2"/>`,
  hut: `<path class="rm-hut" d="M-8 6 V-1 L0 -8 L8 -1 V6Z"/><path class="rm-door" d="M-1.5 6 v-4 h3 v4Z"/>`,
};

// ------------------------------------------------------------------ the map

export interface Walker {
  route: readonly string[];
  carry: CarryLook;
  look?: WalkerLook;
  /**
   * He is stopped here for a while (a robber), carrying `carry` meanwhile; then he goes on, unless it is the end.
   * `say`: a bubble pops up at the place the moment he is stopped (it stays until the door clears it).
   */
  pause?: { at: string; carry?: CarryLook; say?: Bubble };
  /** Called once, the moment he reaches the pause (at once with `ms` 0): the door can count what just happened. */
  onStop?(): void;
  /** What he carries once he has arrived (default: the same). */
  arrive?: CarryLook;
  /** Disappears on arrival (into a robber's sack). */
  vanish?: boolean;
}

/** A speech bubble at a place: `bad` (red), `good` (green) or plain. */
export interface Bubble {
  text: string;
  mood?: 'bad' | 'good';
  /** Offset of the bubble's tip from the place (default: just above it). */
  dx?: number;
  dy?: number;
  /** Does not cover a bubble already there (a shrug should not hide what just went wrong at the same spot). */
  weak?: boolean;
}

export interface Figure {
  id: string;
  at: string;
  look: FigureLook;
  /** Offset from the place, on the drawing. */
  dx?: number;
  dy?: number;
  /** A small number on the figure (what is in the sack); hidden when empty or "0". */
  badge?: string;
  label?: string;
}

export interface MapOptions {
  /** Draw each road's length at its middle (T6). */
  lengths?: boolean;
  /** Places are buttons (T6); the callback gets the place id. */
  onPlace?(id: string): void;
  /** What a screen reader hears for the map. */
  label?: string;
}

export interface RealmMap {
  root: HTMLElement;
  /** Door-specific drawings go here (above roads and places, below figures and walkers). */
  overlay: SVGGElement;
  /** Shows only these places (with room around them); no argument: the whole realm. */
  focus(ids?: readonly string[]): void;
  /** Marks a place (a class on it, e.g. "alert" for a ring); undefined clears. */
  markPlace(id: string, mark: string | undefined): void;
  markRoad(a: string, b: string, mark: string | undefined): void;
  /** A small tag beside a place; undefined removes it. */
  tag(id: string, text: string | undefined): void;
  /** Figures sitting at places; a badge that changed since the last call bumps once. */
  setFigures(figures: readonly Figure[]): void;
  /** A speech bubble at a place (one per place, the newest wins); undefined removes it. */
  bubble(id: string, bubble: Bubble | undefined): void;
  clearBubbles(): void;
  /** Messengers walk their routes; resolves when all have arrived (at once with `ms` 0). Starting again stops the last. */
  walk(walkers: readonly Walker[], ms: number): Promise<void>;
  /** Removes all walkers and stops a walk. */
  clearWalkers(): void;
  dispose(): void;
}

export function createRealmMap(realm: Realm, o: MapOptions = {}): RealmMap {
  const xs = realm.places.map((p) => p.x);
  const ys = realm.places.map((p) => p.y);
  const full = [Math.min(...xs) - 30, Math.min(...ys) - 30, Math.max(...xs) - Math.min(...xs) + 60, Math.max(...ys) - Math.min(...ys) + 52] as const;
  const art = el('svg', { class: 'rm-map', viewBox: full.join(' '), role: 'img', 'aria-label': o.label ?? 'Karte des Reiches' });
  art.append(el('rect', { class: 'rm-land', x: full[0] - 400, y: full[1] - 400, width: full[2] + 800, height: full[3] + 800 }));

  if (realm.river) {
    const pts = realm.river;
    let d = `M${pts[0]![0]} ${pts[0]![1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1]!;
      const [x1, y1] = pts[i]!;
      d += ` Q${x0 + (x1 - x0) * 0.5 + (i % 2 ? 6 : -6)} ${y0 + (y1 - y0) * 0.5} ${x1} ${y1}`;
    }
    art.append(el('path', { class: 'rm-river-bank', d }), el('path', { class: 'rm-river', d }));
  }
  for (const p of realm.places.filter((x) => x.kind === 'forest')) art.append(group(TREES.map(tree).join(''), { class: 'rm-forest', transform: `translate(${p.x} ${p.y})` }));

  const roads = el('g', { class: 'rm-roads' });
  const roadEls = new Map<string, SVGLineElement>();
  const key = (a: string, b: string) => [a, b].sort().join('|');
  for (const r of realm.roads) {
    const a = placeOf(realm, r.a);
    const b = placeOf(realm, r.b);
    const line = el('line', { class: 'rm-road', x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'data-road': key(r.a, r.b) });
    roadEls.set(key(r.a, r.b), line);
    roads.append(line);
    if (o.lengths) {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      roads.append(el('circle', { class: 'rm-length-bg', cx: mx, cy: my, r: 7 }), el('text', { class: 'rm-length', x: mx, y: my + 3.5 }, String(r.length)));
    }
  }
  art.append(roads);

  const overlay = el('g', { class: 'rm-overlay' });
  const places = el('g', { class: 'rm-places' });
  const placeEls = new Map<string, SVGGElement>();
  const labelEls = new Map<string, SVGTextElement>();
  const tags = new Map<string, SVGGElement>();
  for (const p of realm.places) {
    const g = group(`<circle class="rm-ring" r="15"/>${ICON[p.kind]}`, { class: `rm-place rm-${p.kind}`, transform: `translate(${p.x} ${p.y})`, 'data-place': p.id });
    const below = p.kind === 'forest' ? 24 : p.kind === 'castle' ? 20 : p.kind === 'ford' || p.kind === 'bridge' ? 15 : 17;
    const label = el('text', { class: `rm-label${p.kind === 'castle' ? ' rm-label-big' : ''}`, y: below }, p.name);
    labelEls.set(p.id, label);
    g.append(label);
    if (o.onPlace) {
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', p.name);
      g.addEventListener('click', () => o.onPlace!(p.id));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          o.onPlace!(p.id);
        }
      });
    }
    placeEls.set(p.id, g);
    places.append(g);
  }
  const figures = el('g', { class: 'rm-figures' });
  const walkers = el('g', { class: 'rm-walkers' });
  const bubbles = el('g', { class: 'rm-bubbles' });
  const bubbleEls = new Map<string, SVGGElement>();
  const badges = new Map<string, string | undefined>();
  art.append(places, overlay, figures, walkers, bubbles);
  const root = h('div', { class: 'rm', 'data-testid': 'realm-map' }, art);

  let token = 0;
  let frame: number | undefined;
  let finish: (() => void) | undefined;

  const stopWalk = () => {
    token++;
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    finish?.();
    finish = undefined;
  };

  const map: RealmMap = {
    root,
    overlay,
    focus(ids) {
      for (const l of labelEls.values()) l.classList.remove('rm-label-off');
      for (const g of placeEls.values()) g.classList.remove('rm-place-off');
      if (!ids?.length) return void art.setAttribute('viewBox', full.join(' '));
      const ps = ids.map((id) => placeOf(realm, id));
      const x0 = Math.min(...ps.map((p) => p.x)) - 44;
      const y0 = Math.min(...ps.map((p) => p.y)) - 36;
      const x1 = Math.max(...ps.map((p) => p.x)) + 44;
      const y1 = Math.max(...ps.map((p) => p.y)) + 34;
      art.setAttribute('viewBox', `${x0} ${y0} ${x1 - x0} ${y1 - y0}`);
      // A name cut off at the edge reads as a typo ("ilde"): hide it, the road leading out is enough.
      for (const p of realm.places) {
        const half = p.name.length * 3.6 + 2;
        const below = Number(labelEls.get(p.id)!.getAttribute('y'));
        const off = p.x - half < x0 || p.x + half > x1 || p.y + below > y1 || p.y < y0;
        labelEls.get(p.id)!.classList.toggle('rm-label-off', off);
        placeEls.get(p.id)!.classList.toggle('rm-place-off', p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1);
      }
    },
    markPlace(id, mark) {
      const g = placeEls.get(id);
      if (!g) return;
      for (const c of [...g.classList]) if (c.startsWith('mark-')) g.classList.remove(c);
      if (mark) g.classList.add(`mark-${mark}`);
    },
    markRoad(a, b, mark) {
      const line = roadEls.get(key(a, b));
      if (!line || !roadBetween(realm, a, b)) return;
      for (const c of [...line.classList]) if (c.startsWith('mark-')) line.classList.remove(c);
      if (mark) line.classList.add(`mark-${mark}`);
    },
    tag(id, text) {
      tags.get(id)?.remove();
      tags.delete(id);
      if (text === undefined) return;
      const p = placeOf(realm, id);
      const w = 6 + text.length * 6;
      const g = el('g', { class: 'rm-tag', transform: `translate(${p.x + 12} ${p.y - 20})`, 'data-tag': id });
      g.append(el('rect', { x: 0, y: -8, width: w, height: 12, rx: 3 }), el('text', { x: w / 2, y: 1.5 }, text));
      tags.set(id, g);
      overlay.append(g);
    },
    setFigures(list) {
      figures.replaceChildren(
        ...list.map((f) => {
          const p = placeOf(realm, f.at);
          const g = group(FIGURE[f.look], { class: `rm-figure rm-figure-${f.look}`, transform: `translate(${p.x + (f.dx ?? 0)} ${p.y + (f.dy ?? 0)})`, 'data-figure': f.id });
          if (f.badge && f.badge !== '0') {
            const wide = f.badge.length > 1;
            const b = el(
              'g',
              { class: 'rm-badge-g' },
              el('rect', { class: 'rm-badge', x: wide ? 5 : 6, y: -14, width: wide ? 14 : 12, height: 12, rx: 6 }),
              el('text', { class: 'rm-badge-n', x: 12, y: -5.2 }, f.badge),
            );
            if (badges.has(f.id) && badges.get(f.id) !== f.badge) b.classList.add('rm-bump');
            g.append(b);
          }
          badges.set(f.id, f.badge);
          if (f.label) g.append(el('title', {}, f.label));
          return g;
        }),
      );
    },
    walk(list, ms) {
      stopWalk();
      walkers.replaceChildren();
      const mine = token;
      const items = list.map((w) => {
        const g = el('g', { class: 'rm-walker' });
        const body = group(WALKER[w.look ?? 'messenger']);
        const carry = group(CARRY[w.carry], { class: 'rm-carry', transform: 'translate(0 -20)' });
        g.append(body, carry);
        walkers.append(g);
        const length = drawnLength(realm, w.route);
        const idx = w.pause ? w.route.indexOf(w.pause.at) : -1;
        const pauseAt = idx < 0 ? -1 : drawnLength(realm, w.route.slice(0, idx + 1));
        return { w, g, carry, length, pauseAt, shown: w.carry as CarryLook, fired: false };
      });
      const longest = Math.max(1, ...items.map((i) => i.length));
      const speed = longest / Math.max(1, ms * 0.7);
      const hold = ms * 0.3;
      const setCarry = (it: (typeof items)[number], look: CarryLook) => {
        if (it.shown === look) return;
        it.shown = look;
        it.carry.replaceChildren(...group(CARRY[look]).childNodes);
      };
      const place = (it: (typeof items)[number], t: number) => {
        let s: number;
        let paused = false;
        if (ms <= 0) s = it.length;
        else if (it.pauseAt < 0 || t * speed < it.pauseAt) s = t * speed;
        else if (t < it.pauseAt / speed + hold) {
          s = it.pauseAt;
          paused = true;
        } else s = (t - hold) * speed;
        const arrived = s >= it.length;
        s = Math.min(s, it.length);
        const at = pointAlong(realm, it.w.route, s);
        it.g.setAttribute('transform', `translate(${at.x.toFixed(1)} ${(at.y - 2).toFixed(1)})`);
        const atPause = paused || (it.pauseAt >= 0 && arrived && it.pauseAt >= it.length);
        if (it.pauseAt >= 0 && s >= it.pauseAt && !it.fired) {
          it.fired = true;
          if (it.w.pause?.say) map.bubble(it.w.pause.at, it.w.pause.say);
          it.w.onStop?.();
        }
        setCarry(it, atPause && it.w.pause?.carry ? it.w.pause.carry : arrived ? (it.w.arrive ?? it.w.carry) : it.w.carry);
        it.g.classList.toggle('stopped', atPause);
        if (arrived && it.w.vanish) it.g.classList.add('vanished');
        return arrived && !paused;
      };
      const total = Math.max(0, ...items.map((i) => i.length / speed + (i.pauseAt >= 0 ? hold : 0)));
      if (ms <= 0) {
        for (const it of items) place(it, Infinity);
        return Promise.resolve();
      }
      return new Promise<void>((resolve) => {
        finish = resolve;
        const start = performance.now();
        const tick = (now: number) => {
          if (token !== mine) return;
          const t = now - start;
          for (const it of items) place(it, t);
          if (t >= total) {
            for (const it of items) place(it, total + 1);
            frame = undefined;
            finish = undefined;
            resolve();
          } else frame = requestAnimationFrame(tick);
        };
        for (const it of items) place(it, 0);
        frame = requestAnimationFrame(tick);
      });
    },
    bubble(id, b) {
      if (b?.weak && bubbleEls.has(id)) return;
      bubbleEls.get(id)?.remove();
      bubbleEls.delete(id);
      if (!b) return;
      const p = placeOf(realm, id);
      const w = Math.max(18, b.text.length * 5.9 + 10);
      const x = p.x + (b.dx ?? 0);
      // Keep the bubble inside the (possibly zoomed) view: its body slides sideways, the tip stays at the spot.
      const [vx, vy, vw] = (art.getAttribute('viewBox') ?? '0 0 0 0').split(' ').map(Number) as [number, number, number];
      const y = Math.max(vy + 21, p.y + (b.dy ?? -22));
      const room = w / 2 - 6;
      const sx = Math.max(-room, Math.min(room, Math.max(vx + 2 - (x - w / 2), 0) + Math.min(vx + vw - 2 - (x + w / 2), 0)));
      const g = el(
        'g',
        { class: `rm-bubble${b.mood ? ` rm-bubble-${b.mood}` : ''}`, transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})`, 'data-bubble': id },
        el(
          'g',
          { class: 'rm-bubble-pop' },
          el('path', { d: `M${(sx - w / 2).toFixed(1)} -19 h${w.toFixed(1)} v14 H4 l-4 5 l-4 -5 H${(sx - w / 2).toFixed(1)}Z` }),
          el('text', { x: sx.toFixed(1), y: -8.6 }, b.text),
        ),
      );
      bubbleEls.set(id, g);
      bubbles.append(g);
    },
    clearBubbles() {
      bubbleEls.clear();
      bubbles.replaceChildren();
    },
    clearWalkers() {
      stopWalk();
      walkers.replaceChildren();
    },
    dispose() {
      stopWalk();
    },
  };
  return map;
}

/** One carried thing on its own (for legends and sacks below the map). */
export function carryIcon(look: CarryLook | 'wax', title?: string): SVGSVGElement {
  const inner =
    look === 'wax'
      ? '<rect class="rm-wax" x="-6" y="-4.5" width="12" height="9" rx="1.5"/><circle class="rm-key rm-key-print" cx="-2.5" cy="0" r="2"/><path class="rm-key-bit rm-key-print" d="M-0.5 0 h5"/>'
      : CARRY[look];
  const s = svg(`<svg class="rm-icon" viewBox="-9 -12 18 18" aria-hidden="true"><g>${inner}</g></svg>`);
  if (title) {
    s.removeAttribute('aria-hidden');
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', title);
  }
  return s;
}
