/** Story "Die Übergabe" (der Originalfall, Teil 2), ported from prototypes/mitm/geschichten.html (Geschichte 6). */
import { G, ICON, RM, bubble, deliver, esc, fail, msg, pick, rec, redraw, say, setHint, setSlot, shakeK, sleep, sys, toast, wordsHTML, type Story } from './engine.ts';
import { editMsg, km, mbody, mono, pwKey, rend, ringH, sh, sm, type KeyV } from './maske-shared.ts';
import { roll } from './roll.ts';

// ---------------- Die Übergabe ----------------
const lockH = (who: 'D' | 'L' | 'R', open: number, nr?: number) => `<span class="lk ${who}">${open ? ICON.open : ICON.lock}<b>${{ D: 'dein', L: 'Fuchs’', R: 'Rabes' }[who]} Schloss${nr ? ' Nr. ' + nr : ''}</b>${open ? ' <small>offen</small>' : ''}</span>`;
const kiste = (inner: string, lock: string) => `<div class="kiste"><span class="kb">Kiste</span>${inner ? `<b class="mono">${inner}</b>` : ''}${lock}</div>`;
const PADS = 10;
const pad = (n: number, txt?: string) => `<span class="pad">${'<i></i>'.repeat(n)}</span>${txt ? ` <span class="padt">${txt}</span>` : ''}`;
const blocks = (s: string) => Math.ceil(s.length / PADS);

