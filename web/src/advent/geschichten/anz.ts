/** Story "Die Kleinanzeigen" (Verstecken, Buchcode, Fingerabdruck, geteiltes Geheimnis, Gegenfrage), ported from prototypes/mitm/geschichten.html (Geschichte 7). */
import { G, ICON, blink, bubble, deliver, env, envAt, envTo, esc, fail, msg, norm, pick, rec, say, scrollEnd, setHint, setSlot, shake, shakeK, sleep, sys, toast, waitK, type Bubble, type Story } from './engine.ts';

// ================= Geschichte 7: Die Kleinanzeigen =================
const slots = (a: [string, string][]) => `<div class="slots">${a.map(([k, l]) => { const v = (G.V as Record<string, string>)[k]; return `<div class="slot${v !== '?' ? ' ok' : ''}" data-s="${k}"><small>${l}</small><b>${v}</b></div>`; }).join('')}</div>`;
async function mine(html: string, o: { to?: string; who?: string; read?: number } = {}): Promise<Bubble> {
  const to = o.to || 'R'; const b = bubble('D', html, { who: o.who, to, cls: 'me' });
  env.innerHTML = ICON.env; env.className = 'show D'; envAt('D'); await envTo(to, 420); blink(to); env.className = ''; await sleep(o.read ?? 500); return b;
}
const AD = (head: string, body: string, sig: string) => `<div class="ad"><div class="ah">${head}</div><div class="ab">${body}</div><div class="sig">${sig}</div></div>`;
// an ad you keep: it is never printed
function drop(b: Bubble): void { b.el.classList.remove('cur'); env.className = ''; }
// Stufe 1: Leseregeln
const WRE = /[A-Za-zÄÖÜäöüß]+/g;
const RULES = [{ k: 'r:first', h: 'erste Buchstaben' }, { k: 'r:last', h: 'letzte Buchstaben' }, { k: 'r:two', h: 'jedes zweite Wort' }];
function ruleHTML(t: string, r: string): string {
  let i = 0; return esc(t).replace(WRE, (w) => {
    const j = i++;
    if (r === 'r:first') return `<b class="hl">${w[0]}</b>${w.slice(1)}`; if (r === 'r:last') return `${w.slice(0, -1)}<b class="hl">${w.slice(-1)}</b>`; return j % 2 ? `<b class="hl">${w}</b>` : w;
  });
}
function ruleOut(t: string, r: string): string { const ws = t.match(WRE)!; return (r === 'r:first' ? ws.map((w) => w[0]).join('') : r === 'r:last' ? ws.map((w) => w.slice(-1)).join('') : ws.filter((_, j) => j % 2).join(' ')).toUpperCase(); }
async function decode(b: Bubble, head: string, t: string, sig: string, ok: string, no: (k: string, o: string) => string): Promise<string> {
  for (;;) {
    const k = await pick('Wie liest man das? Probier eine Regel aus.', RULES.map((r) => ({ ...r, c: 'soft' })));
    b.set(AD(head, ruleHTML(t, k), sig)); const out = ruleOut(t, k);
    if (k === ok) { say(''); b.tag(`Ergibt: <b>${out}</b>`, 'ok'); b.flash(); setHint(''); return out; }
    b.tag(`Ergibt: ${out}`, 'bad'); shakeK(k); setHint(no(k, out));
  }
}
// Stufe 2: Buchcode
const BOOKS: Record<string, { n: string; L: string[] }> = {
  renn: { n: 'Rennkalender Hoppegarten 1926', L: ['Hoppegarten, Großer Preis, Sonntag den 13. Juni.', 'Im dritten Rennen laufen acht Pferde', 'über zweitausend Meter auf Rasen.', 'Favorit ist Sturmvogel aus Stall Lindenhof,', 'geritten von Lotte Kranz. Wechsel', 'der Reiter nur bis zur Waage erlaubt.'] },
  adr: { n: 'Berliner Adressbuch 1926', L: ['Krämer, Paul, Bäcker, Weddingstr. 4', 'Kranz, Lotte, Reiterin, Hoppegarten 12', 'Kranz, Otto, Kutscher, Lindenstr. 30', 'Krause, Anna, Witwe, Ackerstr. 7', 'Kraus, Emil, Schneider, Moabit, Turmstr. 9', 'Krebs, Max, Uhrmacher, Neukölln'] },
  kurs: { n: 'Kursbuch der Reichsbahn 1926', L: ['Berlin Schlesischer Bahnhof ab 6.10 Uhr', 'Erkner an 6.48, weiter nach Fürstenwalde', 'Fürstenwalde an 7.20 Uhr, Anschluss', 'nach Frankfurt (Oder) an 8.05 Uhr.', 'Sonntags kein Halt in Rahnsdorf und Wilhelmshagen', 'Speisewagen nur werktags.'] },
};
const BCODE: [number, number][] = [[1, 4], [2, 2], [2, 3], [5, 5]], LCODE: [number, number][] = [[6, 5], [6, 6]];
const cw = (c: [number, number][]) => c.map(([l, w]) => `14·${l}·${w}`).join('&nbsp; ');
const wordAt = (bk: string, l: number, w: number) => BOOKS[bk]!.L[l - 1]!.split(' ')[w - 1];
const pageHTML = (bk: string, hl: [number, number][], tap: number) => `<div class="pg"><div class="pgh">${BOOKS[bk]!.n} · Seite 14</div>${BOOKS[bk]!.L.map((ln, i) => `<div><small>${i + 1}</small><span>${ln.split(' ').map((w, j) => `<span class="pw${hl.some(([a, b]) => a === i + 1 && b === j + 1) ? ' hl' : ''}"${tap ? ` data-k="pw:${i + 1}:${j + 1}"` : ''}>${esc(w)}</span>`).join(' ')}</span></div>`).join('')}</div>`;
// Stufe 3: Fingerabdruck
const fpS = (s: string) => [...norm(s)].reduce((a, c) => a + c.charCodeAt(0) - 64, 0);
const HORSES = ['Sturmvogel', 'Lindenblüte', 'Nordwind', 'Goldregen', 'Pfeffer', 'Morgenrot', 'Tausendschön', 'Kometa'];
const PLACES = ['Tribüne', 'Waage', 'Stallgasse', 'Totalisator', 'Sattelplatz'];
async function search(list: string[], target: number, label: string): Promise<string> {
  const got: Record<number, number> = {};
  for (;;) {
    const k = await pick(label, list.map((n, i) => ({ k: 'h:' + i, h: `${n}<small>${got[i] !== undefined ? 'Abdruck ' + String(got[i]).padStart(2, '0') : 'ausrechnen'}</small>`, c: got[i] !== undefined ? 'soft dis' : 'soft' })));
    const i = +k.slice(2), s = fpS(list[i]!), v = s % 100; got[i] = v;
    if (v === target) { say(''); setHint(`<span>${list[i]}: Summe ${s}, Abdruck <b>${v}</b>. Treffer!</span>`); toast(list[i] + '!'); return list[i]!; }
    setHint(`${list[i]}: Summe ${s}, Abdruck ${String(v).padStart(2, '0')}. Nicht ${target}.`);
  }
}

