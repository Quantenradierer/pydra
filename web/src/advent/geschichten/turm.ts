/** Story "Der Leuchtturm" (Schlüssel nur einmal, Aushandlung, Seitenkanal, alte Aufzeichnungen), ported from prototypes/mitm/geschichten.html (Geschichte 6: Leuchtturm). */
import { roll } from './roll.ts';
import { G, ICON, NM, RM, blink, bubble, clue, deliver, env, envAt, envTo, esc, fail, later, msg, mul, pick, rec, say, setHint, setSlot, shake, shakeK, sleep, sys, toast, waitK, wordsHTML, readT, type Bubble, type Story } from './engine.ts';

// ================= Geschichte 6: Der Leuchtturm =================
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const sh = (s: string, k: number) => s.replace(/[A-Z]/g, (c) => AZ[((c.charCodeAt(0) - 65 + k) % 26 + 26) % 26]!);
const vig = (s: string, key: string, dir = 1) => { let i = 0; return s.replace(/[A-Z]/g, (c) => { const k = key.charCodeAt(i++ % key.length) - 65; return AZ[((c.charCodeAt(0) - 65 + dir * k) % 26 + 26) % 26]!; }); };
const mono = (s: string) => `<span class="mono">${esc(s)}</span>`;
const slots = (a: [string, string][]) => `<div class="slots">${a.map(([k, l]) => { const v = (G.V as Record<string, string>)[k]; return `<div class="slot${v !== '?' ? ' ok' : ''}" data-s="${k}"><small>${l}</small><b>${v}</b></div>`; }).join('')}</div>`;
async function mine(html: string, o: { to?: string; who?: string; read?: number } = {}): Promise<Bubble> {
  const to = o.to || 'R'; const b = bubble('D', html, { who: o.who, to, cls: 'me' });
  env.innerHTML = ICON.env; env.className = 'show D'; envAt('D'); await envTo(to, 420); blink(to); env.className = ''; await sleep(o.read ?? 400); return b;
}
// Lochschablone: 5x5 Gitter, 6 Löcher
const HOLES = [1, 7, 9, 13, 18, 22];
function mkGrid(word: string, seed: number, excl: string): string[] {
  const r = mul(seed), set = [...AZ].filter((c) => !excl.includes(c)), g: string[] = []; let j = 0;
  for (let i = 0; i < 25; i++) g.push(HOLES.includes(i) ? word[j++]! : set[Math.floor(r() * set.length)]!); return g;
}
const gridHTML = (g: string[], o: { tap?: number; st?: number; m?: Set<number> } = {}) => `<div class="tg${o.tap ? ' tap' : ''}${o.st ? ' st' : ''}">${g.map((c, i) => `<span${o.tap ? ` data-k="g:${i}"` : ''}${(o.m && o.m.has(i)) || (o.st && HOLES.includes(i)) ? ' class="h"' : ''}>${c}</span>`).join('')}</div>`;
const LIST = ['KURBELSCHEIBE', 'DOPPELSCHEIBE'];
const listHTML = (del: Set<string>, tap: number) => `ICH HABE: ${LIST.map((x) => `<span class="lx${del.has(x) ? ' del' : ''}${tap ? ' can' : ''}"${tap ? ` data-k="x:${x}"` : ''}>${x}</span>`).join(', ')}.`;
const CODE = [4, 6, 3];
const KEY = 'KRAKE';
const REC: [string, string, string][] = [['L', 'vor drei Wochen', 'DIE GLOCKE IST ZU SCHWER FUER MEIN BEIBOOT. WIR MUESSEN SIE VERSTECKEN.'],
  ['R', 'vor drei Wochen', 'DANN VERSENKEN WIR SIE IM WATT, AN DER ROTEN TONNE.'],
  ['L', 'vor zwei Wochen', 'NICHT DIE ROTE. DA FAEHRT DER ZOLL JEDEN TAG VORBEI. NIMM DIE GRUENE TONNE BEIM WRACK.'],
  ['R', 'vor einer Woche', 'ERLEDIGT. SIE LIEGT BEI DER GRUENEN. NIEMAND HAT ES GESEHEN.']];