export const hand: Story<KeyV> = {
  title: 'Die Übergabe', short: 'Übergabe',
  blurb: 'Die Goldmaske ist gestohlen. Fuchs und Rabe tauschen Schlüssel mit Schlössern und Siegeln. Der Originalfall, Teil 2.',
  intro: `<p>Zwei Wochen später ist die Goldmaske doch weg. Fuchs und Rabe wollen sie übergeben.</p><p>Diesmal sind sie vorsichtig: Siegel unter jeder Nachricht, neue Schlüssel nur noch in verschlossenen Kisten. Ihre Leitung läuft aber noch immer durch deinen Tisch bei der Zentrale.</p><p class="m">Lenk die beiden zur Polizei.</p>`,
  nodes: { L: { n: 'Fuchs', i: 'F' }, R: { n: 'Rabe', i: 'R' }, D: 'Leitung' },
  init: () => ({ keys: [], ms: [], F: '?', R: '?', lf: '?', lr: '?', mk: '?', wa: '?', wo: '?' }),
  strip: (V) => { const si = G.si; return sm(si === 1 ? [['lr', 'Rabes Schloss'], ['lf', 'Fuchs sieht']] : si === 3 ? [['mk', 'Maske?'], ['wa', 'Wächter?'], ['wo', 'Wo?']] : si === 2 ? [['R', 'Rabe glaubt'], ['F', 'Fuchs glaubt']] : [['F', 'Fuchs glaubt'], ['R', 'Rabe glaubt']]) + ringH(V); },
  stages: [
    {
      t: 'Das offene Schloss', goal: '<b>Zentrale:</b> Die Polizei steht an Halle 8. <b>Fuchs</b> soll mit der Maske zu <b>Halle 8</b> kommen.',
      lesson: 'Ein offenes Schloss zeigt nicht, wem es gehört. Wer in der Mitte sitzt, schiebt sein eigenes unter und packt danach um. Dagegen hilft nur, das Schloss auf anderem Weg zu vergleichen. (So funktioniert ein Mann-in-der-Mitte beim Schlüsseltausch.)',
      talk: [['L', 'An Halle 8 stand die Polizei! Ich bin gerade so entkommen, mit der Maske.'], ['R', 'Halle 8? Ich schrieb Halle 7. In dein Schloss!'], ['L', 'Das war nicht mein Schloss. Jemand hat seins untergeschoben.'], ['R', 'Dann bekommt jedes Schloss eine Nummer. Bevor wir reden, prüfen wir die Nummer.']],
      async run(V) {
        sys('Fuchs schickt Rabe ein <b>offenes</b> Vorhängeschloss. Rabe legt den neuen Schlüssel in eine Kiste und drückt das Schloss zu. Öffnen kann es dann nur, wer den Schlüssel zum Schloss hat.', { ev: 1 });
        const o = await msg('L', lockH('L', 1), { hold: 1, fast: 1, who: 'Fuchs → Rabe' });
        setHint('Zudrücken kann jeder. Öffnen nur, wem das Schloss gehört. Und es sieht aus wie jedes andere.');
        let k = await pick('Fuchs’ offenes Schloss …', [{ k: 'pass', h: 'durchlassen ▶', c: 'soft' }, { k: 'swap', h: 'behalten und Rabe <b>dein</b> offenes Schloss schicken', c: 'soft' }], { col: 1 });
        say('');
        if (k === 'pass') {
          await deliver(o, 200);
          const bx = await msg('R', kiste('', lockH('L', 0)), { hold: 1, who: 'Rabe → Fuchs' }); bx.tag('Mit Fuchs’ Schloss zu. Dein Schlüssel passt nicht.', 'bad'); await sleep(1400);
          fail('Die Kiste bleibt zu', 'Rabe hat das Schloss zugedrückt, das bei ihm ankam: das von Fuchs. Schick Rabe dein eigenes Schloss. Dann kommt die Kiste mit deinem Schloss zurück.');
        }
        o.set(lockH('D', 1)); o.tag('Fuchs’ Schloss bleibt bei dir. Rabe bekommt deins.', 'd'); await sleep(RM ? 100 : 600);
        await deliver(o, 200);
        const bx = await msg('R', kiste('', lockH('D', 0)), { hold: 1, who: 'Rabe → Fuchs' });
        setHint('Rabe hat den neuen Schlüssel eingepackt. In dein Schloss.');
        await pick('Die Kiste ist mit deinem Schloss zu.', [{ k: 'open', h: `${ICON.key} mit deinem Schlüssel öffnen`, c: 'main' }]);
        bx.set(kiste('NEUER SCHLÜSSEL: 23', lockH('D', 1))); V.keys.push(23); redraw(); toast('Schlüssel 23!');
        setHint('Jetzt hast du den Schlüssel. Aber Fuchs muss die Kiste auch aufbekommen.');
        for (;;) {
          k = await pick('Die Kiste geht weiter an Fuchs …', [{ k: 'mine', h: 'mit deinem Schloss zudrücken ▶', c: 'soft' }, { k: 'his', h: 'mit Fuchs’ Schloss zudrücken ▶', c: 'soft' }], { col: 1 });
          if (k === 'his') break;
          say(''); bx.set(kiste('', lockH('D', 0))); await deliver(bx, 300);
          await msg('L', wordsHTML('DAS IST NICHT MEIN SCHLOSS. DAS KRIEG ICH NICHT AUF!'), { read: 700 });
          fail('Fuchs bekommt die Kiste nicht auf', 'Fuchs hat nur den Schlüssel zu seinem eigenen Schloss. Du hast sein offenes Schloss noch: Drück damit zu.');
        }
        say(''); bx.set(kiste('', lockH('L', 0))); bx.tag('mit Fuchs’ Schloss zu', 'd'); await deliver(bx, 300);
        sys('Fuchs öffnet die Kiste. Neuer Schlüssel: 23. Ab jetzt mit Siegel.', { ev: 1 }); await sleep(900);
        const m = await km('R', 'ICH WARTE MIT DEM WAGEN AM HAFEN, HALLE SIEBEN.', 23, { seal: 1, hold: 1 });
        setSlot('R', 'Halle 7');
        setHint('Mit Schlüssel 23 liest du mit. Und das Siegel rechnest du gleich neu.');
        await editMsg(m, { alts: { SIEBEN: ['ACHT', 'NEUN'] }, auto: 1, no: 'Tippe die Halle an.', check: (p) => p.includes('ACHT') ? null : 'Fuchs soll zu Halle 8.' });
        await deliver(m.b, 300); setSlot('F', 'Halle 8');
        await km('L', 'VERSTANDEN. ICH BRINGE DIE MASKE.', 23, { seal: 1 });
        return 'Rabe hat den Schlüssel in dein Schloss gepackt. Fuchs bekam ihn in seinem eigenen. Beide glauben, sie haben unter sich getauscht.';
      },
    },
    {
      t: 'Die Nummer', goal: '<b>Zentrale:</b> Wir warten am Bahnhof. <b>Rabe</b> soll zum <b>Bahnhof</b> kommen.',
      lesson: 'Eine Nummer, die durch die Leitung des Angreifers geht, prüft nichts: Er fälscht sie gleich mit. Vergleichen muss man auf anderem Weg, Auge in Auge. (Messenger zeigen dafür eine Sicherheitsnummer zum Vergleichen.)',
      talk: [['R', 'Am Bahnhof wartete die Polizei! Dabei stimmte die Nummer.'], ['L', 'Du hast sie mir durch die Leitung geschrieben. Er hat sie gleich mit geändert.'], ['R', 'Dann vergleichen wir sie Auge in Auge. Und behalten den Schlüssel für immer.']],
      async run(V) {
        setSlot('lr', 'Nr. 31');
        sys('Neu: Jedes Schloss trägt eine Nummer. Rabes Schloss hat Nr. 31, deins Nr. 58. Diesmal schickt Rabe sein Schloss.', { ev: 1 });
        const o = await msg('R', lockH('R', 1, 31), { hold: 1, fast: 1, who: 'Rabe → Fuchs' });
        setHint('Wie gestern: Schiebst du dein Schloss unter, steht bei Fuchs eine andere Nummer.');
        const k = await pick('Rabes offenes Schloss …', [{ k: 'pass', h: 'durchlassen ▶', c: 'soft' }, { k: 'swap', h: 'dein Schloss Nr. 58 schicken', c: 'soft' }], { col: 1 });
        say('');
        if (k === 'pass') {
          await deliver(o, 200);
          const bx = await msg('L', kiste('', lockH('R', 0, 31)), { hold: 1, who: 'Fuchs → Rabe' }); bx.tag('Mit Rabes Schloss zu. Dein Schlüssel passt nicht.', 'bad'); await sleep(1400);
          fail('Die Kiste bleibt zu', 'Fuchs hat Rabes Schloss zugedrückt. Schick ihm dein eigenes, wie gestern.');
        }
        o.set(lockH('D', 1, 58)); await sleep(RM ? 80 : 400); await deliver(o, 200); setSlot('lf', 'Nr. 58');
        const bx = await msg('L', kiste('', lockH('D', 0, 58)), { hold: 1, who: 'Fuchs → Rabe' });
        await pick('Fuchs hat den neuen Schlüssel in dein Schloss gepackt.', [{ k: 'open', h: `${ICON.key} öffnen und in Rabes Schloss umpacken ▶`, c: 'main' }]);
        say(''); bx.set(kiste('', lockH('R', 0, 31))); bx.tag('Schlüssel 29 gelesen, mit Rabes Schloss zu', 'd'); V.keys.push(29); redraw(); toast('Schlüssel 29!');
        await deliver(bx, 300);
        const m = await km('R', 'ERST PRUEFEN: MEIN SCHLOSS HAT DIE NUMMER 31. STEHT DIE AUCH AUF DEINEM?', 29, { seal: 1, hold: 1 });
        setHint('Auf dem Schloss bei Fuchs steht aber 58. Was soll er lesen?');
        let p = await editMsg(m, { alts: { '31': ['58', '29'] }, auto: 1, no: 'Tippe die Nummer an.' });
        await deliver(m.b, 300);
        if (!p.includes('58')) {
          await msg('L', wordsHTML(`NEIN! BEI MIR STEHT 58. WER IST DA IN DER LEITUNG?`), { read: 700 });
          fail('Die Nummern passen nicht', 'Fuchs vergleicht die Nummer in der Nachricht mit der auf seinem Schloss: 58. Schreib ihm genau die.');
        }
        const a = await km('L', 'JA, 58. ALLES SICHER. TREFFPUNKT: MUEHLE.', 29, { seal: 1, hold: 1 });
        setSlot('F', 'Mühle');
        setHint('Fuchs antwortet. Rabe soll zum Bahnhof. Und Rabes Schloss hat die 31 …');
        p = await editMsg(a, { alts: { '58': ['31', '29'], MUEHLE: ['BAHNHOF', 'HAFEN', 'WALD'] }, auto: 1, no: 'Tippe die Nummer oder den Ort an.', check: (p) => p.includes('BAHNHOF') ? null : 'Rabe soll zum Bahnhof. Tippe den Ort an.' });
        await deliver(a.b, 300);
        if (!p.includes('31')) {
          await msg('R', wordsHTML('58? MEIN SCHLOSS HAT DIE 31! DA STIMMT WAS NICHT.'), { read: 700 });
          fail('Die Nummern passen nicht', 'Rabe liest die Nummer und vergleicht sie mit seinem Schloss: 31. Jeder muss seine eigene Nummer lesen.');
        }
        setSlot('R', 'Bahnhof');
        await km('R', 'BAHNHOF, GUT. BIS GLEICH.', 29, { seal: 1 });
        return 'Fuchs las 58, Rabe las 31. Jeder seine eigene Nummer, und beide dachten, sie hätten verglichen.';
      },
    },
    {
      t: 'Alte Antworten', goal: '<b>Zentrale:</b> Nicht abbrechen! <b>Rabe</b> soll weitermachen. Dann fassen wir ihn.',
      lesson: 'Ein »Nein.« von letzter Woche ist immer noch echt, mit echtem Siegel. Das Siegel sagt nur, wer es geschrieben hat. Nicht wann und nicht, auf welche Frage. Kurze Antworten passen auf jede neue Frage.',
      talk: [['R', 'Fuchs, wo warst du? Ich stand allein da, mit der Polizei!'], ['L', 'Ich hatte abgesagt. Und du hast »Verstanden.« geschrieben!'], ['R', 'Heute nicht. Das war eine alte Antwort.'], ['L', 'Dann bekommt ab jetzt jede Nachricht eine Nummer, mit im Siegel. Und wir füllen jede auf, bis zum vollen Zehner.']],
      async run() {
        sys('Fuchs und Rabe haben ihre Schlösser Auge in Auge verglichen. Den neuen Schlüssel hast du nicht. Du liest kein Wort mehr. Aber du hast Nachrichten von letzter Woche aufgezeichnet, mit echtem Siegel.', { ev: 1 });
        const q = await km('R', 'MIR WIRD DAS ZU HEISS. SOLLEN WIR ABBRECHEN?', null, { seal: 1, past: 1 });
        q.b.tag('Rabe fragt: Sollen wir abbrechen? (Das hat er vorhin am Telefon angekündigt.)', 'd');
        const a = await km('L', 'JA. LIEBER ABBRECHEN.', null, { seal: 1, hold: 1, fast: 1 });
        a.b.tag('Fuchs antwortet. Lesen kannst du es nicht.', 'd');
        const RC = [['Ja.', 'Fuchs, Antwort auf »Bist du bereit?«', 'L'], ['Nein.', 'Fuchs, Antwort auf »Hast du Angst?«', 'L'], ['Weitermachen!', 'Rabe, Antwort auf »Wird es dir zu heiß?«', 'R'], ['Verstanden.', 'Rabe, Antwort auf »Ich komme später.«', 'R']];
        const recs = (ids: number[]) => ids.map((i) => ({ k: 'r:' + i, h: `<small>${RC[i]![1]}</small>»${RC[i]![0]}« · Siegel ✓`, c: 'soft' }));
        setHint('Was Fuchs schreibt, weißt du nicht. Sicher ist nur, was du selbst schickst.');
        for (;;) {
          const k = await pick('Statt Fuchs’ Antwort schickst du …', [{ k: 'pass', h: 'Fuchs’ Antwort durchlassen ▶', c: 'soft' }, ...recs([0, 1, 2])], { col: 1 });
          if (k === 'r:1') break;
          if (k === 'pass') {
            say(''); await deliver(a.b, 300); await km('R', 'GUT, ALSO ABBRECHEN.', null, { seal: 1, read: 500 });
            fail('Rabe bricht ab', 'Fuchs hatte »Ja, lieber abbrechen« geschrieben. Verlass dich nicht darauf, was Fuchs schreibt. Schick eine alte Antwort, die hier »nicht abbrechen« heißt.');
          }
          shakeK(k); setHint(k === 'r:0' ? 'Rabe fragt: »Sollen wir abbrechen?« Darauf heißt »Ja.«: abbrechen.' : 'Das hat Rabe selbst geschrieben. Eine Antwort von ihm selbst macht ihn stutzig.');
        }
        say(''); a.plain = 'NEIN.'; a.b.set(mbody(a)); a.b.tag('Aufnahme »Nein.« von letzter Woche, echtes Siegel', 'd'); a.b.flash(); await sleep(RM ? 100 : 500);
        await deliver(a.b, 300); setSlot('R', 'weitermachen'); setSlot('F', 'abgesagt');
        const r = await km('R', 'GUT, ALSO WEITERMACHEN. BIS SONNTAG.', null, { seal: 1, hold: 1 });
        r.b.tag('Rabe antwortet. Fuchs hat aber abgesagt …', 'd');
        setHint('Fuchs wartet auf eine Antwort auf seine Absage.');
        for (;;) {
          const k = await pick('Statt Rabes Antwort schickst du …', [{ k: 'pass', h: 'Rabes Antwort durchlassen ▶', c: 'soft' }, ...recs([2, 3])], { col: 1 });
          if (k === 'r:3') break;
          if (k === 'pass') {
            say(''); await deliver(r.b, 300); await km('L', 'WEITERMACHEN? ICH HABE ABGESAGT!', null, { seal: 1, read: 500 });
            fail('Fuchs wird misstrauisch', 'Rabe hat »weitermachen« geschrieben, Fuchs hatte abgesagt. Schick Fuchs eine alte Antwort, die zu einer Absage passt.');
          }
          shakeK(k); setHint('Fuchs hat abgesagt. Ein »Weitermachen!« würde ihn stutzig machen.');
        }
        say(''); r.plain = 'VERSTANDEN.'; r.b.set(mbody(r)); r.b.tag('Aufnahme »Verstanden.« von letzter Woche, echtes Siegel', 'd'); r.b.flash(); await sleep(RM ? 100 : 500);
        await deliver(r.b, 300);
        return 'Rabe kommt am Sonntag. Fuchs glaubt, Rabe hat die Absage verstanden. Jedes Siegel war echt.';
      },
    },
    {
      t: 'Auffüllen', goal: '<b>Zentrale:</b> Hat Fuchs die Maske? Ist der Wächter weg? Und wo treffen sie sich?',
      lesson: 'Verschlüsselung versteckt, was drinsteht, aber nicht, wie lang es ist. Auffüllen bis zum nächsten Zehner macht kurze Antworten gleich lang. Lange bleiben lang. Schutz gibt es erst, wenn jede Nachricht gleich lang ist. (Auffüllen heißt englisch Padding.)',
      talk: [['R', 'Die Polizei wusste, dass die Maske noch im Versteck liegt!'], ['L', 'Er hat die Kästchen gezählt. Kurze Antworten sehen gleich aus, lange nicht.'], ['R', 'Und noch was: Die Polizei hat meine Tasche. Der Schlüssel ist weg.']],
      async run() {
        sys('Neu: Jede Nachricht wird aufgefüllt bis zum nächsten vollen Zehner. Ein Kästchen sind 10 Zeichen. Rabes Fragen kennst du: Er stellt sie jeden Abend gleich.', { ev: 1 });
        const Q: [string, string, string, string[], string][] = [['mk', 'Hast du die Maske?', 'NEIN, SIE LIEGT NOCH IM VERSTECK.', ['JA.', 'NEIN.', 'NEIN, SIE LIEGT NOCH IM VERSTECK.'], 'im Versteck'],
          ['wa', 'Und der Wächter?', 'WEG.', ['WEG.', 'DER SCHLAEFT IMMER UM DREI.', 'JETZT SIND ES ZWEI WAECHTER.'], 'weg'],
          ['wo', 'Wo treffen wir uns?', 'AM BAHNHOF.', ['IM WALD.', 'AM HAFEN.', 'AM BAHNHOF.', 'IN DER MUEHLE.'], 'Bahnhof oder Mühle']];
        for (const [slot, qq, ans, ch, val] of Q) {
          const q = bubble('R', pad(blocks(qq)), {}); q.tag(`Rabe fragt: »${qq}«`, 'd'); await sleep(RM ? 100 : 500);
          const n = blocks(ans);
          const a = await msg('L', pad(n), { hold: 1, fast: 1 }); a.tag('Fuchs antwortet, aufgefüllt', 'd');
          setHint(slot === 'mk' ? 'Lesen kannst du es nicht. Aber zähl die Kästchen.' : 'Und jetzt? Zähl die Kästchen.');
          for (;;) {
            const k = await pick('Welche Antwort hat genau so viele Kästchen?', ch.map((c, i) => ({ k: 'c:' + i, h: `${pad(blocks(c))} <span class="padt">${esc(c)}</span>`, c: 'soft padopt' })), { col: 1 });
            const c = ch[+k.slice(2)]!;
            if (blocks(c) === n) {
              const twins = ch.filter((x) => blocks(x) === n);
              if (twins.length > 1) { setHint(`Gleich viele Kästchen wie ${twins.filter((x) => x !== c).map((x) => '»' + x.replace(/\.$/, '') + '«').join(' und ')}. Was es genau war, verrät das Auffüllen nicht.`); await sleep(1500); }
              break;
            }
            shakeK(k); setHint(`»${c.replace(/\.$/, '')}« wäre ${blocks(c)} Kästchen lang. Fuchs’ Antwort hat ${n}.`);
          }
          say(''); setSlot(slot, val); a.tag(slot === 'wo' ? 'Bahnhof oder Mühle: gleich lang' : `»${ans}«`, 'ok'); await deliver(a, 500);
        }
        sys('Zentrale: Maske im Versteck, Wächter weg. Den Treffpunkt kennen wir nicht genau. Wir warten an beiden Orten.', { ev: 1 }); await sleep(1400);
        return 'Kurze Antworten sahen aufgefüllt gleich aus. Lange blieben lang.';
      },
    },
    {
      t: 'Das Passwort', goal: '<b>Zentrale:</b> Wir warten an der Mühle. <b>Fuchs</b> soll mit der Maske zur <b>Mühle</b> kommen.',
      lesson: 'Ein Schlüssel aus einem Wort, das man erraten kann, ist so schwach wie das Wort. Das Siegel hilft dem Rater sogar: Es sagt ihm, wann er richtig liegt. Und raten kann er in Ruhe, so oft er will.',
      async run(V) {
        V.pw = pwKey('KRONE');
        rec('L', wordsHTML('RABE, HOLEN WIR UNS NÄCHSTE WOCHE DIE KRONE?'), { who: 'Fuchs → Rabe · deine erste Aufnahme, vor drei Monaten' });
        rec('R', wordsHTML('DIE KRONE IST ZU GUT BEWACHT. ICH WILL DIE GOLDMASKE.'), { who: 'Rabe → Fuchs · vor drei Monaten' });
        rec('L', wordsHTML('RABE, DEINEN SCHLÜSSEL HAT DIE POLIZEI. DER NEUE IST EIN PASSWORT: DAS, WAS ICH ALS ERSTES STEHLEN WOLLTE.'), { who: 'Fuchs → Rabe · heute früh' });
        const m = await km('R', 'VERSTANDEN. TREFFEN DANN IM WALD.', V.pw, { seal: 1, hold: 1, fast: 1 });
        setHint('Probier Wörter als Schlüssel aus. Passt das Siegel, hast du das Passwort.');
        const W = ['GOLDMASKE', 'SONNTAG', 'KRONE', 'HAFEN']; const cipher = sh(m.plain, V.pw);
        for (;;) {
          const k = await pick('Welches Wort probierst du?', W.map((w) => ({ k: 'p:' + w, h: w, c: 'soft' })));
          const w = k.slice(2), kw = pwKey(w), dec = sh(cipher, -kw), ok = w === 'KRONE';
          // each try counts every letter back by that word's number, from the cipher; the seal verdict comes after
          await roll(m.b, cipher, dec, 'back', { post: `<div class="sl">Siegel ${m.sv} …</div>` });
          m.b.set(mono(dec) + `<div class="sl ${ok ? 'ok' : 'bad'}">Siegel ${m.sv} ${ok ? '✓ passt' : '✗ passt nicht'}</div>`);
          if (ok) break; shakeK(k);
          setHint(w === 'GOLDMASKE' ? 'Salat, das Siegel passt nicht. Die Goldmaske wollte Rabe. Was wollte Fuchs als Erstes?' : 'Salat, das Siegel passt nicht. Was wollte Fuchs ganz am Anfang stehlen?');
        }
        say(''); V.keys.push(V.pw); redraw(); toast('Passwort: KRONE');
        m.open = true; rend(m); m.b.tag(`${ICON.key} Passwort KRONE`, 'ok'); m.b.flash(); await sleep(700);
        setHint('Jetzt liest du wieder mit. Und Fuchs soll zur Mühle.');
        await editMsg(m, { alts: { WALD: ['MUEHLE', 'HAFEN', 'BAHNHOF'] }, auto: 1, no: 'Tippe den Ort an.', check: (p) => p.includes('MUEHLE') ? null : 'Fuchs soll zur Mühle.' });
        await deliver(m.b, 300); setSlot('F', 'Mühle');
        await km('L', 'GUT. ICH BRINGE DIE MASKE.', V.pw, { seal: 1 });
        sys('Fuchs kommt mit der Goldmaske zur Mühle. Dort wartet die Polizei. Rabe wartet im Wald, bis ihn auch dort die Polizei findet.', { ev: 1 }); await sleep(1600);
        return 'Die Goldmaske kommt zurück ins Museum. Fuchs und Rabe schreiben sich jetzt Briefe, aus dem Gefängnis. Unverschlüsselt.';
      },
    },
  ],
};