type AnzV = Record<'was' | 'ort' | 'wann' | 'wo' | 'pferd' | 'treff' | 't1' | 't2' | 'code' | 'g' | 'wohin', string>;

export const anz: Story<AnzV> = {
  title: 'Die Kleinanzeigen', short: 'Anzeigen',
  blurb: 'Ein Baron und eine Reiterin wollen ein Pferderennen verschieben. Sie reden über Kleinanzeigen, und du setzt die Zeitung.',
  intro: `<p>Berlin, 1926. Beim Großen Preis von Hoppegarten soll der Favorit Sturmvogel heimlich gegen einen langsamen Doppelgänger getauscht werden. Dahinter stecken ein Baron und die Reiterin Lotte Kranz.</p><p>Die beiden reden nur über Kleinanzeigen im Abendblatt. Du bist dort Setzer: Jede Anzeige geht durch deinen Setzkasten, bevor sie gedruckt wird. Du kannst sie lesen, zurückhalten und selbst welche schreiben.</p><p class="m">Kommissarin Brandt braucht deine Hilfe.</p>`,
  nodes: { L: { n: 'Baron', i: 'B' }, R: { n: 'Lotte', i: 'L' }, D: 'Setzerei' },
  init: () => ({ was: '?', ort: '?', wann: '?', wo: '?', pferd: '?', treff: '?', t1: '?', t2: '?', code: '?', g: '?', wohin: '?' }),
  strip: () => slots(([[['was', 'Was?'], ['ort', 'Wo?']], [['wann', 'Wann tauschen?'], ['wo', 'Wo tauschen?']], [['pferd', 'Pferd des Barons'], ['treff', 'Treffpunkt']], [['t1', 'Teil 1'], ['t2', 'Teil 2'], ['code', 'Schließfach']], [['g', 'Gegenstück zu 418'], ['wohin', 'Pferd geht zu']]] as [string, string][][])[G.si]!),
  stages: [
    {
      t: 'Versteckt', goal: '<b>Kommissarin:</b> Wo verstecken sie den Doppelgänger?',
      lesson: 'Verstecken ist nicht Verschlüsseln. Solange keiner sucht, sieht die Anzeige harmlos aus. Wer aber stutzig wird, probiert ein paar Leseregeln aus und liest alles. (Verstecktes Schreiben heißt Steganografie.)',
      talk: [['R', 'Die Polizei war auf dem Gutshof in Tegel!'], ['L', 'Jemand hat unsere Anzeigen durchschaut.'], ['R', 'Dann ein Buchcode: nur Zahlen. Seite, Zeile, Wort, aus einem Buch, das wir beide haben.'], ['L', 'Welches Buch, sagen wir nie. Nur einen Hinweis.']],
      async run() {
        sys('In der Zeitung liest jeder mit. Darum verstecken der Baron und Lotte ihre Nachrichten in harmlosen Kleinanzeigen.', { ev: 1 });
        const T1 = 'Gebrauchte Uhr, Tafelsilber, Spiegel, Harfe, Ofen, Federbett.';
        const b = await msg('L', AD('Verkaufe', esc(T1), 'Chiffre B 17'), { hold: 1, fast: 1, who: 'Baron → Lotte · Anzeige' });
        setHint('Eine Harfe und ein Federbett in einer Anzeige? Da steckt etwas drin.');
        await decode(b, 'Verkaufe', T1, 'Chiffre B 17', 'r:first', (k, o) => k === 'r:two' ? `»${o}«: Das sind nur Sachen. Keine Nachricht.` : `»${o}«: kein Wort. Probier eine andere Regel.`);
        setSlot('was', 'ein Gutshof'); await sleep(900); await deliver(b, 300);
        const T2 = 'Bett, Lampe, Ring, Vase, Kessel.';
        const c = await msg('R', AD('Suche', esc(T2), 'Chiffre L 8'), { hold: 1, who: 'Lotte → Baron · Anzeige' });
        setHint('Lottes Antwort. Wo ist der Gutshof?');
        await decode(c, 'Suche', T2, 'Chiffre L 8', 'r:last', (k, o) => k === 'r:first' ? `»${o}«: Diesmal nicht. Lotte versteckt anders.` : k === 'r:two' ? `»${o}«: Das sind nur Sachen. Kein Ort.` : `»${o}«: kein Wort.`);
        setSlot('ort', 'Tegel'); await sleep(900); await deliver(c, 300);
        return 'Ein Gutshof in Tegel. Kommissarin Brandt fährt hin. Im Stall steht ein Pferd, das aussieht wie Sturmvogel. Bevor sie es mitnehmen kann, ist es weg.';
      },
    },
    {
      t: 'Das Buch', goal: '<b>Kommissarin:</b> Wann und wo tauschen sie die Pferde?',
      lesson: 'Beim Buchcode ist das Buch der Schlüssel. Ein Buch, das jeder kaufen kann und das zum Hinweis passt, ist schnell gefunden. Dann liest jeder mit. Ein Schlüssel darf nicht zu erraten sein, auch wenn man ihn nie ausspricht.',
      talk: [['L', 'An der Waage standen Polizisten! Wir mussten den Tausch abblasen.'], ['R', 'Der Rennkalender. Den hat ja jeder in der Tasche.'], ['L', 'Dann keine Namen mehr. Nur noch einen Fingerabdruck. Zurückrechnen kann den keiner.']],
      async run() {
        rec('R', AD('Für B.', 'Ab jetzt nur Zahlen: Seite, Zeile, Wort. Aus dem Buch, in dem ich selbst stehe.', 'L.'), { who: 'Lotte → Baron · Anzeige von gestern' });
        const b = await msg('L', AD('Für L.', cw(BCODE), 'B.'), { hold: 1, fast: 1, who: 'Baron → Lotte · Anzeige' });
        setHint('Seite 14, Zeile, Wort. Aus welchem Buch? Lies Lottes Anzeige von gestern.');
        let pg: HTMLDivElement | null = null;
        for (;;) {
          const k = await pick('In deinem Regal in der Setzerei …', Object.entries(BOOKS).map(([id, bk]) => ({ k: 'b:' + id, h: bk.n, c: 'soft' })), { col: 1 });
          const bk = k.slice(2); if (pg) pg.remove();
          pg = sys(pageHTML(bk, BCODE, 0)); const out = BCODE.map(([l, w]) => wordAt(bk, l, w)).join(' ');
          if (bk === 'renn') { say(''); b.tag(`Ergibt: <b>${esc(out)}</b>`, 'ok'); b.flash(); toast('Lesbar!'); break; }
          b.tag(`Ergibt: ${esc(out)}`, 'bad'); shakeK(k);
          setHint(bk === 'kurs' ? 'Klingt nach Fahrplan, nicht nach einer Nachricht. Und steht Lotte im Kursbuch?' : 'Lotte steht im Adressbuch, ja. Aber das ergibt keinen Satz. Wo steht sie noch?');
        }
        setHint('Sonntag, drittes Rennen: Da wechseln sie. Fehlt noch: wo?'); setSlot('wann', 'Sonntag, 3. Rennen');
        await sleep(1200); await deliver(b, 300);
        const c = await msg('R', AD('Für B.', cw(LCODE), 'L.'), { hold: 1, who: 'Lotte → Baron · Anzeige' });
        const page = pg;
        page.querySelector('.tx')!.innerHTML = pageHTML('renn', [], 1); scrollEnd();
        const hit: [number, number][] = [];
        for (const [l, w] of LCODE) {
          setHint(`Lottes Antwort. Zeile ${l}, Wort ${w}: Tippe es auf der Seite an.`); say('Tippe das Wort auf der Buchseite an.');
          for (;;) {
            const k = await waitK((k) => k.startsWith('pw:')); const [, a, z] = k.split(':').map(Number);
            if (a === l && z === w) break; shake(page.querySelector(`[data-k="${k}"]`)); setHint(a !== l ? `Das ist Zeile ${a}. Gesucht: Zeile ${l}, Wort ${w}.` : `Zeile ${l} stimmt. Zähl die Wörter von links: Wort ${w}.`);
          }
          hit.push([l, w]); page.querySelector('.tx')!.innerHTML = pageHTML('renn', hit, 1);
        }
        say(''); page.querySelector('.tx')!.innerHTML = pageHTML('renn', hit, 0);
        c.tag('Ergibt: <b>zur Waage</b>', 'ok'); c.flash(); setSlot('wo', 'an der Waage'); setHint('');
        await sleep(900); await deliver(c, 300);
        return 'Am Sonntag im dritten Rennen, an der Waage: Dort wollen sie den echten Sturmvogel gegen den Doppelgänger tauschen. Die Kommissarin stellt Leute an die Waage. Aber Lotte sieht die Uniformen.';
      },
    },
    {
      t: 'Der Fingerabdruck', goal: '<b>Kommissarin:</b> Auf welches Pferd setzt der Baron? Und wo treffen sie sich?',
      lesson: 'Einen Fingerabdruck kann man nicht zurückrechnen. Muss man auch nicht: Wenn es nur acht Pferde gibt, rechnet man alle acht vorwärts und vergleicht. Ein Abdruck versteckt nur, was man nicht erraten kann. (In echt heißt so ein Abdruck Hashwert. Dagegen mischt man eine lange Zufallszahl hinein, das »Salz«.)',
      talk: [['L', 'Am Totalisator stand die Polizei. Ich bin gerade so weg.'], ['R', 'Acht Pferde, acht Rechnungen. Das hätten wir uns denken können.'], ['L', 'Den Gewinn lege ich ins Schließfach am Bahnhof. Den Code teile ich: zwei Hälften, an zwei Tagen, an zwei Stellen. Eine allein ist nichts wert.']],
      async run() {
        sys('Neu: Namen schreiben sie nicht mehr, nur den <b>Fingerabdruck</b>. Jeder Buchstabe zählt so viel wie sein Platz im Alphabet (A=1, B=2 …). Alles zusammen, davon die letzten zwei Ziffern. Zurückrechnen kann man das nicht.', { ev: 1 });
        const a = await msg('R', AD('Für B.', 'Das Pferd, das am Sonntag gewinnen soll, hat den Abdruck <b>25</b>. Den Namen schreibe ich nicht. Du kennst ja die acht im dritten Rennen.', 'L.'), { hold: 1, fast: 1, who: 'Lotte → Baron · Anzeige' });
        setHint('Zurückrechnen geht nicht. Aber es laufen nur acht Pferde. Rechne sie vorwärts aus.');
        const h = await search(HORSES, 25, 'Welches Pferd hat den Abdruck 25?');
        setSlot('pferd', h); a.tag(`Abdruck 25 = <b>${h}</b>`, 'ok'); await sleep(900); await deliver(a, 300);
        const b = await msg('L', AD('Für L.', 'Verstanden. Nach dem Rennen treffen wir uns an einem Ort auf der Bahn mit dem Abdruck <b>50</b>.', 'B.'), { hold: 1, who: 'Baron → Lotte · Anzeige' });
        setHint('Wie viele Orte gibt es auf der Rennbahn? Nicht viele.');
        const p = await search(PLACES, 50, 'Welcher Ort hat den Abdruck 50?');
        setSlot('treff', p); b.tag(`Abdruck 50 = <b>${p}</b>`, 'ok'); await sleep(900); await deliver(b, 300);
        return 'Der Baron setzt auf Morgenrot und trifft Lotte nach dem Rennen am Totalisator, dem Wettschalter. Die Kommissarin weiß jetzt, wer hinter dem Betrug steckt. Aber der Baron entwischt mit dem Gewinn.';
      },
    },
    {
      t: 'Zwei Hälften', goal: '<b>Kommissarin:</b> Wie lautet der Code für das Schließfach mit dem Wettgewinn?',
      lesson: 'Ein geteiltes Geheimnis ist eine gute Idee: Jede Hälfte allein verrät nichts. Aber nur, wenn die Hälften verschiedene Wege nehmen. Anzeige und Rätsel liefen durch dieselbe Setzerei. (In echt heißt das Geheimnisteilung, englisch Secret Sharing.)',
      talk: [['L', 'Das Schließfach war leer! Und vor dem Bahnhof stand die Polizei.'], ['R', 'Beide Hälften standen in derselben Zeitung.'], ['L', 'Ab jetzt beweist jede Anzeige, wer sie schreibt. Wer schreibt, nennt das Gegenstück zu einer Zahl, nach unserer Regel. Und jeder darf den anderen prüfen.']],
      async run() {
        sys('Neu: Den Code für das Schließfach teilt der Baron in zwei Hälften. Jede Hälfte allein sieht aus wie Zufall. Erst zusammengezählt ergeben sie den Code.', { ev: 1 });
        const a = await msg('L', AD('Für L.', 'Teil eins: <b>7 3 0 5</b>. Teil zwei steht am Mittwoch da, wo die Leser Kästchen ausfüllen. Zusammenzählen wie immer: Ziffer für Ziffer, Zehner weglassen.', 'B.'), { hold: 1, fast: 1, who: 'Baron → Lotte · Anzeige' });
        setSlot('t1', '7 3 0 5');
        setHint('Teil eins allein ist wertlos. Wo steckt Teil zwei? Die Mittwochsausgabe setzt du auch.');
        const PG = { kreuz: 'Kreuzworträtsel', boerse: 'Börsenkurse', renn: 'Rennergebnisse', wetter: 'Wetterbericht' };
        for (;;) {
          const k = await pick('Mittwochsausgabe: Wo steht Teil zwei?', Object.entries(PG).map(([id, n]) => ({ k: 'p:' + id, h: n, c: 'soft' })), { col: 1 });
          if (k === 'p:kreuz') break; shakeK(k);
          setHint(({ 'p:boerse': 'Lauter Zahlen, ja. Aber Kurse liest man nur, da füllt keiner etwas aus.', 'p:renn': 'Ergebnisse liest man nur. Wo füllen Leser Kästchen aus?', 'p:wetter': 'Da füllt kein Leser etwas aus.' } as Record<string, string>)[k]);
        }
        say('');
        sys(`<div class="kw"><div class="kwh">Kreuzworträtsel <b>Nr. 4 8 2 9</b></div><div class="kwg">${'<i></i>'.repeat(18)}</div><small>Waagerecht: 1. Pferd mit Flügeln (7) · 4. Rennbahn bei Berlin (11) …</small></div>`);
        setHint('<span>Die Rätselnummer hat der Baron bestellt: <b>4 8 2 9</b>. Das ist Teil zwei.</span>'); setSlot('t2', '4 8 2 9');
        await sleep(1200);
        const C = [{ k: 'c:12134', h: '1 2 1 3 4' }, { k: 'c:1124', h: '1 1 2 4' }, { k: 'c:2476', h: '2 4 7 6' }, { k: 'c:3586', h: '3 5 8 6' }];
        for (;;) {
          const k = await pick('7 3 0 5 und 4 8 2 9 zusammen: Der Code ist …', C.map((o) => ({ ...o, c: 'soft' })));
          if (k === 'c:1124') break; shakeK(k);
          setHint(k === 'c:12134' ? 'Das ist mit Übertrag gerechnet. Der Baron schreibt: Zehner weglassen. 7 + 4 = 11, bleibt 1.' : 'Zusammenzählen, nicht abziehen: 7 + 4, 3 + 8, 0 + 2, 5 + 9.');
        }
        say(''); setSlot('code', '1 1 2 4'); toast('1 1 2 4'); a.tag('Teil eins + Teil zwei = <b>1 1 2 4</b>', 'ok');
        await sleep(700); await deliver(a, 300);
        await msg('R', AD('Für B.', 'Beide Teile habe ich. Ich hole das Geld am Samstag.', 'L.'), { who: 'Lotte → Baron · Anzeige' });
        return 'Schließfach 1124. Die Kommissarin findet den Wettgewinn des Barons. Fehlt nur noch der echte Sturmvogel.';
      },
    },
    {
      t: 'Die Gegenfrage', goal: '<b>Kommissarin:</b> Wir warten am Ausgang Nord. Lotte soll Sturmvogel zum <b>Ausgang Nord</b> bringen.',
      lesson: 'Beide benutzen dieselbe Regel, und jeder beantwortet jede Frage. Da gibt der Mithörer die Frage einfach zurück: Lotte hat ihre eigene Prüfung gelöst. Abhilfe: eine eigene Regel für jede Richtung, und nie eine Frage beantworten, die man selbst gerade gestellt hat. (In echt heißt das Reflexionsangriff: Die Frage wird gespiegelt.)',
      async run() {
        sys('Neu: Jede Anzeige beweist, wer sie schreibt. Man muss das <b>Gegenstück</b> zu einer Zahl nennen. Die Regel dafür kennen nur die beiden. Und jeder darf den anderen prüfen.', { ev: 1 });
        const q = await msg('R', AD('Für B.', 'Beweis dich: Was ist das Gegenstück zu <b>418</b>? Dann sag mir, wohin ich Sturmvogel nach dem Rennen bringe.', 'L.'), { hold: 1, fast: 1, who: 'Lotte → Baron · Anzeige' });
        setHint('Druckst du das, antwortet der echte Baron. Und er sagt bestimmt nicht »Ausgang Nord«.');
        for (;;) {
          const k = await pick('Lottes Anzeige …', [{ k: 'keep', h: 'zurückhalten: Du antwortest selbst, als Baron', c: 'soft' }, { k: 'print', h: 'drucken ▶', c: 'soft' }], { col: 1 });
          if (k === 'keep') break; shakeK(k); setHint('Dann liest der echte Baron sie und antwortet selbst. Halt sie zurück.');
        }
        say(''); drop(q); q.tag('nicht gedruckt. Der Baron sieht sie nie.', 'd');
        setHint('Das Gegenstück zu 418 kennst du nicht. Aber Lotte kennt die Regel. Und prüfen darf jeder den anderen.');
        const known: Record<string, number> = {};
        for (;;) {
          const k = await pick('Deine Anzeige als Baron …', [{ k: 'guess', h: '»Das Gegenstück ist 814.«<small>geraten</small>' }, { k: 'a527', h: '»Erst du: Was ist das Gegenstück zu 527?«' }, { k: 'a418', h: '»Erst du: Was ist das Gegenstück zu 418?«' }].map((o) => ({ ...o, c: known[o.k] ? 'soft dis' : 'soft' })), { col: 1 });
          say('');
          if (k === 'guess') {
            await mine(AD('Für L.', 'Das Gegenstück ist 814.', 'B.'), { who: 'Du als Baron → Lotte' });
            await msg('R', AD('Für B.', 'Falsch. Wer schreibt da?', 'L.'), { to: 'D', who: 'Lotte → »Baron«', read: 500 });
            fail('Lotte ist gewarnt', 'Die Regel kennst du nicht, Raten fliegt auf. Aber Lotte kennt sie. Lass sie selbst rechnen.');
          }
          const n = k === 'a527' ? 527 : 418, ans = n === 527 ? 286 : 735; known[k] = 1;
          await mine(AD('Für L.', `Erst du: Was ist das Gegenstück zu <b>${n}</b>?`, 'B.'), { who: 'Du als Baron → Lotte' });
          await msg('R', AD('Für B.', `Gegenstück zu ${n}: <b>${ans}</b>. Jetzt du: 418?`, 'L.'), { to: 'D', who: 'Lotte → »Baron«', read: 500 });
          if (n === 418) break;
          setHint('Jetzt weißt du: Zu 527 gehört 286. Lotte will aber 418 wissen. Welche Frage hättest du ihr stellen sollen?');
        }
        setSlot('g', '735'); toast('735!');
        setHint('Lotte hat ihre eigene Frage beantwortet. Jetzt antwortest du ihr und sagst, wohin mit dem Pferd.');
        for (;;) {
          const k = await pick('Deine Antwort als Baron …', [{ k: 'f2', h: '»418. Bring Sturmvogel zum Ausgang Nord.«' }, { k: 'f1', h: '»735. Bring Sturmvogel zum Ausgang Nord.«' }, { k: 'f3', h: '»735. Bring Sturmvogel zum Stall Lindenhof.«' }].map((o) => ({ ...o, c: 'soft' })), { col: 1 });
          if (k === 'f1') break; shakeK(k); setHint(k === 'f2' ? '418 ist ihre Frage. Gefragt ist das Gegenstück.' : 'Die Kommissarin wartet am Ausgang Nord.');
        }
        say('');
        await mine(AD('Für L.', '735. Bring Sturmvogel nach dem Rennen zum Ausgang Nord.', 'B.'), { who: 'Du als Baron → Lotte' });
        await msg('R', AD('Für B.', '735, richtig. Ausgang Nord, gleich nach dem Rennen.', 'L.'), { to: 'D', who: 'Lotte → »Baron«', read: 600 });
        setSlot('wohin', 'Ausgang Nord');
        return 'Am Ausgang Nord wartet Kommissarin Brandt. Lotte führt den echten Sturmvogel heraus, direkt zur Polizei. Der Baron wird am Totalisator festgenommen, mit dem Wettschein für Morgenrot in der Tasche.';
      },
    },
  ],
};