interface TurmV { tag: string; ort: string; nimm: string; zeit: string; code: string; n: string; wo: string; wann: string }

export const turm: Story<TurmV> = {
  title: 'Der Leuchtturm', short: 'Leuchtturm',
  blurb: 'Schmuggler blinken ihre Nachrichten über deinen Leuchtturm. Schablone, Doppelscheibe, Zahlenschloss: Jede neue Sicherung hat eine Lücke.',
  intro: `<p>Nordsee, 1893. Aus der Kirche von Süderhoog ist die alte Bronzeglocke gestohlen. Kapitän Hinnerk will sie außer Landes bringen. Die Hafenwirtin Greta versteckt sie so lange.</p><p>Die beiden reden nachts mit Lampenzeichen. Hinnerks Schiff liegt hinter den Klippen, Greta sieht es nicht. Jedes Licht geht über deinen Leuchtturm: Du gibst es weiter, Buchstabe für Buchstabe. Und du kannst es ändern.</p><p class="m">Hilf dem Zoll, die Glocke zu finden.</p>`,
  nodes: { L: { n: 'Hinnerk', i: 'H' }, R: { n: 'Greta', i: 'G' }, D: 'Leuchtturm' },
  init: () => ({ tag: '?', ort: '?', nimm: '?', zeit: '?', code: '? ? ?', n: '0', wo: '?', wann: '?' }),
  strip: () => slots(([[['tag', 'Welcher Tag?']], [['ort', 'Wo laden sie?']], [['nimm', 'Sie nehmen'], ['zeit', 'Uhrzeit']], [['code', 'Gretas Code'], ['n', 'Versuche']], [['wo', 'Wo ist die Glocke?'], ['wann', 'Wann geholt?']]] as [string, string][][])[G.si]!),
  stages: [
    {
      t: 'Die Schablone', goal: '<b>Zoll:</b> An welchem Tag wollen sie die Glocke verladen?',
      lesson: 'Eine Schablone ist ein Schlüssel. Zweimal benutzt, und eine Nachricht war bekannt: Daraus liest der Mithörer die Löcher ab, und dann jede andere Nachricht. Ein solcher Schlüssel darf nur ein einziges Mal benutzt werden. (In echt heißt das Einmal-Schlüssel, englisch One-Time-Pad. Er ist nur sicher, wenn er wirklich nur einmal vorkommt.)',
      talk: [['R', 'Am Montag stand der Zoll am Hafen!'], ['L', 'Du hast SCHNEE ausgeplaudert. Und die Schablone war beide Male dieselbe.'], ['R', 'Dann die Doppelscheibe: zwei Drehscheiben hintereinander, jede Nacht neu gestellt. Über 600 Stellungen!']],
      async run() {
        sys('Hinnerk und Greta haben dieselbe <b>Lochschablone</b>: ein Blech mit 6 Löchern. Aufs Gitter gelegt, zeigt es nur die 6 Buchstaben unter den Löchern.', { ev: 1 });
        const g1 = mkGrid('SCHNEE', 101, 'SCHNE'), g2 = mkGrid('MONTAG', 202, '');
        const b1 = await msg('L', gridHTML(g1), { hold: 1, fast: 1, who: 'Hinnerk → Greta · Gitter 1' });
        setHint('25 Buchstaben. Welche 6 unter den Löchern liegen, weißt du nicht.');
        await pick('Hinnerks erstes Gitter …', [{ k: 'pass', h: 'abschreiben und weitergeben ▶', c: 'main' }]);
        say(''); b1.tag('abgeschrieben', 'd'); await deliver(b1, 150);
        const r = await msg('R', wordsHTML('SCHNEE? IM APRIL? DANN BLEIB BLOSS IM HAFEN.'), { read: 200 });
        r.tag('Greta antwortet ohne Schablone. Und verrät, was in Gitter 1 stand.', 'd');
        const m = new Set<number>(); b1.set(gridHTML(g1, { tap: 1, m }));
        later(() => b1.el.scrollIntoView({ block: 'nearest' }), 60);
        setHint('<span>In Gitter 1 stand <b>SCHNEE</b>. Diese 6 Buchstaben liegen unter den Löchern. Such sie.</span>');
        say('Tippe im Gitter S, C, H, N, E, E an.');
        while (m.size < 6) {
          const k = await waitK((k) => k.startsWith('g:')); const i = +k.slice(2);
          if (m.has(i)) { setHint('Den hast du schon.'); continue; }
          if (!HOLES.includes(i)) { shake(b1.el.querySelector(`[data-k="${k}"]`)); setHint(`Ein ${g1[i]} kommt in SCHNEE nicht vor. Such S, C, H, N und E.`); continue; }
          m.add(i); b1.set(gridHTML(g1, { tap: 1, m })); setHint(m.size < 6 ? `${m.size} von 6 Löchern gefunden.` : '');
        }
        say(''); b1.set(gridHTML(g1, { st: 1 })); b1.tag('Das ist die Schablone. Jetzt kennst du alle 6 Löcher.', 'ok'); toast('Die Schablone!');
        await sleep(800);
        const b2 = await msg('L', gridHTML(g2), { hold: 1, who: 'Hinnerk → Greta · Gitter 2' });
        setHint('Das zweite Gitter. Mit derselben Schablone?');
        for (;;) {
          const k = await pick('Hinnerks zweites Gitter …', [{ k: 'lay', h: 'deine Schablone auflegen', c: 'soft' }, { k: 'pass', h: 'weitergeben ▶', c: 'soft' }]);
          if (k === 'lay') break; shakeK(k); setHint('Weitergegeben ist das Licht weg. Leg erst deine Schablone auf.');
        }
        say(''); b2.set(gridHTML(g2, { st: 1 })); b2.flash(); b2.tag('In den Löchern: <b>MONTAG</b>', 'ok'); setSlot('tag', 'Montag'); toast('Montag!');
        await sleep(1100); await deliver(b2, 300);
        return 'Am Montag legt sich der Zoll am Hafen auf die Lauer. Hinnerks Schiff dreht im letzten Moment ab: Greta hat die Zöllner gesehen und das Licht gelöscht.';
      },
    },
    {
      t: 'Die Doppelscheibe', goal: '<b>Zoll:</b> Wo laden sie die Glocke jetzt?',
      lesson: 'Zwei Verschiebungen hintereinander sind eine einzige Verschiebung. 25 mal 25 Stellungen klingen nach viel, aber heraus kommen nur 25 verschiedene. Zwei schwache Schlösser hintereinander sind oft nur ein schwaches Schloss.',
      talk: [['R', 'An der Mühle standen Laternen. Zoll!'], ['L', 'Doppelt gedreht ist einfach gedreht. Der Leuchtturm hat es gemerkt.'], ['R', 'Ich habe jetzt die Kurbelscheibe. Da rückt jeder Buchstabe anders weit.'], ['L', 'Ich auch. Die alte Doppelscheibe behalten wir aber, falls eine Kurbel klemmt.']],
      async run() {
        sys('Neu: die <b>Doppelscheibe</b>. Zwei Drehscheiben hintereinander, jede verschiebt die Buchstaben ein Stück. Jede Nacht neu gestellt: 25 mal 25, über 600 Stellungen.', { ev: 1 });
        const P = 'WIR LADEN DIE GLOCKE AN DER MUEHLE, SOBALD DIE FLUT KOMMT.', A = 4, B = 3, K = A + B;
        const b = await msg('L', mono(sh(P, K)), { hold: 1, fast: 1 });
        setHint('Dreh zurück, bis du lesen kannst. Du hast auch zwei Scheiben.');
        let d1 = 0, d2 = 0;
        for (;;) {
          const k = await pick(`Zurückgedreht: Scheibe 1 um <b>${d1}</b>, Scheibe 2 um <b>${d2}</b>`, [{ k: 'a', h: 'Scheibe 1 ▶', c: 'main' }, { k: 'b', h: 'Scheibe 2 ▶', c: 'main' }, { k: 'z', h: '◀ zurück', c: 'soft' }]);
          if (k === 'a') d1 = (d1 + 1) % 26; else if (k === 'b') d2 = (d2 + 1) % 26; else if (d2) d2--; else d1 = (d1 + 25) % 26;
          b.set(mono(sh(P, K - d1 - d2)));
          if ((d1 + d2) % 26 === K) break;
          setHint(d1 && d2 ? 'Merkst du was? Egal welche Scheibe: Jeder Dreh schiebt alles um eins.' : (d1 + d2) < 4 ? 'Noch Salat. Weiter drehen.' : 'Noch nichts? Weiter, oder probier die andere Scheibe.');
        }
        say(''); b.set(wordsHTML(P)); b.flash(); b.tag(`lesbar bei ${d1} + ${d2}`, 'ok'); toast('Lesbar!');
        sys(`Hinnerk hatte die Scheiben auf ${A} und ${B}. Du hast ${d1} und ${d2}. Es zählt nur die Summe: ${K}. ${!d1 || !d2 ? 'Eine Scheibe hätte gereicht. ' : ''}Zwei Scheiben geben nur 25 verschiedene Stellungen, nicht 625.`);
        await sleep(1600);
        await clue('Wo laden sie die Glocke?', ['MUEHLE', 'FLUT'], 'MUEHLE', { FLUT: 'Das sagt, wann. Gefragt ist: wo?' });
        setSlot('ort', 'an der Mühle'); await deliver(b, 300);
        const R = 'GUT. ICH BRINGE SIE IM HEUWAGEN.'; const r = await msg('R', mono(sh(R, K)), { read: 0 });
        await sleep(RM ? 100 : 300); await roll(r, sh(R, K), R, 'back'); r.set(wordsHTML(R)); r.flash(); r.tag(`gleiche Stellung, um ${K} zurück`, 'ok'); await sleep(readT(r));
        return 'Der Zoll wartet an der Mühle. Greta sieht die Laternen schon von weitem und kehrt mit dem Heuwagen um.';
      },
    },
    {
      t: 'Die Liste', goal: '<b>Zoll:</b> Um wie viel Uhr laden sie die Glocke?',
      lesson: 'Jeder hat gelesen, was der andere kann, und dann die beste gemeinsame Scheibe genommen. Aber die Listen liefen ungeschützt durch den Leuchtturm. Wer sie ändert, zwingt beide auf die schwache Scheibe. Darum: Auch die Absprache schützen, und alte, schwache Verfahren abschaffen. (In echt heißt das Downgrade-Angriff: herabstufen.)',
      talk: [['R', 'Du schreibst mit der alten Scheibe? Ich habe doch die Kurbel!'], ['L', 'In deiner Liste stand nur die Doppelscheibe.'], ['R', 'Die alte werfe ich ins Meer. Und mein Keller bekommt ein Zahlenschloss. Wer rein will, blinkt mir erst den Code.']],
      async run() {
        sys('Neu: die <b>Kurbelscheibe</b>. Bei ihr rückt jeder Buchstabe anders weit, die liest du nicht. Vor dem Gespräch schickt jeder eine Liste seiner Scheiben. Jeder nimmt dann die stärkste, die <b>beide</b> haben.', { ev: 1 });
        const ed = { L: false, R: false };
        async function edit(w: string, b: Bubble): Promise<boolean> {
          const del = new Set<string>(); b.set(listHTML(del, 1));
          for (;;) {
            const k = await pick(`${NM(w)}s Liste …`, [{ k: 'pass', h: 'weitergeben ▶', c: 'main' }], { also: (k) => k.startsWith('x:') });
            if (k === 'pass') break; const x = k.slice(2);
            if (x === 'DOPPELSCHEIBE') { shake(b.el.querySelector(`[data-k="${k}"]`)); setHint('Ohne Doppelscheibe bleibt nur die Kurbelscheibe. Die kannst du nicht lesen.'); continue; }
            if (del.has(x)) del.delete(x); else del.add(x); b.set(listHTML(del, 1));
            setHint(del.size ? `Gestrichen. ${NM(w === 'L' ? 'R' : 'L')} liest: ${NM(w)} hat nur die Doppelscheibe.` : 'Wieder da.');
          }
          say(''); b.set(listHTML(del, 0)); if (del.size) b.tag('Kurbelscheibe gestrichen', 'd'); return del.size > 0;
        }
        const h = await msg('L', listHTML(new Set(), 0), { hold: 1, fast: 1 });
        setHint('Jeder liest die Liste des anderen. Tippe an, was du streichen willst.');
        ed.L = await edit('L', h); await deliver(h, 200);
        const g = await msg('R', listHTML(new Set(), 0), { hold: 1 });
        setHint(ed.L ? 'Greta glaubt jetzt: Hinnerk hat keine Kurbel. Aber was liest Hinnerk?' : 'Gretas Liste. Hinnerk entscheidet mit ihr.');
        ed.R = await edit('R', g); await deliver(g, 200);
        if (!ed.L || !ed.R) {
          const both = !ed.L && !ed.R;
          sys(both ? 'Beide haben die Kurbelscheibe. Sie nehmen sie.' : ed.L ? 'Greta nimmt die Doppelscheibe. Hinnerk liest bei Greta beide Scheiben und nimmt die Kurbel.' : 'Hinnerk nimmt die Doppelscheibe. Greta liest bei Hinnerk beide Scheiben und nimmt die Kurbel.', { ev: 1 });
          await sleep(1400);
          fail(both ? 'Sie nehmen die Kurbelscheibe' : 'Jeder nimmt eine andere Scheibe', (both ? 'Die liest du nicht. ' : 'Keiner kann den anderen lesen, und beide werden misstrauisch. ') + 'Jeder entscheidet selbst, nach der Liste des anderen. Streich die Kurbelscheibe in <b>beiden</b> Listen.');
        }
        setSlot('nimm', 'Doppelscheibe');
        sys('Beide glauben, der andere hat keine Kurbel. Sie nehmen die Doppelscheibe. Und die knackst du mit einer Scheibe.', { ev: 1 });
        const P = 'UM DREI UHR NACHTS AN DER SCHLEUSE. DANN SCHLAEFT DER ZOLL.', K = 4;
        const b = await msg('L', mono(sh(P, K)), { hold: 1 });
        setHint('Eine Scheibe reicht, das weißt du jetzt.');
        let n = 0;
        while (n !== K) {
          const k = await pick(`Zurückgedreht um <b>${n}</b>`, [{ k: 'm', h: '◀ eins zurück', c: 'soft' }, { k: 'p', h: 'eins weiter ▶', c: 'main' }]);
          n = (n + (k === 'p' ? 1 : 25)) % 26; b.set(mono(sh(P, K - n)));
        }
        say(''); b.set(wordsHTML(P)); b.flash(); b.tag(`um ${K} zurückgedreht: lesbar!`, 'ok'); toast('Lesbar!'); await sleep(500);
        await clue('Um wie viel Uhr?', ['DREI', 'NACHTS'], 'DREI', { NACHTS: 'Genauer: Um wie viel Uhr?' });
        setSlot('zeit', '3 Uhr nachts'); await deliver(b, 300);
        return 'Um drei Uhr nachts wartet der Zoll an der Schleuse. Hinnerks Beiboot kommt, sieht die Uniformen und rudert zurück.';
      },
    },
    {
      t: 'Ziffer für Ziffer', goal: '<b>Zoll:</b> Wie lautet der Code für Gretas Keller?',
      lesson: 'Greta hat Ziffer für Ziffer geprüft und beim ersten Fehler aufgehört. Wie lange sie brauchte, verriet, wie viele Ziffern schon stimmten. So reichen höchstens 18 Versuche statt 216. Eine Prüfung muss immer gleich lange dauern und darf nur »richtig« oder »falsch« sagen. (In echt heißt das Seitenkanal: Die Zeit verrät, was die Antwort verschweigt.)',
      talk: [['R', 'Jemand war mit meinem Code im Keller! Zum Glück war die Glocke schon weg.'], ['L', 'Ich war die ganze Nacht hinter der Insel.'], ['R', 'Ab jetzt nur noch die Kurbelscheibe. Die Stellung kennen nur wir zwei, und die bleibt.']],
      async run() {
        sys('Hinnerks Schiff ist hinter der Insel, heute sieht er kein Licht. Greta weiß das nicht. Du blinkst als Hinnerk.', { ev: 1 });
        await msg('R', wordsHTML('HINNERK? ERST DEN CODE FUER MEINEN KELLER. DREI ZIFFERN, JEDE VON 1 BIS 6.'), { to: 'D', who: 'Greta → »Hinnerk«', read: 250 });
        setHint('Den Code kennst du nicht. Rate die erste Ziffer. Die anderen sind erst mal egal.');
        const got: number[] = [], tried = new Set<string>(); let n = 0;
        for (;;) {
          const pos = got.length;
          const k = await pick(`Ziffer ${pos + 1} raten. Du blinkst: <b>${[...got, '?', ...Array(2 - pos).fill(1)].join(' ')}</b>`, [1, 2, 3, 4, 5, 6].map((d) => ({ k: 'd:' + d, h: String(d), c: tried.has(pos + ':' + d) ? 'soft dis' : 'soft' })));
          const d = +k.slice(2); tried.add(pos + ':' + d); n++; setSlot('n', String(n)); say('');
          const guess: number[] = [...got, d, ...Array<number>(2 - pos).fill(1)];
          await mine(`<span class="big">${guess.join(' ')}</span>`, { who: 'Du als Hinnerk → Greta', read: 100 });
          let c = 0; while (c < 3 && guess[c] === CODE[c]) c++;
          const secs = Math.min(c + 1, 3);
          const r = bubble('R', `<span class="tb"><i></i></span> <b class="tbs">prüft …</b>`, { to: 'D', who: 'Greta prüft …' });
          const bar = r.tx.querySelector<HTMLElement>('.tb i')!;
          for (let s = 1; s <= secs; s++) { await sleep(RM ? 120 : 380); bar.style.width = (s * 100 / 3) + '%'; r.tx.querySelector('.tbs')!.textContent = `${s} s …`; }
          await sleep(RM ? 120 : 300);
          r.el.querySelector('.who')!.textContent = 'Greta → »Hinnerk«';
          const sec = `${secs} ${secs === 1 ? 'Sekunde' : 'Sekunden'}`;
          if (c === 3) { r.set(`<span class="tb"><i style="width:100%"></i></span> <b class="ok">RICHTIG.</b>`); got.push(d); setSlot('code', got.join(' ')); break; }
          r.set(`<span class="tb"><i style="width:${secs * 100 / 3}%"></i></span> <b>FALSCH.</b> <small>nach ${sec}</small>`);
          if (c > pos) {
            got.push(d); setSlot('code', [...got, '?', '?'].slice(0, 3).join(' ')); toast(`Ziffer ${pos + 1}: ${d}`);
            setHint(`Nach ${sec}! Greta hat ${secs} Ziffern geprüft, erst Ziffer ${secs} war falsch. Also stimmt die ${d}.`);
          } else setHint(n === 1 ? `»Falsch« nach ${sec}. Greta prüft Ziffer für Ziffer, eine pro Sekunde, und hört beim ersten Fehler auf. ${secs === 1 ? 'Schon die erste war falsch.' : ''}` : `Wieder nach ${sec}. Die ${d} ist es nicht.`);
        }
        toast('Code: ' + CODE.join(' '));
        await sleep(500);
        await msg('R', wordsHTML('WILLKOMMEN, HINNERK. DIE GLOCKE IST SCHON WEG. UND DIE STELLUNG FUER DIE KURBELSCHEIBE HAENGT HINTER DER KELLERTUER, FALLS DU SIE VERGISST.'), { to: 'D', who: 'Greta → »Hinnerk«', read: 400 });
        await clue('Was verrät Greta: Wo hängt die Stellung der Kurbelscheibe?', ['KELLERTUER', 'GLOCKE'], 'KELLERTUER', { GLOCKE: 'Die Glocke ist weg. Was hängt im Keller?' });
        return `${n} Versuche statt bis zu 216. Mit dem Code steigt der Zoll in Gretas Keller. Die Glocke ist fort. Aber hinter der Tür hängt eine Karte: »Kurbelscheibe: KRAKE«. Der Inspektor schreibt sie ab und hängt sie zurück.`;
      },
    },
    {
      t: 'Alte Lichter', goal: '<b>Zoll:</b> Wo ist die Glocke jetzt?',
      lesson: 'Eine Stellung, die nie wechselt, öffnet alles auf einmal: auch jede Nachricht von vor Wochen, die jemand aufgeschrieben hat. Wer für jedes Gespräch einen neuen Schlüssel nimmt und ihn danach vernichtet, verliert mit einer Karte nur ein Gespräch. (In echt heißt das Forward Secrecy: Ein gestohlener Schlüssel öffnet keine alten Nachrichten.)',
      async run() {
        sys('Seit Wochen blinken die beiden nur mit der Kurbelscheibe. Du hast jedes Licht aufgeschrieben, ohne ein Wort zu verstehen. Jetzt hast du die Stellung: <b>KRAKE</b>. Gewechselt haben sie sie nie.', { ev: 1 });
        const bs: Bubble[] = [];
        for (const [w, t, p] of REC) { const b = rec(w, mono(vig(p, KEY)), { who: `Aufgeschrieben ${t} · ${NM(w)} → ${NM(w === 'L' ? 'R' : 'L')}` }); b.el.dataset.k = 'r:' + bs.length; b.el.classList.add('tap'); bs.push(b); await sleep(RM ? 40 : 200); }
        setHint('Tippe eine Aufzeichnung an. Mit KRAKE liest du sie.');
        const done = new Set<number>();
        while (done.size < 4) {
          say(`Gelesen: <b>${done.size} von 4</b>`);
          const k = await waitK((k) => k.startsWith('r:')); const i = +k.slice(2); if (done.has(i)) continue; done.add(i);
          const b = bs[i]!; b.el.classList.remove('tap'); delete b.el.dataset.k; say(''); await roll(b, vig(REC[i]![2], KEY), REC[i]![2], 'back'); b.set(wordsHTML(REC[i]![2])); b.flash(); b.tag(`${ICON.key} mit KRAKE gelesen`, 'ok');
          setHint(done.size < 4 ? 'Lies weiter. Die Pläne haben sich geändert.' : '');
        }
        say(''); setHint('Wo liegt die Glocke jetzt?');
        const OPT = [{ k: 'rot', h: 'im Watt, an der roten Tonne' }, { k: 'gruen', h: 'im Watt, an der grünen Tonne beim Wrack' }, { k: 'keller', h: 'in Gretas Keller' }, { k: 'schiff', h: 'auf Hinnerks Schiff' }];
        for (;;) {
          const k = await pick('Die Glocke liegt …', OPT.map((o) => ({ ...o, c: 'soft' })), { col: 1 }); if (k === 'gruen') break;
          shakeK(k); setHint(({ rot: 'Das war Gretas Plan. Lies, was Hinnerk darauf antwortet.', keller: 'Im Keller war der Zoll schon. Da ist sie weg.', schiff: 'Zu schwer für sein Beiboot, schreibt Hinnerk.' } as Record<string, string>)[k]);
        }
        say(''); setSlot('wo', 'grüne Tonne, Wrack');
        const P = 'MORGEN BEI NIEDRIGWASSER HOLT DER FISCHER DIE GLOCKE.';
        const b = await msg('L', mono(vig(P, KEY)), { hold: 1 });
        setHint('Und ein neues Licht, gerade jetzt. Gleiche Stellung.');
        await pick('Hinnerks Licht …', [{ k: 'read', h: `${ICON.key} mit KRAKE lesen`, c: 'main' }]);
        say(''); await roll(b, vig(P, KEY), P, 'back'); b.set(wordsHTML(P)); b.flash(); b.tag(`${ICON.key} mit KRAKE gelesen`, 'ok'); setSlot('wann', 'morgen, Ebbe');
        await sleep(readT(b)); await deliver(b, 300);
        return 'Bei Niedrigwasser wartet der Zoll am Wrack. Der Fischer zieht die Glocke aus dem Schlick, der Inspektor nimmt sie in Empfang. Am Sonntag läutet sie wieder in Süderhoog.';
      },
    },
  ],
};
