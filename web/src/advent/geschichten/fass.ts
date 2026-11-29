/** Story "Die Fässer" (ändern, ohne zu lesen), ported from prototypes/mitm/geschichten.html (Geschichte 2). */
import { $, G, RM, chips, deliver, env, esc, fail, hash, junk, msg, mul, pick, plabel, redraw, say, setHint, shake, shakeK, sleep, sys, waitK, type Story } from './engine.ts';

// ================= Geschichte 2: Die Fässer (ändern, ohne zu lesen) =================
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const PL = ['', 'Hof', 'Fluss', 'Wald', 'Kiesgrube', 'Wertstoffhof', 'Tankstelle'];
const plN = (p: number) => PL[p] ? `Platz ${p} (${PL[p]})` : `Platz ${p} (gibt es nicht)`;
const xp = (p: number) => (p - 1) * 100 / 6 + 100 / 12;
const xl = (p: number) => `clamp(48px,${xp(p)}%,calc(100% - 48px))`;
interface Sym { c?: string; d?: number; k?: number }
// one-time pad: every letter and digit gets its own secret shift; digits stay digits
function otp(plain: string, seed: number): Sym[] {
  const r = mul(seed); return [...plain].map((c) => {
    if (c === ' ') return { c: ' ' }; const k = Math.floor(r() * 26);
    if (/[0-9]/.test(c)) return { d: +c, k: k % 10 }; return { c: AZ[(c.charCodeAt(0) - 65 + k) % 26] };
  });
}
// show it; turn[i] = how far you turned digit number i (counted from the left)
function otpHTML(e: Sym[], turn: number[] = [], labels: string[] = []): string {
  let di = 0; return '<span class="mono">' + e.map((x) => {
    if (x.d === undefined) return esc(x.c); const i = di++; const v = (x.d + x.k! + (turn[i] || 0)) % 10;
    return labels[i] ? `<span class="dig${turn[i] ? ' moved' : ''}">${v}<small>${labels[i]}</small></span>` : String(v);
  }).join('') + '</span>';
}
const blk = (s: string) => junk(8, hash(s + '#blk'), AZ + '0123456789');
interface Truck { p: number; f: number }
interface FassV { tr: Record<string, Truck>; pol: number; dest?: number }
async function truckTo(id: string, p: number, ms = 1300): Promise<void> { (G.V as FassV).tr[id]!.p = p; const el = $('#gs-t' + id); if (el) el.style.left = xl(p); await sleep(RM ? 200 : ms); }
function setLoad(id: string, f: number): void { (G.V as FassV).tr[id]!.f = f; const el = $('#gs-t' + id + ' em'); if (el) el.textContent = f ? f + ' Fässer' : 'leer'; }

