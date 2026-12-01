/** Story "Die Goldmaske" (der Originalfall, Teil 1), ported from prototypes/mitm/geschichten.html (Geschichte 5). */
import { $$, G, ICON, RM, clue, deliver, fail, msg, pick, rec, say, setHint, setSlot, shake, sleep, sys, wordsHTML, type Bubble, type Story } from './engine.ts';
import { TE, TR, editMsg, km, mono, offerKey, rewrite, ringH, sealOf, sm, untilKey, type KeyV } from './maske-shared.ts';
import { roll, type RollMode } from './roll.ts';

// how each trick turns the letters when you read with it (roll())
const TRM: Record<string, RollMode> = { rev: 'swap', atb: 'flip', p1: 'back' };
const NUDGE = 'Sie schreiben weiter, aber ohne Schlüssel liest du nur Salat. Tippe oben den lila Schlüssel an.';

interface MaskV extends KeyV { tricks: string[] }

// ---------------- Die Goldmaske ----------------
export const mask: Story<MaskV> = {
  title: 'Die Goldmaske', short: 'Goldmaske',
  blurb: 'Zwei Diebe planen einen Museumscoup. Sie verschlüsseln immer besser, und du knackst es immer wieder. Der Originalfall, Teil 1.',
  intro: `<p>Fuchs und Rabe planen einen Einbruch ins Stadtmuseum. Sie schreiben sich Nachrichten, und jede läuft durch deine Leitung.</p><p>Du arbeitest für die <b>Zentrale</b> der Polizei. Sie stellt Wachen auf, sobald du etwas herausfindest. Das merken die beiden und schützen sich Stück für Stück besser.</p><p class="m">Finde heraus, was sie vorhaben. Später lenkst du sie in die Falle.</p>`,
  nodes: { L: { n: 'Fuchs', i: 'F' }, R: { n: 'Rabe', i: 'R' }, D: 'Leitung' },
  init: (si) => ({ keys: si >= 2 ? [3, 11, 4] : [], tricks: [], ms: [], was: si > 0 ? 'Goldmaske' : '?', wie: '?', wann: '?', wo: '?', F: '?', R: '?' }),
  strip: (V) => { const si = G.si; return sm(si === 0 ? [['was', 'Was?'], ['wie', 'Wie rein?']] : si === 1 ? [['wann', 'Wann?'], ['wo', 'Treffpunkt danach?']] : [['F', 'Fuchs glaubt'], ['R', 'Rabe glaubt']]) + ringH(V); },
  stages: [
    {
      t: 'Geheimschrift', goal: '<b>Zentrale:</b> Was wollen die beiden stehlen? Und wie kommen sie ins Museum?',
      lesson: 'Ein geheimer Trick schützt nur, bis ihn einer durchschaut. Dann ist alles offen, auch die alten Nachrichten. Und einen neuen Trick erfindet man nicht jeden Tag. Darum: Das Verfahren darf jeder kennen, geheim bleibt nur ein Schlüssel, den man leicht wechselt. (In echt heißt das Kerckhoffs-Prinzip.)',
      talk: [['R', 'Im Keller ist plötzlich ein zweiter Alarm. Er hat auch den neuen Trick geknackt!'], ['L', 'So viele Tricks gibt es eben nicht.'], ['R', 'Dann ein Verfahren, das ruhig jeder kennen darf: Jeder Buchstabe rückt ein paar Stellen weiter.'], ['L', 'Wie viele Stellen, ist der Schlüssel. Den wechseln wir, so oft wir wollen.']],
      async run(V) {
        rec('L', wordsHTML('RABE, HOLEN WIR UNS NÄCHSTE WOCHE DIE KRONE?'));
        rec('R', wordsHTML('DIE KRONE IST ZU GUT BEWACHT. ICH WILL DIE GOLDMASKE.'));
        await clue('Noch schreiben sie offen. Was wollen sie stehlen?', ['KRONE', 'GOLDMASKE'], 'GOLDMASKE', { KRONE: 'Fuchs fragt nur. Rabe will etwas anderes.' });
        setSlot('was', 'Goldmaske');
        sys('Die Zentrale stellt einen Wächter neben die Goldmaske.', { ev: 1 }); await sleep(700);
        await msg('R', wordsHTML('SEIT HEUTE STEHT EIN WÄCHTER AN DER GOLDMASKE. HÖRT UNS JEMAND ZU?'), { read: 1300 });
        await msg('L', wordsHTML('AB JETZT GEHEIMSCHRIFT. ICH KENNE EINEN TRICK, DEN ERRÄT KEINER.'), { read: 900 });
        interface TM { plain: string; tr: string; b: Bubble }
        const tm = async (from: string, plain: string, tr: string): Promise<TM> => {
          const m = { plain, tr } as TM; m.b = await msg(from, mono(TE[tr]!(plain)), { read: 350, fast: 1 });
          if (V.tricks.includes(tr)) { await roll(m.b, TE[tr]!(plain), plain, TRM[tr]!); m.b.set(wordsHTML(plain)); m.b.tag(`mit »${TR[tr]!.n}« gelesen`, 'd'); await sleep(500 + 15 * plain.length); }
          else m.b.tag(`${ICON.lock} Geheimschrift`); return m;
        };
        const crack = async (ms: TM[], right: string) => {
          setHint(V.tricks.length ? 'Neue Geheimschrift! Der alte Trick passt nicht. Welcher ist es diesmal?' : 'Geheimschrift. Probier einen Trick aus: Welcher macht daraus Wörter?');
          for (;;) {
            const k = await pick('Probier einen Trick:', Object.keys(TR).map((t) => ({ k: 't:' + t, h: TR[t]!.n + (V.tricks.includes(t) ? ' <small>der alte Trick</small>' : ''), c: 'soft' })), { col: 1 });
            const t = k.slice(2); say('');
            // the trick works on both messages at once; a wrong one ends in salad, then they go back to the cipher
            await Promise.all(ms.map((m) => { const c = TE[m.tr]!(m.plain); return roll(m.b, c, TR[t]!.d(c), TRM[t]!); }));
            if (t === right) break;
            for (const m of ms) m.b.set(mono(TR[t]!.d(TE[m.tr]!(m.plain))));
            for (const m of ms) shake(m.b.el);
            setHint(V.tricks.includes(t) ? `»${TR[t]!.n}« war der alte Trick. Sie haben einen neuen.` : 'Nur Salat. Probier einen anderen Trick.');
            await sleep(1100); for (const m of ms) m.b.set(mono(TE[m.tr]!(m.plain)));
          }
          V.tricks.push(right);
          for (const m of ms) { m.b.set(wordsHTML(m.plain)); m.b.tag(`geknackt: ${TR[right]!.n}`, 'ok'); m.b.flash(); }
          await sleep(500);
        };
        const a = await tm('L', 'RABE, WIE KOMMEN WIR INS MUSEUM? DURCH DEN KELLER?', 'rev');
        const b = await tm('R', 'IM KELLER IST EIN ALARM. WIR STEIGEN UEBER DAS DACH EIN.', 'rev');
        await crack([a, b], 'rev');
        await clue('Wie wollen sie ins Museum?', ['KELLER', 'DACH'], 'DACH', { KELLER: 'Im Keller ist ein Alarm. Lies Rabes Antwort.' });
        setSlot('wie', 'Dach');
        sys('Die Zentrale stellt einen Wächter aufs Dach.', { ev: 1 }); await sleep(700);
        await tm('R', 'AUF DEM DACH STEHT JETZT EIN WAECHTER. KENNT JEMAND DEINEN TRICK?', 'rev');
        await tm('L', 'MIST. HEUTE ABEND ZEIGE ICH DIR EINEN NEUEN.', 'rev');
        const e = await tm('L', 'NEUER TRICK. AUFS DACH KOENNEN WIR NICHT MEHR. UND JETZT?', 'atb');
        const f = await tm('R', 'DOCH DURCH DEN KELLER. DEN ALARM SCHALTE ICH AB.', 'atb');
        await crack([e, f], 'atb');
        for (const w of $$('#gs-log .w.hit')) w.classList.remove('hit');
        await clue('Und jetzt? Wie wollen sie rein?', ['KELLER', 'DACH'], 'KELLER', { DACH: 'Aufs Dach können sie nicht mehr. Lies die neuen Nachrichten.' });
        setSlot('wie', 'Keller');
        return 'Die Zentrale baut im Keller einen zweiten Alarm ein. Beide Tricks hast du durchschaut.';
      },
    },
    {
      t: 'Schlüsselkette', goal: '<b>Zentrale:</b> Wann schlagen sie zu? Und wo treffen sie sich nach dem Coup?',
      lesson: 'Ein Schlüssel, der offen durch die Leitung geht, schützt nichts. Und jeder neue Schlüssel kam verschlüsselt mit dem alten. Wer ein Glied der Kette hat, bekommt alle folgenden, und liest damit auch alles, was er vorher aufgezeichnet hat.',
      talk: [['R', 'Am Hafen wimmelt es von Polizei! Woher wissen die das?'], ['L', 'Unsere Schlüssel liefen alle durch die Leitung. Einer hat mitgelesen.'], ['R', 'Egal. Ein Schlüssel nützt ihm nichts, wenn er nicht weiß, wohin die Maske geht.']],
      async run() {
        await km('L', 'WANN SCHLAGEN WIR ZU?', 3, { past: 1 });
        rec('R', wordsHTML('ICH SEHE NUR BUCHSTABENSALAT. WELCHER SCHLÜSSEL?'));
        await msg('L', wordsHTML('DREI. JEDER BUCHSTABE RÜCKT DREI WEITER.'), { fast: 1, read: 150 });
        // the talk goes on while the key waits untapped (offerKey); untilKey stops before what needs the opened text
        void offerKey('DREI', 'Neu: Jeder Buchstabe rückt ein paar Stellen weiter. Wie viele, ist der Schlüssel. Und Fuchs schickt ihn offen mit!');
        await km('R', 'AM FREITAG NACH MITTERNACHT?', 3);
        await km('L', 'NEIN, FREITAG IST DER WAECHTER DA. LIEBER SONNTAG.', 3);
        await untilKey(NUDGE);
        await clue('Wann schlagen sie zu?', ['FREITAG', 'SONNTAG'], 'SONNTAG', { FREITAG: 'Am Freitag ist der Wächter da. Lies Fuchs’ Antwort.' });
        setSlot('wann', 'Sonntag');
        await km('R', 'DU HAST DEN SCHLUESSEL OFFEN GESCHICKT! NEUE SCHLUESSEL NUR NOCH VERSCHLUESSELT.', 3);
        await km('L', 'GUT. NEUER SCHLUESSEL: ELF. DER ALTE IST VERBRANNT.', 3);
        void offerKey('ELF', 'Der neue Schlüssel kam verschlüsselt. Aber mit dem alten, und den hast du.');
        await km('R', 'WO TREFFEN WIR UNS NACH DEM COUP?', 11);
        await km('L', 'IN DER ALTEN MUEHLE.', 11);
        await km('R', 'DIE MUEHLE IST ZU NAH AM MUSEUM. MEIN NEUER SCHLUESSEL: VIER.', 11);
        await untilKey(NUDGE); // the next key is inside a message locked with this one
        void offerKey('VIER', 'Schon wieder ein neuer Schlüssel, verschlüsselt mit dem vorigen.');
        await km('R', 'TREFFEN AM HAFEN, HALLE SIEBEN.', 4);
        await km('L', 'HAFEN, GUT. JETZT KANN UNS KEINER MEHR FOLGEN.', 4);
        await untilKey(NUDGE);
        await clue('Wo treffen sie sich nach dem Coup?', ['MUEHLE', 'HAFEN'], 'HAFEN', { MUEHLE: 'Die Mühle ist Rabe zu nah am Museum. Lies weiter.' });
        setSlot('wo', 'Hafen');
        return 'Drei Schlüssel, eine Kette: Der erste kam offen, jeder weitere im vorigen versteckt.';
      },
    },
    {
      t: 'Fälschen', goal: '<b>Zentrale:</b> Die Polizei wartet am Hafen. <b>Rabe</b> soll die Maske zum <b>Hafen</b> bringen.',
      lesson: 'Verschlüsselt heißt nicht unverändert. Mit dem Schlüssel baust du eine Fälschung, die genauso echt aussieht. Und jeder der beiden liest nur seine Hälfte des Gesprächs.',
      talk: [['R', 'Wieso Bahnhof? Du hast Hafen geschrieben!'], ['L', 'Hab ich nicht! Hast du dich verlesen?'], ['R', 'Ich lese, was ankommt. Komisch.']],
      async run() {
        await km('R', 'WOHIN BRINGE ICH DIE MASKE NACH DEM COUP?', 4, { past: 1 });
        const m = await km('L', 'ERST ZUM BAHNHOF, INS SCHLIESSFACH.', 4, { hold: 1, fast: 1 });
        setSlot('F', 'Bahnhof');
        setHint('Du hast Schlüssel 4. Ändere die Nachricht, bevor sie bei Rabe ankommt.');
        await editMsg(m, { alts: { BAHNHOF: ['HAFEN', 'WALD', 'MUEHLE'] }, no: 'Rabe soll zum Hafen. Tippe den Ort an.', check: (p) => p.includes('HAFEN') ? null : 'Rabe soll zum Hafen. Tippe oben den Ort an.' });
        await deliver(m.b, 300); setSlot('R', 'Hafen');
        const r = await km('R', 'ALLES KLAR. ICH BRINGE SIE ZUM HAFEN.', 4, { hold: 1 });
        setHint('Rabe antwortet. Aber Fuchs hat »Bahnhof« geschrieben. Was liest er gleich?');
        const p = await editMsg(r, { alts: { HAFEN: ['BAHNHOF', 'WALD', 'MUEHLE'] }, no: 'Tippe den Ort an.' });
        await deliver(r.b, 300);
        if (!p.includes('BAHNHOF')) {
          await msg('L', wordsHTML('HAFEN? ICH SCHRIEB BAHNHOF! WAS IST DA LOS?'), { read: 700 });
          fail('Fuchs wird misstrauisch', 'Fuchs hat »Bahnhof« geschrieben. Liest er etwas anderes, merkt er die Fälschung. Gib jedem, was er erwartet: Rabe den Hafen, Fuchs seinen Bahnhof.');
        }
        await km('L', 'GUT. BIS SONNTAG!', 4);
        return 'Rabe glaubt »Hafen«, Fuchs glaubt »Bahnhof«. Beide Nachrichten sahen echt aus.';
      },
    },
    {
      t: 'Erfinden', goal: '<b>Zentrale:</b> Wir warten im Wald. <b>Rabe</b> soll die Maske in den <b>Wald</b> bringen.',
      lesson: 'Mit dem Schlüssel änderst du nicht nur Wörter. Du schreibst ganze Nachrichten in fremdem Namen. Wer verschlüsselt, ist damit noch lange nicht der, der er zu sein scheint.',
      talk: [['R', 'Im Wald wartete die Polizei! Du hast doch Wald geschrieben.'], ['L', 'Ich habe gar nichts geschrieben. Jemand schreibt in meinem Namen!'], ['R', 'Dann bekommt ab jetzt jede Nachricht ein Siegel.']],
      async run() {
        await km('R', 'WOHIN MIT DER MASKE, WENN WIR SIE HABEN?', 4, { past: 1 });
        const m = await km('L', 'WEISS ICH NOCH NICHT. ICH MELDE MICH MORGEN.', 4, { hold: 1, fast: 1 });
        setSlot('F', 'morgen');
        setHint('Fuchs nennt keinen Ort, den du tauschen könntest. Aber du hast seinen Schlüssel.');
        for (;;) {
          const k = await pick('Fuchs’ Nachricht …', [{ k: 'pass', h: 'durchlassen ▶', c: 'soft' }, { k: 'new', h: 'ganz neu schreiben, als Fuchs ✎', c: 'soft' }], { col: 1 });
          if (k === 'new') break;
          say(''); await deliver(m.b, 300); setSlot('R', 'wartet');
          await km('R', 'GUT, ICH WARTE.', 4, { read: 600 });
          fail('Rabe wartet', 'Fuchs hat keinen Ort genannt. Schreib Rabe selbst einen, als wärst du Fuchs. Mit Schlüssel 4 sieht das echt aus.');
        }
        await rewrite(m, 'Du schreibst als Fuchs:', ['Bring sie zur Mühle.', 'Bring sie in den Wald.', 'Bring sie zum Bahnhof.'], 1, { 0: 'An der Mühle wartet keiner. Die Polizei ist im Wald.', 2: 'Am Bahnhof wartet keiner. Die Polizei ist im Wald.' });
        await deliver(m.b, 300); setSlot('R', 'Wald');
        const r = await km('R', 'WALD, GUT. ICH BRINGE SIE HEUTE NACHT HIN.', 4, { hold: 1 });
        setHint('Rabe antwortet. Aber Fuchs hat gar keinen Ort geschrieben …');
        for (;;) {
          const k = await pick('Rabes Antwort …', [{ k: 'pass', h: 'durchlassen ▶', c: 'soft' }, { k: 'new', h: 'ganz neu schreiben, als Rabe ✎', c: 'soft' }], { col: 1 });
          if (k === 'new') break;
          say(''); await deliver(r.b, 300);
          await msg('L', wordsHTML('WALD? ICH HABE DIR KEINEN ORT GESCHRIEBEN!'), { read: 700 });
          fail('Fuchs wird misstrauisch', 'Fuchs hat nichts vom Wald geschrieben. Gib ihm eine Antwort, die zu seiner Nachricht passt: Er meldet sich morgen.');
        }
        await rewrite(r, 'Du schreibst als Rabe:', ['Bahnhof, gut.', 'Gut, ich warte.'], 1, { 0: 'Fuchs hat keinen Ort genannt. Ein Ort würde ihn stutzig machen.' });
        await deliver(r.b, 300);
        await km('L', 'GUTE NACHT.', 4);
        return 'Rabe glaubt, Fuchs will die Maske im Wald. Fuchs glaubt, Rabe wartet. Beide Nachrichten hast du geschrieben.';
      },
    },
    {
      t: 'Siegel', goal: '<b>Zentrale:</b> Wir brauchen eine Stunde mehr. <b>Rabe</b> soll erst um <b>drei</b> kommen.',
      lesson: 'Ein Siegel aus Text und Schlüssel verrät jede Änderung. Aber nur, wenn der Fälscher den Schlüssel nicht hat. Deiner kam durch die Leitung. (In echt heißt so ein Siegel MAC.)',
      talk: [['L', 'Du kamst um drei? Ich schrieb zwei!'], ['R', 'Aber das Siegel stimmte doch.'], ['L', 'Dann hat er unseren Schlüssel. Die ganze Kette lief durch die Leitung.'], ['L', 'Ab jetzt nur noch ein Schlüssel auf Papier, Auge in Auge übergeben. Der geht nie durch die Leitung.']],
      async run() {
        await km('L', 'AB JETZT KOMMT UNTER JEDE NACHRICHT EIN SIEGEL. ES WIRD AUS TEXT UND SCHLUESSEL BERECHNET.', 4, { seal: 1, past: 1 });
        await km('R', 'GUT. UM WIEVIEL UHR GEHT ES AM SONNTAG LOS?', 4, { seal: 1, past: 1 });
        const m = await km('L', 'UM ZWEI UHR NACHTS.', 4, { seal: 1, hold: 1, fast: 1 });
        setSlot('F', 'zwei Uhr');
        setHint('Neu: das Siegel. Rabes Gerät rechnet es aus Text und Schlüssel nach. Ändere die Uhrzeit.');
        await editMsg(m, {
          alts: { ZWEI: ['DREI', 'VIER'] }, no: 'Tippe die Uhrzeit an.', extra: [{ k: 'reseal', h: `${ICON.key} Siegel neu rechnen, mit Schlüssel 4`, c: 'soft' }],
          check: (p) => p.includes('DREI') ? null : 'Rabe soll um drei kommen. Tippe die Uhrzeit an.',
        });
        await deliver(m.b, 300);
        if (sealOf(m.plain, 4) !== m.sv) {
          await msg('R', wordsHTML('DAS SIEGEL PASST NICHT! WER SCHREIBT DA?'), { read: 700 });
          fail('Das Siegel verrät dich', 'Rabes Gerät rechnet das Siegel aus Text und Schlüssel nach. Den Schlüssel hast du auch: Rechne das Siegel nach dem Ändern neu.');
        }
        setSlot('R', 'drei Uhr');
        await km('R', 'SIEGEL STIMMT. BIS DANN.', 4, { seal: 1 });
        sys('Sonntag, zwei Uhr. Die Polizei ist im Museum. Um drei kommt Rabe allein, sieht das Blaulicht und rennt davon.', { ev: 1 }); await sleep(1600);
        return 'Die Goldmaske bleibt im Museum. Vorerst. Das Siegel hat gestimmt, denn du hattest den Schlüssel.';
      },
    },
  ],
};
