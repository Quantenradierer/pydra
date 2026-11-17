/**
 * "Was steckt dahinter?" for the Lichterkette: after a wish comes true, a folded card below the game names the rule
 * (pre-, in-, post-order: depth first; the Küster's rows: breadth first), shows it as a small Python function with the
 * candle's line lit, gives one everyday example from a computer, and says why one rule is enough for all 24 candles.
 * It never interrupts play: it stays folded until tapped.
 */
import { h, svg } from '../dom.ts';
import { order, ruleKind, type Part, type Rule } from './lights.ts';
import { TREE_SIZE, doorBox } from './tree-view.ts';

const LINE: Record<Part, string> = { self: 'zuenden(kerze)', left: 'kette(kerze.links)', right: 'kette(kerze.rechts)' };
const WHERE: Record<'pre' | 'in' | 'post', string> = { pre: '# zuerst', in: '# dazwischen', post: '# zuletzt' };

const RECURSION = 'Ein Ast ist selbst wieder ein Baum – darum ruft sich die Regel für jeden Ast selbst auf, und eine Regel reicht für alle 24 Kerzen.';

/** The rule as Python: a function that calls itself for both branches; the candle's line is lit. */
function depthCode(parts: readonly Part[]): HTMLElement {
  const kind = ruleKind(parts) as 'pre' | 'in' | 'post';
  return h(
    'pre',
    { class: 'lt-py', 'data-testid': 'lights-code' },
    h('span', { class: 'lt-py-line' }, 'def kette(kerze):'),
    h('span', { class: 'lt-py-line' }, '    if kerze is None:'),
    h('span', { class: 'lt-py-line' }, '        return'),
    ...parts.map((p) =>
      h(
        'span',
        { class: `lt-py-line lt-py-${p}${p === 'self' ? ' lt-py-hot' : ''}` },
        `    ${LINE[p]}`,
        p === 'self' ? h('span', { class: 'lt-py-note' }, `  ${WHERE[kind]}`) : null,
      ),
    ),
  );
}

function rowsCode(): HTMLElement {
  return h(
    'pre',
    { class: 'lt-py', 'data-testid': 'lights-code' },
    h('span', { class: 'lt-py-line' }, 'warteschlange = [kerze_24]'),
    h('span', { class: 'lt-py-line' }, 'while warteschlange:'),
    h('span', { class: 'lt-py-line' }, '    kerze = warteschlange.pop(0)'),
    h('span', { class: 'lt-py-line lt-py-hot' }, '    zuenden(kerze)'),
    h('span', { class: 'lt-py-line' }, '    warteschlange += kerze.aeste', h('span', { class: 'lt-py-note' }, '  # hinten an')),
  );
}

/** A small search tree: 8 on top, 3 left, 12 right, read left, candle, right: sorted. */
const SEARCH_TREE = `<svg class="lt-x-tree" viewBox="0 0 150 64" role="img" aria-label="Ein kleiner Suchbaum: 8 oben, 3 links, 12 rechts. Inorder liest 3, 8, 12.">
  <path class="lt-x-twig" d="M75 16 L40 44 M75 16 L110 44"/>
  <g class="lt-x-node"><rect x="62" y="4" width="26" height="22" rx="5"/><text x="75" y="20">8</text></g>
  <g class="lt-x-node lt-x-left"><rect x="27" y="36" width="26" height="22" rx="5"/><text x="40" y="52">3</text></g>
  <g class="lt-x-node lt-x-right"><rect x="97" y="36" width="26" height="22" rx="5"/><text x="110" y="52">12</text></g>
  <text class="lt-x-small" x="8" y="30">kleiner</text><text class="lt-x-small" x="118" y="30">größer</text>
</svg>`;

