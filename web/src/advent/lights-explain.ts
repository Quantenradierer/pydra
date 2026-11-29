/**
 * "Was steckt dahinter?" for the Lichterkette: after a search, a folded card below the game says what a search tree
 * is, how far the last search went, shows the search as a small Python function, compares it with the search one by one
 * (lineare Suche against binäre Suche, with its Python loop) and gives everyday examples.
 * It never interrupts play: it stays folded until tapped.
 */
import { h, svg } from '../dom.ts';
import { TOP } from './lights.ts';

/** A small search tree: 8 on top, 3 left (smaller), 12 right (bigger). */
const SEARCH_TREE = `<svg class="lt-x-tree" viewBox="0 0 150 64" role="img" aria-label="Ein kleiner Suchbaum: 8 oben, links die kleinere 3, rechts die größere 12.">
  <path class="lt-x-twig" d="M75 16 L40 44 M75 16 L110 44"/>
  <g class="lt-x-node"><rect x="62" y="4" width="26" height="22" rx="5"/><text x="75" y="20">8</text></g>
  <g class="lt-x-node lt-x-left"><rect x="27" y="36" width="26" height="22" rx="5"/><text x="40" y="52">3</text></g>
  <g class="lt-x-node lt-x-right"><rect x="97" y="36" width="26" height="22" rx="5"/><text x="110" y="52">12</text></g>
  <text class="lt-x-small" x="8" y="30">kleiner</text><text class="lt-x-small" x="118" y="30">größer</text>
</svg>`;

const p = (...kids: (string | Node)[]) => h('p', {}, ...kids);
const b = (text: string) => h('strong', {}, text);

/** The search as Python: a loop down the tree, one branch at every candle; the comparison's line is lit. */
function searchCode(): HTMLElement {
  const line = (text: string, note = '', hot = false) =>
    h('span', { class: `lt-py-line${hot ? ' lt-py-hot' : ''}` }, text, note ? h('span', { class: 'lt-py-note' }, `  ${note}`) : null);
  return h(
    'pre',
    { class: 'lt-py', 'data-testid': 'lights-code' },
    line('def suche(kerze, zahl):'),
    line('    while kerze is not None:'),
    line('        if zahl == kerze.zahl:'),
    line('            return kerze', '# gefunden'),
    line('        if zahl < kerze.zahl:', '', true),
    line('            kerze = kerze.links'),
    line('        else:'),
    line('            kerze = kerze.rechts'),
    line('    return None', '# nicht am Baum'),
  );
}

/** The search one by one as Python: a plain loop over all doors. */
function rowCode(): HTMLElement {
  const line = (text: string, note = '') => h('span', { class: 'lt-py-line' }, text, note ? h('span', { class: 'lt-py-note' }, `  ${note}`) : null);
  return h(
    'pre',
    { class: 'lt-py', 'data-testid': 'lights-code-row' },
    line('def der_reihe_nach(tuerchen, zahl):'),
    line('    for t in tuerchen:', '# 1, 2, 3, …, 24'),
    line('        if t == zahl:'),
    line('            return t', '# gefunden'),
    line('    return None', '# erst nach allen 24'),
  );
}

/** The card after a search: what a search tree is, the last search's count, the search as Python, examples. */
export function explainSearch(last: { value: number; looked: number; row: number; found: boolean }): Node[] {
  return [
    p(
      'Die Türchen hängen als ',
      b('Suchbaum'),
      `: links von jeder Kerze nur kleinere Zahlen, rechts nur größere, ganz oben die Mitte, ${TOP}. Darum muss die Suche an jeder Kerze nur in einen Ast, der andere fällt ganz weg.`,
    ),
    svg(SEARCH_TREE),
    h(
      'p',
      { 'data-testid': 'lights-explain-last' },
      `Deine Suche nach ${last.value}: ${last.looked} von 24 Kerzen, dann war klar: ${last.found ? 'gefunden' : 'nicht am Baum'}. Mehr als 6 sind es hier nie, so viele Reihen hat die Tanne.`,
    ),
    searchCode(),
    h(
      'p',
      { 'data-testid': 'lights-explain-row' },
      'Der Reihe nach heißt ',
      b('lineare Suche'),
      `: jede Kerze einzeln fragen, ${last.found ? `bei ${last.value} waren das ${last.row}` : 'und fehlt die Zahl, alle 24'}. Die Suche am Baum heißt `,
      b('binäre Suche'),
      ': jede Frage halbiert ungefähr, was übrig ist. Bei doppelt so vielen Kerzen braucht der Reihe nach doppelt so lange, der Baum nur eine Frage mehr. Dafür müssen die Zahlen sortiert hängen; der Reihe nach geht es auch ohne Ordnung.',
    ),
    rowCode(),
    p(b('Im Alltag:'), ' Zahlenraten bis 100: „Kleiner als 50?“ Wer immer in der Mitte fragt, braucht höchstens 7 Fragen. So blätterst du auch im Wörterbuch: zu weit? Dann davor weitersuchen.'),
    p(b('Im Rechner:'), ' Datenbanken suchen so. Ist der Baum schön gleichmäßig, reichen unter einer Million Namen etwa 20 Schritte.'),
  ];
}
