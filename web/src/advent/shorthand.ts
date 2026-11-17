/**
 * N6 "Die Kurzschrift des Mönchs" (docs/advent-interactive.md, "Ausgeschrieben, zweite Runde"): what is frequent
 * gets a short sign, and no sign may be the beginning of another.
 *
 * Pure rules and data, no DOM:
 * - two chronicles (the realm's for Schritt 1 and 2, the dragon's for Schritt 3), each with five words that come up
 *   often; Notker writes without gaps between words, as was usual then;
 * - a table gives each of the five words a sign of strokes („/“ and „-“) or none (the word is written out);
 * - what the five words cost on the parchment: every letter and every stroke counts one;
 * - how the abbot reads: where coded words stand next to each other the strokes run together. He reads stroke by stroke
 *   and stops wherever a sign is the beginning of another (or two words share a sign): there he cannot tell where one
 *   word ends. A table he reads everywhere is exactly a prefix-free one;
 * - what Notker suggests when the abbot reads everything but it could be shorter.
 *
 * The weaver's abbreviation in N12 („5 mal Gold“, run-length) is a different kind of shortening; the Auflösung names it.
 */

export type Stroke = '/' | '-';
export const STROKES: readonly Stroke[] = ['/', '-'];
/** A sign: strokes, '' = no sign (the word is written out). */
export type Code = string;
/** One sign per word of the chronicle, in the order of `Chronicle.words`. */
export type Table = readonly Code[];

/** The player's signs have at most four strokes (Notker's own last sign has five). */
export const MAX_STROKES = 4;

export interface Chronicle {
  id: 'realm' | 'dragon';
  /** The passage as it reads with gaps; on the parchment it is written without. */
  text: string;
  /** The five words that come up often, most frequent first. */
  words: readonly string[];
}

/** Schritt 1 and 2: „und“ 10-mal, „der“ 8-mal, „König“ 5-mal, „Burg“ 3-mal, „Ritter“ 2-mal. */
export const REALM: Chronicle = {
  id: 'realm',
  text:
    'Im Winter kam König Heinrich nach Lorsch, und der Abt ging ihm entgegen. Der König brachte Ritter und Knechte mit. ' +
    'Er sprach: Hier soll eine Burg stehen, und der Ritter Kuno soll sie hüten. Man brachte Steine und Holz, und im Herbst ' +
    'stand die Burg. Der König und der Abt feierten in der Burg. Es gab Brot und Wein und Braten, und der König tanzte. ' +
    'Dann zog der König heim und dankte dem Kloster.',
  words: ['und', 'der', 'König', 'Burg', 'Ritter'],
};

/** Schritt 3: „Drache“ 10-mal, „und“ 8-mal, „der“ 6-mal, „Feuer“ 3-mal, „König“ einmal. */
export const DRAGON: Chronicle = {
  id: 'dragon',
  text:
    'Im Sommer kam ein Drache aus dem Norden. Der Drache spie Feuer, und die Scheunen brannten. Die Bauern schrien: ' +
    'Drache! Ein Knecht lief zum König, und der Drache lachte. Drache und Feuer, Feuer und Drache, so ging es den ganzen ' +
    'Sommer. Dann kam ein Mönch, und der Drache hörte ihm zu. Der Mönch sang, und der Drache schlief ein. Seitdem schläft ' +
    'der Drache im Berg und schnarcht und schnarcht. Schlaf gut, Drache!',
  words: ['Drache', 'und', 'der', 'Feuer', 'König'],
};

/** Notker's own table: „/“, „//“, „///“, „////“, „/////“. */
export const NOTKER: Table = ['/', '//', '///', '////', '/////'];
/** The doc's example of a best table for the realm's chronicle (61). */
export const EXAMPLE: Table = ['/', '-/', '--/', '---/', '----'];
/** No signs at all: everything written out. */
export const blankTable = (ch: Chronicle): Code[] => ch.words.map(() => '');

// ------------------------------------------------------------------ the text

export type Token = { kind: 'word'; w: number; text: string } | { kind: 'other'; text: string };

/** The passage as tokens: the five words (any case) and everything else (other words, punctuation), without gaps. */
export function tokens(ch: Chronicle): Token[] {
  const out: Token[] = [];
  const lower = ch.words.map((w) => w.toLowerCase());
  for (const m of ch.text.matchAll(/[\p{L}]+|[^\p{L}\s]+/gu)) {
    const w = lower.indexOf(m[0].toLowerCase());
    out.push(w >= 0 ? { kind: 'word', w, text: m[0] } : { kind: 'other', text: m[0] });
  }
  return out;
}