/** A small fir with the wick of a rule and each candle's place in it: where the wick goes first shows at a glance. */
function miniTree(rule: Rule, caption: string, cls: string): HTMLElement {
  const days = order(rule);
  const { w, h: ht } = TREE_SIZE;
  const pts = days.map((d) => doorBox(d));
  const path = pts.map((b, i) => `${i ? 'L' : 'M'}${b.x} ${b.y}`).join(' ');
  const dots = days
    .map((d, i) => {
      const b = doorBox(d);
      return `<g class="lt-m-node${i < 6 ? ' lt-m-early' : ''}"><circle cx="${b.x}" cy="${b.y}" r="8"/><text x="${b.x}" y="${b.y + 3.5}">${i + 1}</text></g>`;
    })
    .join('');
  return h(
    'figure',
    { class: `lt-mini ${cls}` },
    svg(`<svg viewBox="8 ${doorBox(24).y - 12} ${w - 16} ${ht - 30}" role="img" aria-label="${caption}: die Schnur geht ${days.slice(0, 6).join(', ')} …">
      <path class="lt-m-wick" d="${path}"/>${dots}</svg>`),
    h('figcaption', {}, caption),
  );
}

const p = (...kids: (string | Node)[]) => h('p', {}, ...kids);
const b = (text: string) => h('strong', {}, text);

/** The card's content for a rule the player just made come true (or the Küster's rows against the player's own). */
export function explain(rule: Rule, own?: Rule): Node[] {
  const kind = ruleKind(rule);
  if (rule === 'rows') {
    return [
      p(b('Breitensuche'), ' gegen ', b('Tiefensuche'), '. Die Schnur des Küsters geht Reihe für Reihe: erst alle Kerzen einen Schritt unter dem Stern, dann zwei Schritte … Deine geht erst ganz hinab und dann zurück.'),
      h('div', { class: 'lt-minis' }, miniTree('rows', 'Küster: Breitensuche', 'lt-mini-rows'), ...(own ? [miniTree(own, 'Du: Tiefensuche', 'lt-mini-own')] : [])),
      rowsCode(),
      p('Wer zuerst entdeckt wird, kommt zuerst dran: das ist die Warteschlange.'),
      p(b('Im Rechner:'), ' Breitensuche findet zuerst alles, was nur einen Schritt entfernt ist. So findet ein Navi den kürzesten Weg, und ein Netzwerk deine Freunde von Freunden.'),
      p('Tiefensuche dagegen passt zu einer Regel, die sich selbst aufruft, wie ', h('code', {}, 'kette(kerze.links)'), ': ein Ast ist selbst wieder ein Baum.'),
    ];
  }
  const parts = rule;
  if (kind === 'rows') return [];
  const mirrored = parts.indexOf('right') < parts.indexOf('left');
  const name = { pre: 'Preorder', in: 'Inorder', post: 'Postorder' }[kind];
  const what = { pre: 'erst die Kerze, dann die Äste', in: 'linker Ast, Kerze, rechter Ast', post: 'erst die Äste, dann die Kerze' }[kind];
  const out: Node[] = [
    p(b(name), ` – ${what}. Eine Art der `, b('Tiefensuche'), ': die Schnur geht erst ganz hinab, dann zurück.'),
    depthCode(parts),
  ];
  if (kind === 'post')
    out.push(p(b('Im Rechner:'), ' So löscht dein Rechner einen Ordner: erst alles darin, dann den Ordner selbst. Genauso rechnet er aus, wie groß ein Ordner ist: erst die Teile, dann die Summe.'));
  else if (kind === 'pre')
    out.push(p(b('Im Rechner:'), ' So kopiert dein Rechner einen Ordner: erst den Ordner anlegen, dann hineinkopieren, was darin liegt. Auch ein Inhaltsverzeichnis: erst das Kapitel, dann seine Abschnitte.'));
  else
    out.push(
      p('Die Kinder haben einen ', b('Suchbaum'), ' gebaut: links von jeder Kerze hängt, was im Gruß früher kommt, rechts, was später kommt.'),
      svg(SEARCH_TREE),
      p(b('Im Rechner:'), ' Ein Suchbaum mit Zahlen oder Namen (links kleiner, rechts größer) gibt mit Inorder alles sortiert aus: 3, 8, 12. Und er findet einen Namen schnell, weil er an jeder Kerze nur einen Ast weitersuchen muss.'),
    );
  if (mirrored) out.push(p(`Erst rechts, dann links: nur spiegelverkehrt, es bleibt ${name}.`));
  out.push(p(RECURSION));
  return out;
}
