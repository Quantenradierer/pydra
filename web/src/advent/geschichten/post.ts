/** Story "Die Postkarten" (Kryptoanalyse von Hand), ported from prototypes/mitm/geschichten.html (Geschichte 1). */
import { roll } from './roll.ts';
import { ICON, clue, deliver, esc, msg, norm, pick, readT, say, setHint, setSlot, shakeK, shake, sleep, toast, waitK, wordsHTML, type Bubble, type Story } from './engine.ts';

// ================= Geschichte 1: Postkarten (Kryptoanalyse von Hand) =================
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const caesar = (s: string, k: number) => s.replace(/[A-Z]/g, (c) => AZ[((c.charCodeAt(0) - 65 + k) % 26 + 26) % 26]!);
const SUBK = 'QWERTZUIOPASDFGHJKLYXCVBNM';
const subE = (c: string) => SUBK[c.charCodeAt(0) - 65]!;
const vig = (s: string, key: string, dir = 1) => { let i = 0; return s.replace(/[A-Z]/g, (c) => { const k = key.charCodeAt(i++ % key.length) - 65; return AZ[((c.charCodeAt(0) - 65 + dir * k) % 26 + 26) % 26]!; }); };
const mono = (s: string) => `<span class="mono">${esc(s)}</span>`;
const stamp = (day: string, d: string) => `<span class="stamp">KIRCHDORF<b>${day}</b>${d}</span>`;
const envl = (to: string, from: string, what: string, kg: string) => `<div class="envl"><div><small>An:</small> <b>${to}</b></div><div><small>Von:</small> ${from}</div><div class="meta">${what} · ${kg}</div><div class="meta">${ICON.lock} zugeklebt, Inhalt verschlüsselt</div></div>`;

interface PostV { hide: string; buyer: string }