/** How often each of the five words comes up. */
const COUNTS = new Map<Chronicle, number[]>();
export function counts(ch: Chronicle): number[] {
  let n = COUNTS.get(ch);
  if (!n) {
    n = ch.words.map(() => 0);
    for (const t of tokens(ch)) if (t.kind === 'word') n[t.w]!++;
    COUNTS.set(ch, n);
  }
  return n;
}

/** What one word costs each time: its sign's strokes, or its letters when written out. */
export const unit = (ch: Chronicle, table: Table, w: number) => (table[w] ? table[w].length : ch.words[w]!.length);

/** What the five words take on the parchment: every letter and every stroke counts one. */
export function cost(ch: Chronicle, table: Table): number {
  return counts(ch).reduce((sum, n, w) => sum + n * unit(ch, table, w), 0);
}

export const writtenOut = (ch: Chronicle) => cost(ch, blankTable(ch));

// ------------------------------------------------------------------ how the abbot reads

/** Every way to read a stretch of strokes as words (word indices), shortest readings first; at most `limit`. */
export function readings(strokes: string, table: Table, limit = 50): number[][] {
  const out: number[][] = [];
  const go = (at: number, so: number[]) => {
    if (out.length >= limit) return;
    if (at === strokes.length) {
      out.push(so);
      return;
    }
    table.forEach((c, w) => {
      if (c && strokes.startsWith(c, at)) go(at + c.length, [...so, w]);
    });
  };
  go(0, []);
  return out.sort((a, b) => a.length - b.length);
}

/** Where the abbot stops inside a stretch: he has read `short`, but `long`'s sign goes on the same way. */
export interface Doubt {
  short: number;
  long: number;
}

/** A stretch of strokes: coded words standing side by side with nothing between them. */
export interface Run {
  kind: 'run';
  words: number[];
  strokes: string;
  /** The readings when there is more than one, or the doubt when there is one reading but he still has to stop. */
  trouble?: { readings: number[][]; doubt?: Doubt };
}

export type Piece = { kind: 'letters'; text: string; w?: number } | Run;

/**
 * The passage as Notker writes it with a table: runs of strokes and letters. A run is in trouble when it can be read
 * more than one way, or when the abbot, reading stroke by stroke, comes to a sign that is also the beginning of
 * another one that fits the strokes after it (he has to stop and puzzle).
 */
export function layout(ch: Chronicle, table: Table): Piece[] {
  const out: Piece[] = [];
  let run: Run | undefined;
  const close = () => {
    if (run) {
      run.trouble = trouble(run, table);
      if (!run.trouble) delete run.trouble;
    }
    run = undefined;
  };
  for (const t of tokens(ch)) {
    if (t.kind === 'word' && table[t.w]) {
      if (!run) out.push((run = { kind: 'run', words: [], strokes: '' }));
      run.words.push(t.w);
      run.strokes += table[t.w];
    } else {
      close();
      out.push(t.kind === 'word' ? { kind: 'letters', text: t.text, w: t.w } : { kind: 'letters', text: t.text });
    }
  }
  close();
  return out;
}

function trouble(run: Run, table: Table): Run['trouble'] {
  const r = readings(run.strokes, table);
  if (r.length > 1) return { readings: r };
  let at = 0;
  for (const w of run.words) {
    const c = table[w]!;
    for (let o = 0; o < table.length; o++) {
      const d = table[o]!;
      if (o === w || !d) continue;
      if (c.startsWith(d)) return { readings: r, doubt: { short: o, long: w } };
      if (d.startsWith(c) && run.strokes.startsWith(d, at)) return { readings: r, doubt: { short: w, long: o } };
    }
    at += c.length;
  }
  return undefined;
}

export const troubles = (ch: Chronicle, table: Table): Run[] => layout(ch, table).filter((p): p is Run => p.kind === 'run' && !!p.trouble);

/** The pairs of words where one sign is the beginning of the other (or both are the same): [shorter, longer]. */
export function conflicts(table: Table): [number, number][] {
  const out: [number, number][] = [];
  table.forEach((a, i) =>
    table.forEach((b, j) => {
      if (i === j || !a || !b) return;
      if (b.startsWith(a) && (a.length < b.length || i < j)) out.push([i, j]);
    }),
  );
  return out;
}

/** No sign is the beginning of another: the abbot reads everything. */
export const prefixFree = (table: Table) => conflicts(table).length === 0;

/** The abbot reads the whole passage without stopping. */
export const readable = (ch: Chronicle, table: Table) => troubles(ch, table).length === 0;

// ------------------------------------------------------------------ the best table

/** All signs of 1 to `max` strokes, shortest first. */
export function allCodes(max = MAX_STROKES): Code[] {
  const out: Code[] = [];
  let level: Code[] = [''];
  for (let n = 1; n <= max; n++) {
    level = level.flatMap((c) => STROKES.map((s) => c + s));
    out.push(...level);
  }
  return out;
}