export const fass: Story<FassV> = {
  title: 'Die Fässer', short: 'Fässer',
  blurb: 'Eine Firma kippt Giftmüll in den Fluss. Du kannst ihren Funk nicht lesen, aber ändern.',
  intro: `<p>Die Firma Kroll soll Giftmüll entsorgen. Doch nachts kippt Fahrer Jonas die Fässer heimlich in den Fluss. Chefin Mara funkt ihm, wohin er fahren soll.</p><p>Du bist beim Naturschutz und hast den Funkmast an der Straße angezapft: Jeder Funkspruch läuft durch dein Gerät, bevor er ankommt.</p><p class="m">Sorg dafür, dass kein Fass mehr im Fluss landet.</p>`,
  nodes: { L: { n: 'Mara', i: 'M' }, R: { n: 'Jonas', i: 'J' }, D: 'Funk' },
  init: (si) => ({ tr: (si === 3 ? { J: { p: 1, f: 4 }, R: { p: 1, f: 0 } } : { J: { p: 1, f: 4 } }) as Record<string, Truck>, pol: si === 4 ? 2 : 0 }),
  strip: (V) => `<div class="map${Object.keys(V.tr).length > 1 ? ' two' : ''}">${PL.slice(1).map((n, i) => `<div class="pl p${i + 1}${V.pol === i + 1 ? ' pol' : ''}${V.dest === i + 1 ? ' dest' : ''}"><b>${i + 1}</b><small>${n}</small>${V.pol === i + 1 ? '<span class="cop">Polizei</span>' : ''}${V.dest === i + 1 ? '<span class="pin">Jonas’ Ziel</span>' : ''}</div>`).join('')}${
    Object.entries(V.tr).map(([id, t]) => `<span class="truck t${id}" id="gs-t${id}" style="left:${xl(t.p)}">${id === 'J' ? 'Jonas' : 'Rudi'} <em>${t.f ? t.f + ' Fässer' : 'leer'}</em></span>`).join('')}</div>`,
  stages: [
    {
      t: 'Ziffer drehen', goal: '<b>Ziel:</b> Jonas soll zum <b>Wertstoffhof (5)</b>, nicht zum Fluss.',
      lesson: 'Verschlüsselung versteckt, was drinsteht. Sie hält niemanden davon ab, daran zu drehen. Wer weiß, was an einer Stelle steht, ändert es gezielt, ohne den Schlüssel je zu sehen: Was er dazuzählt, kommt beim Empfänger mit an.',
      talk: [['R', 'Wertstoffhof? Da stand der Pförtner. Ich musste alle Fässer abgeben!'], ['L', 'Ich hab Platz 2 gefunkt!'], ['R', 'Bei mir kam 5 an. Vielleicht Rauschen.'], ['L', 'Dann hängen wir eine Summe an: Platz plus Fässer. Kippt eine Ziffer, passt die Summe nicht mehr.']],
      async run(V) {
        const e = otp('AUFTRAG PLATZ 2', 4242);
        const x = e.filter((q) => q.d !== undefined).pop()!, C = (x.d! + x.k!) % 10;
        V.dest = 2; redraw();
        sys('Bisher fuhr Jonas jede Nacht zum <b>Fluss (2)</b>. Gleich funkt Mara ihm den Platz für heute.', { ev: 1 });
        await sleep(1100);
        let t = 0;
        const b = await msg('L', otpHTML(e, [0], ['Platz']), { hold: 1, fast: 1 });
        const sg = (n: number) => (n < 0 ? '−' : '+') + Math.abs(n);
        const chain = () => { const p = 2 + t; return `<div class="chain"><div><small>Mara</small><b>2</b></div><i>+?<small>Maras Gerät</small></i><div class="me${t ? ' moved' : ''}"><small>du drehst</small><b>${sg(t)}</b></div><i>−?<small>Jonas’ Gerät</small></i><div class="${p === 5 ? 'ok' : PL[p] ? '' : 'bad'}"><small>Jonas liest</small><b>${p}</b></div></div>`; };
        const setDest = (p: number) => { V.dest = p; redraw(); };
        setHint('<span>Maras Gerät zählt eine <b>geheime Zahl</b> dazu, Jonas’ Gerät zieht sie wieder ab. Dreh die Ziffer im Funk mal eins weiter.</span>');
        let first = 1;
        for (;;) {
          const p = 2 + t;
          const k = await pick(`${chain()}Jonas fährt zu: <b>${plN(p)}</b>`, [{ k: 'm', h: 'Ziffer −1', c: 'soft' + (t <= -2 ? ' dis' : '') }, { k: 'p', h: 'Ziffer +1', c: 'soft' + (t >= 7 ? ' dis' : '') }, { k: 'send', h: 'Abschicken ▶', c: 'main' }], { col: 0 });
          if (k === 'send') {
            if (p === 5) break; shakeK(k);
            setHint(p === 2 ? 'Jonas würde wie immer zum Fluss fahren. Dreh die Ziffer weiter: +1 heißt einen Platz weiter.' : !PL[p] ? `Platz ${p} gibt es nicht. Der Wertstoffhof ist Platz 5.` : `Jonas würde zu ${plN(p)} fahren. Der Wertstoffhof ist Platz 5.`); continue;
          }
          t += k === 'p' ? 1 : -1; b.set(otpHTML(e, [(t + 10) % 10], ['Platz'])); setDest(2 + t);
          const q = 2 + t;
          if (q === 5) setHint('Wertstoffhof! Die geheime Zahl kommt dazu und geht wieder weg. Übrig bleibt nur dein Dreh. Schick ab.');
          else if (first) { first = 0; setHint(`Im Funk steht jetzt ${(C + t + 10) % 10} statt ${C}, und Jonas liest ${q} statt 2. Die geheime Zahl hebt sich auf, dein ${sg(t)} bleibt übrig.`); }
          else setHint(q < 5 ? `Noch ${5 - q} weiter bis zum Wertstoffhof.` : `${q - 5} zu weit. Dreh zurück.`);
        }
        say(''); setHint(''); await deliver(b, 300);
        await msg('R', `<span class="mono">${junk(10, 57)}</span>`, { read: 400 });
        V.dest = 0; redraw();
        await truckTo('J', 5); setLoad('J', 0);
        sys('Am Wertstoffhof wartet der Pförtner. Er nimmt alle Fässer an und schreibt sie auf.', { ev: 1 }); await sleep(1600);
        return 'Du hast die Platz-Ziffer um 3 weitergedreht. Maras Gerät zählte die geheime Zahl dazu, Jonas’ Gerät zog sie ab, dein +3 blieb übrig. Die geheime Zahl kennst du bis heute nicht.';
      },
    },
    {
      t: 'Prüfsumme', goal: '<b>Ziel:</b> Wieder zum <b>Wertstoffhof (5)</b>. Aber jetzt rechnet Jonas’ Gerät nach.',
      lesson: 'Eine Prüfsumme fängt Rauschen und Tippfehler. Wer absichtlich ändert, rechnet sie einfach mit. Gegen Fälscher hilft nur ein Siegel, für das man einen geheimen Schlüssel braucht.',
      talk: [['L', 'Schon wieder Wertstoffhof? Und die Summe stimmte?'], ['R', 'Alles stimmte.'], ['L', 'Das ist kein Rauschen. Da dreht einer an unseren Ziffern. Ab jetzt eine Blockchiffre: Je 8 Zeichen werden zusammen verschlüsselt. Ändert einer ein Zeichen, wird der ganze Block Salat.'], ['R', 'Und das Datum kommt mit rein. Dann kann keiner alte Aufträge nochmal schicken.']],
      async run() {
        setHint('Du drehst wieder Ziffern im Funk. Neu: Am Ende steht die Summe aus Platz und Fässern. Jonas’ Gerät rechnet nach.'); say('Hör mit.');
        sys('Jonas lädt vier Fässer.', { ev: 1 }); await sleep(1200);
        let tries = 0;
        for (;;) {
          const e = otp('PLATZ 2 FAESSER 4 SUMME 6', 777 + tries * 31); let np = 0, ns = 0;
          const b = await msg('L', otpHTML(e, [0, 0, 0], ['Platz', '', 'Summe']), { hold: 1 });
          setHint(tries ? 'Mara schickt den Auftrag nochmal.' : 'Was drinsteht, weißt du: Platz 2, Fässer 4, Summe 6.');
          for (;;) {
            const p = (2 + np) % 10, s = (6 + ns) % 10, ok = (p + 4) % 10 === s;
            const k = await pick(`Jonas liest: <b>${plN(p)}</b>, Summe <b>${s}</b><br>Sein Gerät rechnet: ${p} + 4 = ${p + 4} ${ok ? '<span class="ok">✓ passt</span>' : '<span class="bad">✗ passt nicht</span>'}`,
              [{ k: 'pm', h: 'Platz −1', c: 'soft' }, { k: 'pp', h: 'Platz +1', c: 'soft' }, { k: 'sm', h: 'Summe −1', c: 'soft' }, { k: 'sp', h: 'Summe +1', c: 'soft' }, { k: 'send', h: 'Abschicken ▶', c: 'main' }]);
            if (k === 'send') { if (PL[p]) break; shakeK(k); setHint('Diesen Platz gibt es nicht.'); continue; }
            if (k[0] === 'p') np = (np + (k[1] === 'p' ? 1 : 9)) % 10; else ns = (ns + (k[1] === 'p' ? 1 : 9)) % 10;
            b.set(otpHTML(e, [np, 0, ns], ['Platz', '', 'Summe']));
          }
          const p = (2 + np) % 10, s = (6 + ns) % 10; say(''); await deliver(b, 300);
          if ((p + 4) % 10 !== s) {
            tries++; const r = await msg('R', `<span class="mono">${junk(12, tries + 90)}</span>`, { read: 0 }); r.tag('Jonas’ Gerät: Summe passt nicht! Bitte nochmal.', 'bad');
            if (tries >= 2) fail('Mara wird misstrauisch', 'Zweimal kam die Summe kaputt an. Mara ruft Jonas an. Ändere die Summe gleich mit, dann merkt sein Gerät nichts.');
            setHint('Die Summe passte nicht. Jonas’ Gerät hat es gemerkt.'); await sleep(1800); continue;
          }
          await msg('R', `<span class="mono">${junk(10, p + 50)}</span>`, { read: 400 });
          await truckTo('J', p); setLoad('J', 0);
          if (p === 2) fail('Die Fässer sind im Fluss', 'Die Summe passte, aber der Platz war noch 2. Dreh Platz und Summe.');
          if (p !== 5) fail('Falscher Platz', `Jonas fährt zu ${plN(p)} und kippt die Fässer dort ab.`);
          sys('Wertstoffhof. Der Pförtner schreibt wieder alles auf.', { ev: 1 }); await sleep(1500);
          return 'Die Summe hast du einfach mitgedreht. Jonas’ Gerät hat nachgerechnet und »passt« gesagt.';
        }
      },
    },
    {
      t: 'Blöcke tauschen', goal: '<b>Ziel:</b> Jonas soll um <b>9 Uhr</b> zum <b>Wertstoffhof (5)</b>. Nachts hat der zu.',
      lesson: 'Gleicher Block, gleicher Geheimtext. Wer weiß, was alte Blöcke bedeuten, baut daraus neue Aufträge, ganz ohne Schlüssel. (In echt heißt das ECB-Modus. Gute Verfahren mischen jeden Block mit dem vorigen.)',
      talk: [['R', 'Um neun am Wertstoffhof. Der Pförtner hat wieder alles aufgeschrieben.'], ['L', 'Den Auftrag hab ich nie geschickt!'], ['L', 'Ab jetzt kommt unter jeden Auftrag ein Siegel. Den Schlüssel dafür kennen nur unsere Geräte.'], ['Rudi', 'Und ich fahr ab jetzt den zweiten Wagen. Dann geht’s schneller.']],
      async run() {
        const ARCH = [{ cap: 'Montag: Jonas fuhr um 9 Uhr zum Wertstoffhof (5).', b: ['DATUM 12', 'PLATZ 5', 'UHR 9'] },
          { cap: 'Dienstag: um 11 Uhr zur Tankstelle (6).', b: ['DATUM 13', 'PLATZ 6', 'UHR 11'] },
          { cap: 'Heute früh: um 9 Uhr zur Kiesgrube (4).', b: ['DATUM 14', 'PLATZ 4', 'UHR 9'] }];
        const NOW = ['DATUM 14', 'PLATZ 2', 'UHR 2'];
        setHint('Neu: Je 8 Zeichen werden als ein Block verschlüsselt.'); say('');
        sys('Du hast alle Aufträge dieser Woche aufgezeichnet. Und du hast gesehen, wohin Jonas danach fuhr.', { ev: 1 }); await sleep(1400);
        const arch = () => `<div class="arch">${ARCH.map((a, r) => `<div class="arow"><small>${a.cap}</small><div>${a.b.map((x, c) => `<button class="blk" data-k="a:${r}:${c}">${blk(x)}</button>`).join('')}</div></div>`).join('')}</div>`;
        let tries = 0;
        for (;;) {
          const cur = NOW.slice(); let sel = -1;
          const view = () => `<div class="blks">${cur.map((x, i) => `<button class="blk${sel === i ? ' sel' : ''}${x !== NOW[i] ? ' moved' : ''}" data-k="s:${i}">${blk(x)}</button>`).join('')}</div>`;
          const b = await msg('L', view(), { hold: 1, who: 'Mara → Jonas, heute Nacht' });
          setHint(tries ? 'Mara schickt den Auftrag nochmal.' : 'Vergleich die Blöcke. Fällt dir was auf?');
          const panel = () => {
            plabel.innerHTML = sel < 0 ? 'Deine Aufnahmen. Tippe oben einen Block an, den du ersetzen willst.' : `Block ${sel + 1} ist gewählt. Welcher Block aus den Aufnahmen soll dorthin?`;
            chips.className = 'col'; chips.innerHTML = arch() + `<div class="row2"><button class="opt soft" data-k="reset">zurücksetzen</button><button class="opt main" data-k="send">Abschicken ▶</button></div>`;
          };
          panel();
          for (;;) {
            const k = await waitK();
            if (k === 'send') break;
            if (k === 'reset') { for (let i = 0; i < 3; i++) cur[i] = NOW[i]!; sel = -1; }
            else if (k[0] === 's') { sel = +k.slice(2); }
            else if (k[0] === 'a') { const [, r, c] = k.split(':').map(Number); if (sel < 0) { setHint('Tippe erst oben im Auftrag den Block an, der weg soll.'); shake(b.el); continue; } cur[sel] = ARCH[r!]!.b[c!]!; sel = -1; }
            b.set(view()); panel();
          }
          say(''); await deliver(b, 300);
          const date = cur[0]!, pl = cur[1]!, tm = cur[2]!;
          const sense = date.startsWith('DATUM') && pl.startsWith('PLATZ') && tm.startsWith('UHR');
          if (!sense || date !== 'DATUM 14') {
            tries++; const r = await msg('R', `<span class="mono">${junk(12, tries + 300)}</span>`, { read: 0 });
            r.tag(!sense ? 'Jonas: »Der Auftrag ergibt keinen Sinn. Nochmal?«' : `Jonas: »Alter Auftrag vom ${date.slice(6)}.? Weg damit.«`, 'bad');
            setHint(!sense ? 'Datum, Platz, Uhrzeit: Jeder Block hat seinen festen Platz.' : 'Das Datum muss von heute sein.');
            if (tries >= 3) fail('Mara wird misstrauisch', 'Dreimal kam Unsinn an. Mara funkt nichts mehr. Lass das Datum von heute stehen und tausch nur, was du ändern willst.');
            await sleep(1900); continue;
          }
          const p = +pl.slice(6), h = +tm.slice(4);
          await msg('R', `<span class="mono">${junk(10, p * 13 + h)}</span>`, { read: 400 });
          await truckTo('J', p); setLoad('J', 0);
          if (p === 5 && h !== 9) fail('Der Wertstoffhof hat zu', `Um ${h} Uhr nachts ist dort keiner. Jonas wartet kurz und kippt die Fässer dann doch in den Fluss. Tausch auch die Uhrzeit.`);
          if (p === 2) fail('Die Fässer sind im Fluss', 'Der Platz-Block war noch der alte. Tausch ihn gegen einen, der »Wertstoffhof« heißt.');
          if (p !== 5) fail('Falscher Platz', `Jonas fährt zu ${plN(p)} und kippt die Fässer dort ab.`);
          sys('9 Uhr, Wertstoffhof. Der Pförtner schreibt alles auf.', { ev: 1 }); await sleep(1500);
          return 'Aus drei echten Blöcken hast du einen neuen Auftrag gebaut. Datum von heute, Platz und Uhrzeit vom Montag.';
        }
      },
    },
    {
      t: 'Die Adresse', goal: '<b>Ziel:</b> Die vollen Fässer dürfen nicht in den Fluss.', nodes: { R: { n: 'Jonas, Rudi', i: 'J+R' } },
      lesson: 'Das Siegel schützt nur, was darunter steht. Die Adresse stand außerhalb. Ein echter Auftrag beim Falschen ist auch ein Angriff. Darum gehört alles unters Siegel: Empfänger, Datum, Nummer.',
      talk: [['Rudi', 'Ich stand am Fluss. Ohne ein einziges Fass.'], ['R', 'Und ich hab die vollen Fässer zum Wertstoffhof gebracht. Stand so im Auftrag, mit Siegel!'], ['L', 'Er hat die Adressen vertauscht. Ab jetzt steht alles unterm Siegel.'], ['L', 'Morgen Nacht kippen wir alles auf einmal. Diesmal kann er nichts mehr ändern.']],
      async run() {
        setHint('Neu: Unter jedem Auftrag ein Siegel. Den Auftrag kannst du nicht mehr ändern.'); say('Hör mit.');
        sys('Am Hof: Jonas lädt vier Fässer auf Wagen 1. Rudi fährt Wagen 2, leer.', { ev: 1 }); await sleep(1800);
        const to = [1, 2], body = [junk(22, 601), junk(26, 602)];
        const ord = (i: number) => `<button class="hdr" data-k="h:${i}">An: <b>Wagen ${to[i]}</b> (${to[i] === 1 ? 'Jonas' : 'Rudi'}) <small>ändern</small></button><div class="sealed"><span class="mono">${body[i]}</span><span class="seal">✦ Siegel passt</span><small>vom Siegel geschützt</small></div>`;
        const b0 = await msg('L', ord(0), { hold: 1, who: 'Mara, Auftrag 1' });
        const b1 = await msg('L', ord(1), { hold: 1, who: 'Mara, Auftrag 2' });
        b0.el.classList.add('cur');
        setHint('Lesen kannst du die Aufträge nicht. Aber die Adresse steht außerhalb des Siegels.');
        for (;;) {
          const k = await pick('Wagen 1 ist beladen, Wagen 2 leer. Tippe eine Adresse an, um sie zu ändern.', [{ k: 'send', h: 'Beide abschicken ▶', c: 'main' }], { also: (k) => k[0] === 'h' });
          if (k === 'send') break; const i = +k.slice(2); to[i] = 3 - to[i]!; b0.set(ord(0)); b1.set(ord(1));
        }
        say(''); b1.to = 'R'; await deliver(b0, 200); await deliver(b1, 300);
        if (to[0] === to[1]) fail('Das fällt auf', `Wagen ${to[0]} bekommt zwei Aufträge, der andere keinen. Rudi fragt bei Mara nach, und sie schickt alles nochmal. Vertausch die beiden Adressen.`);
        const who = to[0] === 1 ? 'J' : 'R', other = who === 'J' ? 'R' : 'J';
        sys(`Auftrag 1 hieß: »Fahr zum Fluss und kipp alles.« Auftrag 2: »Fahr zum Wertstoffhof und hol leere Fässer.«`, { ev: 1 }); await sleep(1800);
        await Promise.all([truckTo(who, 2), truckTo(other, 5)]);
        if (who === 'J') { setLoad('J', 0); fail('Die Fässer sind im Fluss', 'Jonas hat die Fässer und bekam den Auftrag für den Fluss. Tausch die Adressen: Dann fährt der volle Wagen zum Wertstoffhof.'); }
        setLoad('J', 0); sys('Rudi steht leer am Fluss. Jonas gibt am Wertstoffhof vier Fässer ab.', { ev: 1 }); await sleep(1500);
        return 'Beide Aufträge waren echt, mit passendem Siegel. Sie kamen nur beim Falschen an.';
      },
    },
    {
      t: 'Verschlucken', goal: '<b>Ziel:</b> Am Fluss wartet die Polizei. Jonas muss hinfahren.',
      lesson: 'Siegel und Schlüssel schützen, was ankommt. Ob etwas ankommt, entscheidet die Leitung. Wer in der Mitte sitzt, kann immer etwas verschlucken. Dagegen hilft nur, Bestätigungen zu erwarten und misstrauisch zu werden, wenn sie fehlen.',
      talk: [['L', 'Ich hab dir doch gefunkt, du sollst umdrehen!'], ['R', 'Bei mir kam nichts an. Kein Wort.'], ['L', 'Und das Siegel? Der Schlüssel?'], ['R', 'Die schützen nur, was ankommt.']],
      async run() {
        setHint('Jetzt ist alles versiegelt, auch die Adresse. Ändern kannst du nichts mehr.'); say('Hör mit.');
        sys('Letzte Nacht. Jonas fährt mit zwölf Fässern los, zum Fluss. Dort wartet heimlich die Polizei.', { ev: 1 }); setLoad('J', 12); await sleep(1800);
        let drops = 0, pos = 1;
        const step = async (len: number, seed: number, kind: string) => {
          const b = await msg('L', `<span class="mono">${junk(len, seed)}</span>`, { hold: 1 });
          b.tag(`${len} Zeichen, verschlüsselt und versiegelt`);
          if (kind === 'beat' && !drops && pos === 1) setHint('Lesen und ändern kannst du nichts. Aber durchlassen musst du auch nichts.');
          const k = await pick('Diesen Funkspruch …', [{ k: 'pass', h: 'durchlassen ▶', c: 'soft' }, { k: 'drop', h: 'verschlucken ✕', c: 'soft' }]);
          say('');
          if (k === 'drop') { b.el.classList.add('dropped'); b.el.classList.remove('cur'); env.className = ''; b.tag('verschluckt: kam nie an', 'd'); await sleep(700); return false; }
          await deliver(b, 500); return true;
        };
        const beat = async (seed: number) => {
          const ok = await step(9, seed, 'beat');
          if (!ok) {
            drops++;
            const r = await msg('R', `<span class="mono">${junk(9, seed + 5)}</span>`, { read: 0 }); r.tag('kurz, kam gleich danach');
            if (drops >= 2) fail('Jonas hält an', 'Schon wieder fehlte ein kurzer Funkspruch. Jonas hält an und ruft Mara an. Die kurzen kommen regelmäßig: Lebenszeichen. Lass sie durch.');
            setHint('Jonas hat sofort zurückgefragt. Das war wohl nur ein Lebenszeichen.'); await sleep(1600);
          } else { await msg('R', `<span class="mono">${junk(9, seed + 7)}</span>`, { read: 400 }); }
          pos += 0.25; await truckTo('J', pos, 900);
        };
        await beat(701); await beat(702);
        sys('Maras Telefon klingelt. Sie hört zu und wird blass.', { ev: 1 }); await sleep(1700);
        setHint('');
        if (await step(31, 703, 'abort')) {
          await msg('R', `<span class="mono">${junk(9, 709)}</span>`, { read: 300 });
          await truckTo('J', 1, 1400);
          fail('Jonas dreht um', 'Der lange Funkspruch direkt nach dem Anruf war eine Warnung. Jonas ist umgekehrt. Diesmal verschluckst du ihn.');
        }
        setHint('Mara wartet auf Antwort. Es kommt keine …'); pos += 0.25; await truckTo('J', pos, 900); await sleep(600);
        if (await step(27, 704, 'abort')) {
          await msg('R', `<span class="mono">${junk(9, 710)}</span>`, { read: 300 });
          await truckTo('J', 1, 1400);
          fail('Jonas dreht um', 'Mara hat ihre Warnung nochmal geschickt, und du hast sie durchgelassen. Jonas ist umgekehrt.');
        }
        setHint(''); await truckTo('J', 2, 1100);
        sys('Jonas öffnet das erste Fass. Da gehen die Scheinwerfer an: Umweltpolizei.', { ev: 1 }); await sleep(1700);
        return 'Die Firma Kroll muss den Fluss reinigen lassen, auf eigene Kosten. Mara hat zweimal gewarnt. Angekommen ist nichts.';
      },
    },
  ],
};