export const post: Story<PostV> = {
  title: 'Die Postkarten', short: 'Postkarten',
  blurb: 'Zwei alte Gauner haben Omas Bild. Du trägst die Post aus und knackst ihre Geheimschriften.',
  intro: `<p>Vor 40 Jahren haben Otto und Bruno deiner Oma Hilde ihr liebstes Bild gestohlen: <b>»Der blaue Kahn«</b>. Jetzt wollen sie es verkaufen.</p><p>Die beiden schreiben sich Postkarten. Und du trägst im Dorf die Post aus: Jede Karte geht durch deine Hände.</p><p class="m">Finde den Kahn, bevor er verkauft ist.</p>`,
  nodes: { L: { n: 'Otto', i: 'O' }, R: { n: 'Bruno', i: 'B' }, D: 'Post' },
  init: () => ({ hide: '?', buyer: '?' }),
  strip: (V) => `<div class="slots"><div class="slot${V.hide !== '?' ? ' ok' : ''}" data-s="hide"><small>Wo ist der Kahn?</small><b>${V.hide}</b></div><div class="slot${V.buyer !== '?' ? ' ok' : ''}" data-s="buyer"><small>Wer kauft?</small><b>${V.buyer}</b></div></div>`,
  stages: [
    {
      t: 'Durchprobieren', goal: '<b>Oma:</b> Wo versteckt Otto meinen Kahn?',
      lesson: 'Verschieben hat nur 25 mögliche Schlüssel. Wer sie alle durchprobiert, liest jede Karte. (Das heißt Brute Force: einfach alles ausprobieren.)',
      talk: [['R', 'Der Küster sagt, jemand war im Glockenturm!'], ['L', 'Hab den Kahn gerade noch rausgeholt. Unser Verschieben ist zu einfach.'], ['R', 'Dann ein gemischtes Alphabet: Jeder Buchstabe bekommt einen eigenen Ersatz, kreuz und quer. Das sind mehr Schlüssel, als es Sandkörner gibt.']],
      async run() {
        setHint('Otto und Bruno schreiben sich Postkarten. Jede geht durch deine Hände.'); say('Lies mit.');
        await msg('L', wordsHTML('LIEBER BRUNO, OMAS ENKEL FRAGT IM DORF NACH DEM BLAUEN KAHN. ICH TRAUE DER POST NICHT MEHR.'), { cls: 'pc' });
        await msg('R', wordsHTML('LIEBER OTTO, DANN SCHREIBEN WIR VERSCHOBEN: JEDER BUCHSTABE RUECKT EIN PAAR STELLEN WEITER. WIE WEIT, WEISST DU JA.'), { cls: 'pc' });
        setHint('Ab jetzt verschieben sie. Wie weit, schreibt keiner.');
        const P = 'LIEBER BRUNO, DER KAHN STEHT JETZT IM GLOCKENTURM DER KIRCHE. DA GEHT NIEMAND HOCH.', K = 7;
        const b = await msg('L', mono(caesar(P, K)), { cls: 'pc', hold: 1 });
        setHint('Die Karte liegt bei dir. Dreh die Buchstaben zurück, bis du lesen kannst.');
        let n = 0;
        while (n !== K) {
          const k = await pick(`Zurückgedreht um <b>${n}</b> ${n === 1 ? 'Stelle' : 'Stellen'}. Es gibt nur 25 Möglichkeiten.`, [{ k: 'm', h: '◀ eine weniger', c: 'soft' }, { k: 'p', h: 'eine mehr ▶', c: 'main' }]);
          n = (n + (k === 'p' ? 1 : 25)) % 26; b.set(mono(caesar(P, K - n)));
          if (n && n !== K) setHint(n < 4 ? 'Noch Salat. Weiter drehen.' : 'Noch nichts? Dreh weiter. Irgendwann muss es passen.');
        }
        say(''); b.set(wordsHTML(P)); b.flash(); b.tag(`um ${K} zurückgedreht: lesbar!`, 'ok'); toast('Lesbar!');
        await sleep(500);
        await clue('Wo ist der Kahn? Tippe das gelbe Wort an.', ['GLOCKENTURM', 'KIRCHE'], 'GLOCKENTURM', { KIRCHE: 'Genauer: Wo in der Kirche?' });
        setSlot('hide', 'Glockenturm');
        await deliver(b, 300);
        setHint('Bruno antwortet. Du kennst die 7 jetzt.');
        const R = 'GUT. NACH OSTERN SUCHE ICH EINEN KAEUFER.';
        const r = await msg('R', mono(caesar(R, K)), { cls: 'pc', read: 0 });
        await sleep(300); await roll(r, caesar(R, K), R, 'back'); r.set(wordsHTML(R)); r.flash(); r.tag('mit 7 zurückgedreht', 'ok'); await sleep(readT(r));
        return 'Du steigst mit Oma Hilde in den Glockenturm. Da steht er, der blaue Kahn! Doch bevor ihr den Pfarrer holt, ist Otto schneller.';
      },
    },
    {
      t: 'Häufigkeit', goal: '<b>Oma:</b> Wo ist der Kahn jetzt?',
      lesson: 'Ein gemischtes Alphabet hat riesig viele Schlüssel. Aber jeder Buchstabe hat immer denselben Ersatz: Wie oft er vorkommt und in welchen Wortmustern, verrät ihn. (Häufigkeitsanalyse, bekannt seit über 1000 Jahren.)',
      talk: [['L', 'Meine Schwester sagt, jemand hat in der Scheune geschnüffelt!'], ['R', 'Das E ist immer derselbe Buchstabe. Daran hat er uns erkannt.'], ['L', 'Dann nehmen wir ein Schlüsselwort. Der erste Buchstabe rückt so weit, wie der erste Buchstabe des Worts sagt, der zweite wie der zweite, und so weiter.'], ['R', 'Dann ist E jedes Mal etwas anderes. Zählen nützt ihm nichts mehr.']],
      async run() {
        const P1 = 'LIEBER OTTO, WO STEHT DER KAHN JETZT?';
        const P2 = 'LIEBER BRUNO, DER KAHN STEHT IN DER SCHEUNE MEINER SCHWESTER, HINTER DEN STROHBALLEN. DORT SUCHT IHN KEINER.';
        const K = new Set<string>(); let T = '';
        const sub = (P: string) => '<span class="mono">' + P.split(/(\s+)/).map((w) => /^\s*$/.test(w) ? w : `<span class="sw${norm(w) === T ? ' tw' : ''}">${[...w].map((c) => /[A-Z]/.test(c) ? (K.has(c) ? `<b>${c.toLowerCase()}</b>` : subE(c)) : esc(c)).join('')}</span>`).join('') + '</span>';
        setHint('Neu: ein gemischtes Alphabet. Durchprobieren geht nicht mehr.'); say('Lies mit.');
        const b1 = await msg('R', sub(P1), { cls: 'pc' });
        const b2 = await msg('L', sub(P2), { cls: 'pc', hold: 1 });
        const re = () => { b1.set(sub(P1)); b2.set(sub(P2)); };
        setHint('Jeder Buchstabe hat einen festen Ersatz. Fang mit dem häufigsten an.');
        const cnt: Record<string, number> = {}; for (const c of (P1 + P2).replace(/[^A-Z]/g, '')) cnt[c] = (cnt[c] || 0) + 1;
        const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 5), mx = top[0]![1];
        const bars = top.slice().sort((a, b) => subE(a[0]).localeCompare(subE(b[0]))).map(([p, n]) => ({ k: 'f:' + p, c: 'bar', h: `<i style="height:${Math.round(n / mx * 38) + 6}px"></i><b>${subE(p)}</b><small>${n}×</small>` }));
        for (;;) {
          const k = await pick('So oft kommen diese Geheimbuchstaben vor. Im Deutschen ist <b>E</b> der häufigste Buchstabe. Welcher steht hier für E?', bars);
          if (k === 'f:E') break; shakeK(k); const p = k.slice(2); setHint(`${subE(p)} kommt nur ${cnt[p]}-mal vor. E ist der häufigste.`);
        }
        K.add('E'); re(); b2.flash(); toast('Alle E aufgedeckt!');
        T = 'DER'; re();
        setHint('Jetzt die kurzen Wörter. Das markierte steht gleich dreimal da.');
        for (;;) {
          const k = await pick('Drei Buchstaben, in der Mitte ein E, dreimal auf den Karten. Welches Wort ist das?', ['DEN', 'WER', 'DER', 'DEM'].map((w) => ({ k: 'g:' + w, h: w })));
          if (k === 'g:DER') break; shakeK(k); const w = k.slice(2); setHint(w === 'DEN' ? 'DEN steht auch auf der Karte: weiter hinten, mit einem anderen letzten Zeichen. Das markierte ist ein anderes Wort.' : w === 'WER' ? 'WER passt ins Muster. Aber was steht dreimal in zwei kurzen Karten? Das häufigste Wort im Deutschen.' : 'DEM passt ins Muster. Aber was steht dreimal in zwei kurzen Karten? Das häufigste Wort im Deutschen.');
        }
        for (const c of 'DR') K.add(c); T = 'IN'; re(); b2.flash(); toast('d und r stehen jetzt überall!');
        setHint('Noch ein kurzes Wort: zwei Buchstaben, kein E.');
        for (;;) {
          const k = await pick('Welches Zweierwort ist markiert? (»… steht ?? der Scheune …«)', ['AN', 'ES', 'IN', 'UM'].map((w) => ({ k: 'g:' + w, h: w })));
          if (k === 'g:IN') break; shakeK(k); const w = k.slice(2); setHint(w === 'ES' ? 'E hat schon sein Zeichen. Hier steht keins.' : w === 'AN' ? 'Möglich. Aber dann hieße das Wort am Ende »a?n«. Gibt es nicht.' : '»um der« klingt falsch. Und »u?n« am Ende gibt es nicht.');
        }
        for (const c of 'IN') K.add(c); T = 'IHN'; re(); b2.flash();
        setHint('Jetzt steht am Ende »i?n«.');
        for (;;) {
          const k = await pick('Welches Wort ist das?', ['IHR', 'INN', 'IHN'].map((w) => ({ k: 'g:' + w, h: w })));
          if (k === 'g:IHN') break; shakeK(k); const w = k.slice(2); setHint(w === 'IHR' ? 'Das r ist schon aufgedeckt. Hier steht es nicht.' : 'Das n ist schon aufgedeckt. In der Mitte steht ein anderes Zeichen.');
        }
        K.add('H'); T = 'SCHEUNE'; re(); b2.flash();
        setHint('Jetzt das lange Wort. Was fehlt, ergänzt du wie beim Galgenmännchen.');
        for (;;) {
          const k = await pick('Welches Wort passt auf das markierte?', ['SCHUPPEN', 'KELLER', 'SCHEUNE', 'GARAGE'].map((w) => ({ k: 'g:' + w, h: w })));
          if (k === 'g:SCHEUNE') break; shakeK(k); const w = k.slice(2); setHint(w.length !== 7 ? `${w} hat ${w.length} Buchstaben. Das markierte Wort hat 7.` : 'Zähl nach.');
        }
        for (const c of 'SCU') K.add(c); T = ''; re(); b2.flash();
        setHint('Den Rest errätst du jetzt leicht …'); say('');
        for (const c of Object.keys(cnt).sort((a, b) => cnt[b]! - cnt[a]!)) if (!K.has(c)) { K.add(c); re(); await sleep(110); }
        b1.set(wordsHTML(P1)); b2.set(wordsHTML(P2)); b2.tag('ganz geknackt', 'ok');
        await clue('Wo steht der Kahn? Tippe das gelbe Wort an.', ['SCHEUNE', 'SCHWESTER', 'STROHBALLEN'], 'SCHEUNE', { SCHWESTER: 'Bei der Schwester, ja. Aber wo genau?', STROHBALLEN: 'Hinter den Strohballen, ja. Aber wo liegen die?' });
        setSlot('hide', 'Scheune');
        await deliver(b2, 300);
        const R = 'GUT. DER KAEUFER MELDET SICH NACH OSTERN.';
        const r = await msg('R', sub(R), { cls: 'pc', read: 0 });
        await sleep(500); r.set(wordsHTML(R)); r.flash(); r.tag('mit deinem Alphabet gelesen', 'ok'); await sleep(readT(r));
        return 'Oma Hildes Freundin wohnt neben der Scheune. Sie schaut nach: Der Kahn ist da! Doch am nächsten Morgen ist er weg.';
      },
    },
    {
      t: 'Die Anrede', goal: '<b>Oma:</b> Wohin hat Otto den Kahn gebracht?',
      lesson: 'Feste Floskeln verraten den Schlüssel: Wer weiß, was an einer Stelle steht, rechnet ihn einfach aus. (Bekannter Klartext. So wurde auch die Enigma geknackt: Jeden Morgen kam ein »Wetterbericht«.)',
      talk: [['R', 'Am Bootshaus waren Leute! Er kennt das Schlüsselwort.'], ['L', 'Keine Anrede mehr. Und jede Woche ein neues Wort.'], ['R', 'Und wie sagen wir uns das neue Wort, ohne es zu schreiben?'], ['L', 'Ganz einfach: Das Wort ist immer der Wochentag, an dem die Karte gestempelt wird. Darauf kommt keiner.']],
      async run() {
        const KEY = 'UHR';
        const P1 = 'LIEBER OTTO, HAST DU IHN SCHON WEGGEBRACHT?';
        const P2 = 'LIEBER BRUNO, JA. ER LIEGT IM BOOTSHAUS AM SEE, UNTER DER GRAUEN PLANE.';
        setHint('Neu: ein Schlüsselwort. Jeder Buchstabe rückt anders weit.'); say('Lies mit.');
        const b1 = await msg('R', mono(vig(P1, KEY)), { cls: 'pc' });
        const b2 = await msg('L', mono(vig(P2, KEY)), { cls: 'pc', hold: 1 });
        setHint('Zählen hilft nicht mehr. Aber: Wie fing bisher jede Karte an?');
        const C = vig(P2, KEY).replace(/[^A-Z]/g, '');
        for (;;) {
          const k = await pick('Was steht vermutlich am Anfang dieser Karte?', [{ k: 'c:HALLO BRUNO', h: 'HALLO BRUNO' }, { k: 'c:LIEBER BRUNO', h: 'LIEBER BRUNO' }, { k: 'c:DER KAHN', h: 'DER KAHN' }]);
          const g = k.slice(2).replace(/[^A-Z]/g, ''), d = [...g].map((c, i) => AZ[(C.charCodeAt(i) - c.charCodeAt(0) + 26) % 26]).join('');
          const ok = k === 'c:LIEBER BRUNO';
          const dd = ok ? d.match(/.{1,3}/g)!.map((x, i) => `<b class="rep${i % 2}">${x}</b>`).join('') : esc(d);
          b2.tag(`<div class="ruler"><small>Karte</small><span>${C.slice(0, g.length)}</span><small>vermutet</small><span>${g}</span><small>Abstand</small><span>${dd}</span></div>`, '');
          if (ok) break;
          shakeK(k); setHint('Der Abstand ist Salat, kein Muster. Die Vermutung stimmt nicht.');
        }
        setHint('Der Abstand wiederholt sich: U H R, U H R … Das Schlüsselwort ist UHR!');
        await pick('Gefunden: <b>UHR</b>', [{ k: 'open', h: 'Karte mit UHR öffnen', c: 'main' }]);
        say(''); await roll(b2, vig(P2, KEY), P2, 'back'); b2.set(wordsHTML(P2)); b2.flash(); b2.tag('mit UHR geöffnet', 'ok');
        await sleep(300); await roll(b1, vig(P1, KEY), P1, 'back'); b1.set(wordsHTML(P1)); b1.flash(); b1.tag('auch Brunos Karte: mit UHR geöffnet', 'ok');
        await sleep(600);
        await clue('Wo ist der Kahn jetzt? Tippe das gelbe Wort an.', ['BOOTSHAUS', 'SEE', 'PLANE'], 'BOOTSHAUS', { SEE: 'Am See, ja. Aber wo da?', PLANE: 'Unter der Plane, ja. Aber wo liegt die?' });
        setSlot('hide', 'Bootshaus');
        await deliver(b2, 800);
        return 'Ihr radelt zum Bootshaus am See. Unter der grauen Plane: nur ein Abdruck im Staub. Otto war schneller.';
      },
    },
    {
      t: 'Der Stempel', goal: '<b>Oma:</b> Wo hängt mein Kahn jetzt?',
      lesson: 'Ein Schlüssel, den jeder von außen ablesen kann, ist kein Schlüssel. Das Verfahren darf jeder kennen. Der Schlüssel muss zufällig sein und darf nur bei den beiden liegen.',
      talk: [['L', 'Der Wirt sagt, Hilde war im Saal!'], ['R', 'Schluss mit Postkarten. Am Stammtisch würfeln wir ein langes Schlüsselwort aus. Das geht nie durch die Post.'], ['L', 'Und ab jetzt nur noch Briefe, im Umschlag. Dann sieht keiner mehr was.']],
      async run() {
        const P1 = 'WO HAST DU IHN HINGEBRACHT?', K1 = 'DIENSTAG';
        const P2 = 'ER HAENGT IM GASTHAUS LINDE, IM SAAL UEBER DEM KLAVIER. ZWISCHEN DEN HIRSCHBILDERN FAELLT ER NICHT AUF.', K2 = 'MITTWOCH';
        setHint('Keine Anrede mehr. Und jede Woche ein neues Schlüsselwort.'); say('Lies mit.');
        const b1 = await msg('R', stamp('DI', '14.04.') + mono(vig(P1, K1)), { cls: 'pc' });
        const b2 = await msg('L', stamp('MI', '15.04.') + mono(vig(P2, K2)), { cls: 'pc', hold: 1 });
        setHint('Otto sagte: Das Wort steht auf jeder Karte. Darauf kommt keiner …');
        const no: Record<string, string> = { KIRCHDORF: 'Der Ort steht auf jeder Karte gleich. Das Wort soll aber wechseln.', DIENSTAG: 'Dienstag steht auf Brunos Karte. Schau auf Ottos Stempel.', OSTERN: 'Ostern steht nirgends drauf.' };
        for (;;) {
          const k = await pick('Welches Schlüsselwort probierst du an Ottos Karte?', ['KIRCHDORF', 'DIENSTAG', 'OSTERN', 'MITTWOCH'].map((w) => ({ k: 'k:' + w, h: w })));
          const w = k.slice(2); if (w === K2) break;
          await roll(b2, vig(P2, K2), vig(vig(P2, K2), w, -1), 'back', { pre: stamp('MI', '15.04.') });
          shakeK(k); b2.set(stamp('MI', '15.04.') + mono(vig(vig(P2, K2), w, -1))); b2.tag(`mit ${w}: nur Salat`, 'bad'); setHint(no[w]);
          await sleep(1300); b2.set(stamp('MI', '15.04.') + mono(vig(P2, K2))); b2.tag('');
        }
        say(''); await roll(b2, vig(P2, K2), P2, 'back', { pre: stamp('MI', '15.04.') }); b2.set(stamp('MI', '15.04.') + wordsHTML(P2)); b2.flash(); b2.tag('mit MITTWOCH geöffnet', 'ok');
        await sleep(300); await roll(b1, vig(P1, K1), P1, 'back', { pre: stamp('DI', '14.04.') }); b1.set(stamp('DI', '14.04.') + wordsHTML(P1)); b1.flash(); b1.tag('Brunos Karte: mit DIENSTAG geöffnet', 'ok');
        await sleep(600);
        await clue('Wo hängt der Kahn? Tippe das gelbe Wort an.', ['GASTHAUS', 'LINDE', 'SAAL', 'KLAVIER'], ['LINDE', 'GASTHAUS'], { SAAL: 'Welcher Saal?', KLAVIER: 'Über dem Klavier, ja. Aber wo steht das?' });
        setSlot('hide', 'Gasthaus Linde');
        await deliver(b2, 800);
        return 'Im Saal der Linde hängt der blaue Kahn zwischen zwölf Hirschen. Aber der Wirt ist Ottos Schwager. Als ihr mit der Polizei wiederkommt, ist die Wand leer.';
      },
    },
    {
      t: 'Umschläge', goal: '<b>Oma:</b> Wem verkauft er ihn? Und wie kommt der Kahn dahin?',
      lesson: 'Verschlüsselung versteckt den Inhalt. Wer wem schreibt, wann, wie oft und wie viel, bleibt sichtbar. Oft verrät das genug. (Das nennt man Metadaten.)',
      talk: [['L', 'Woher wusste Hilde das? Unsere Briefe kann keiner lesen!'], ['R', 'Musste sie auch nicht. Auf dem Paket stand alles drauf.']],
      async run() {
        setHint('Jetzt Briefe im Umschlag, mit einem Schlüssel vom Stammtisch. Lesen kannst du nichts mehr.'); say('Sieh dir die Umschläge an.');
        await msg('L', envl('Bruno', 'Otto', 'Brief', '20 g'), { who: 'Brief' });
        setHint('Aber die Umschläge siehst du.');
        await msg('L', envl('Auktionshaus Kessler, Hamburg', 'Otto', 'Brief', '20 g'), { to: 'X', who: 'Brief nach Hamburg' });
        await msg('X', envl('Otto', 'Auktionshaus Kessler, Hamburg', 'großer Umschlag, Aufdruck »Katalog«', '300 g'), { to: 'L', who: 'Brief aus Hamburg' });
        await msg('R', envl('Otto', 'Bruno', 'Brief', '20 g'), { who: 'Brief' });
        await msg('L', envl('Auktionshaus Kessler, Hamburg', 'Otto', 'Brief, Einschreiben', '20 g'), { to: 'X', who: 'Brief nach Hamburg' });
        setHint('Mit wem schreibt Otto auf einmal so oft?');
        for (;;) {
          const k = await pick('Wem will Otto den Kahn verkaufen?', [{ k: 'b', h: 'Bruno' }, { k: 'p', h: 'dem Pfarrer' }, { k: 'k', h: 'Auktionshaus Kessler' }]);
          if (k === 'k') break; shakeK(k); setHint(k === 'b' ? 'Bruno ist sein Komplize. Wem schreibt Otto neuerdings?' : 'Dem Pfarrer schreibt Otto gar nicht.');
        }
        setSlot('buyer', 'Auktionshaus Kessler');
        setHint('Montag. Otto gibt drei Pakete auf. Sie liegen bei dir.'); say('Die Pakete kommen …');
        const P: [string, string, string][] = [['Bruno', 'Paket, flach, 70 × 90 cm', '4 kg'], ['Auktionshaus Kessler, Hamburg', 'Päckchen, 20 × 15 cm', '300 g'], ['Auktionshaus Kessler, Hamburg', 'Paket, flach, 70 × 90 cm, »Vorsicht Glas«', '4 kg']];
        const bs: Bubble[] = []; for (const [to, w, kg] of P) bs.push(await msg('L', envl(to, 'Otto', w, kg), { to: 'D', who: 'Paket', read: 300 }));
        bs.forEach((b, i) => { b.el.dataset.k = 'p:' + i; b.el.classList.add('tap'); });
        setHint('Welches Paket ist der Kahn? Tippe es an.'); say('Tippe ein Paket an.');
        for (;;) {
          const k = await waitK((k) => k.startsWith('p:')); const i = +k.slice(2); if (i === 2) break;
          shake(bs[i]!.el); setHint(i === 0 ? 'Groß und flach wie ein Bild, ja. Aber wer kauft?' : 'An den Käufer, ja. Aber passt der Kahn da rein?');
        }
        bs.forEach((b) => { b.el.classList.remove('tap'); delete b.el.dataset.k; }); bs[2]!.flash(); bs[2]!.tag('Paketnummer notiert', 'ok'); say('');
        await sleep(900);
        return 'Oma Hilde ruft beim Auktionshaus an und nennt die Paketnummer. Das Auktionshaus fragt nach der Herkunft und holt die Polizei. Der blaue Kahn hängt wieder über Omas Sofa. (Im Paket an Bruno war nur ein leerer Rahmen, zur Ablenkung.)';
      },
    },
  ],
};