/** Every table the abbot can read (signs of at most `max` strokes, words may stay written out), as a callback. */
export function forEachReadable(words: number, visit: (t: Code[]) => void, opts: { max?: number; allSigned?: boolean } = {}) {
  const codes = [...(opts.allSigned ? [] : ['']), ...allCodes(opts.max ?? MAX_STROKES)];
  const t: Code[] = [];
  const go = (w: number) => {
    if (w === words) return visit(t);
    for (const c of codes) {
      if (c && t.slice(0, w).some((d) => d && (d.startsWith(c) || c.startsWith(d)))) continue;
      t[w] = c;
      go(w + 1);
    }
    t.length = w;
  };
  go(0);
}

/** The shortest the five words can get with a table the abbot reads. */
const BEST_COST = new Map<string, number>();
/**
 * The shortest the five words can get with a table the abbot reads. `allSigned`: every word gets a sign (61 and 60,
 * the doc's numbers). Without it a short word may stay written out: „der“ in letters is three, as long as a sign of
 * three strokes, and it leaves the short branches to others, so 59 and 55 are possible.
 */
export function best(ch: Chronicle, allSigned = false): number {
  const key = `${ch.id}:${allSigned}`;
  let min = BEST_COST.get(key);
  if (min === undefined) {
    let m = Infinity;
    const n = counts(ch);
    const letters = ch.words.map((w) => w.length);
    forEachReadable(
      ch.words.length,
      (t) => {
        let c = 0;
        for (let w = 0; w < t.length; w++) c += n[w]! * (t[w] ? t[w]!.length : letters[w]!);
        if (c < m) m = c;
      },
      { allSigned },
    );
    BEST_COST.set(key, (min = m));
  }
  return min;
}

/** Notker is content when the abbot reads everything and it is as short as the best table with a sign for every word. */
export const goal = (ch: Chronicle) => best(ch, true);
export const content = (ch: Chronicle, table: Table) => readable(ch, table) && cost(ch, table) <= goal(ch);

/** A best table the scholar hangs on the tree (Huffman's, from the rarest words up). */
export const BEST: Record<Chronicle['id'], Table> = {
  realm: EXAMPLE,
  dragon: ['/', '-/', '--/', '---/', '----'],
};

/**
 * Huffman's way, as the "Was steckt dahinter?" card shows it in Python: take the two rarest groups, put „/“ in front
 * of every sign in the one and „-“ in the other, join them, until one group is left. Gives every word a sign.
 */
export function huffman(ch: Chronicle): Code[] {
  const n = counts(ch);
  const signs: Code[] = ch.words.map(() => '');
  let heap: { n: number; ws: number[] }[] = n.map((k, w) => ({ n: k, ws: [w] }));
  while (heap.length > 1) {
    heap = heap.sort((a, b) => a.n - b.n);
    const [left, right] = heap.splice(0, 2) as [(typeof heap)[0], (typeof heap)[0]];
    for (const w of left.ws) signs[w] = '/' + signs[w];
    for (const w of right.ws) signs[w] = '-' + signs[w];
    heap.push({ n: left.n + right.n, ws: [...left.ws, ...right.ws] });
  }
  return signs;
}

// ------------------------------------------------------------------ Notker's advice

export type Advice =
  | { kind: 'written'; w: number }
  | { kind: 'shorter'; w: number; to: Code }
  | { kind: 'swap'; often: number; rare: number }
  | { kind: 'more' };

/**
 * When the abbot reads everything but the parchment could be shorter: what Notker sees first. A word still written
 * out; a sign that could lose its last stroke (the other branch is free); a frequent word with a longer sign than a
 * rarer one; else just „noch kürzer“. Undefined when Notker is content (or the table is not readable).
 */
export function advice(ch: Chronicle, table: Table): Advice | undefined {
  if (!prefixFree(table) || cost(ch, table) <= goal(ch)) return undefined;
  const n = counts(ch);
  const order = ch.words.map((_, w) => w).sort((a, b) => n[b]! - n[a]!);
  for (const w of order) if (!table[w]) return { kind: 'written', w };
  for (const w of order) {
    const to = table[w]!.slice(0, -1);
    if (to && table.every((d, o) => o === w || !d || !(d.startsWith(to) || to.startsWith(d)))) return { kind: 'shorter', w, to };
  }
  for (const a of order)
    for (const b of order) if (n[a]! > n[b]! && table[a]!.length > table[b]!.length) return { kind: 'swap', often: a, rare: b };
  return { kind: 'more' };
}

/** „/-/“ → the strokes as written in a text. */
export const signText = (c: Code) => `„${c}“`;
