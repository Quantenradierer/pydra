/** Story "Das Losungswort" (sich ausweisen), ported from prototypes/mitm/geschichten.html (Geschichte 3). */
import { ICON, blink, bubble, clue, deliver, env, envAt, envTo, fail, msg, pick, rec, say, setHint, setSlot, shakeK, sleep, sys, toast, wordsHTML, type Bubble, type MsgOpts, type Story } from './engine.ts';

// ================= Geschichte 3: Das Losungswort (sich ausweisen) =================
const dots = (n: number) => '●'.repeat(n) + '○'.repeat(5 - n);
// you speak: the bubble starts at the ferry and flies to the gate (or to Veit)
async function mine(html: string, o: { to?: string; who?: string; read?: number } = {}): Promise<Bubble> {
  const to = o.to || 'R';
  const b = bubble('D', html, { who: o.who || 'Hans → Torwache', to, cls: 'me' });
  env.innerHTML = ICON.env; env.className = 'show D'; envAt('D'); await envTo(to, 480); blink(to); env.className = '';
  await sleep(o.read ?? 650); return b;
}
const ask = (t: string, o: MsgOpts = {}) => msg('R', t, { to: 'D', who: 'Torwache → Hans', ...o });
const book = (rows: string[][]) => `<div class="nb"><div class="nbh">Dein Notizbuch</div>${rows.map(([a, b, c]) => `<div><small>${c || ''}</small><b>${a}</b><span>→</span><b>${b}</b></div>`).join('')}</div>`;

interface LosV { know: string; inside: number }

export const los: Story<LosV> = {
  title: 'Das Losungswort', short: 'Losung',
  blurb: 'Raubritter Kuno hat die Stadtkasse. Du bringst die Stadtwache über den Fluss und an seinem Torwächter vorbei.',
  intro: `<p>Raubritter Kuno hat die Stadtkasse von Mühlbach geraubt und in seine Burg am Fluss geschafft.</p><p>Du bist die Fährfrau. Wer zur Burg will, fährt mit deiner Fähre und muss am Tor sagen, wer er ist. Du hörst jedes Wort.</p><p class="m">Bring fünf Leute der Stadtwache in die Burg, einen pro Nacht.</p>`,
  nodes: { L: { n: 'Veit', i: 'V' }, R: { n: 'Torwache', i: 'W' }, D: 'Fähre' },
  init: (si) => ({ know: '?', inside: si }),
  strip: (V) => `<div class="slots"><div class="slot${V.know !== '?' ? ' ok' : ''}" data-s="know"><small>Du weißt</small><b>${V.know}</b></div><div class="slot${V.inside ? ' ok' : ''}" data-s="inside"><small>Stadtwache in der Burg</small><b>${dots(V.inside)}</b></div></div>`,
  stages: [
    {
      t: 'Die Losung', goal: '<b>Hauptmann:</b> Bring Hans durchs Tor. Er trägt den Kittel eines Boten.',
      lesson: 'Eine Losung, die laut gerufen wird, hört jeder, der danebensteht. Und morgen gilt sie genauso. Ein festes Passwort ist nur so geheim wie der Weg, den es nimmt.',
      talk: [['R', 'Heute Nacht war ein Fremder im Hof. Er kannte die Losung!'], ['L', 'Dann hat einer zugehört. Ab jetzt ruft keiner mehr die Losung.'], ['R', 'Sondern?'], ['L', 'Du rufst eine Zahl. Ich rechne mit Kunos Geheimzahl und rufe das Ergebnis. Die Geheimzahl selbst sagt keiner laut.']],
      async run() {
        setHint('Gestern Nacht, am Tor. Hör zu.');
        sys('Gestern Nacht hast du Kunos Boten Veit übergesetzt. Am Tor hast du gehört:', { ev: 1 });
        await sleep(700);
        rec('R', wordsHTML('HALT! WER DA? DIE LOSUNG!'), { who: 'Torwache → Veit, gestern' });
        await sleep(800);
        rec('L', wordsHTML('VEIT, KUNOS BOTE. DIE LOSUNG IST EISVOGEL.'), { who: 'Veit → Torwache, gestern' });
        await clue('Veit hat die Losung verraten. Tippe sie an, dann merkst du sie dir.', ['VEIT', 'KUNOS', 'BOTE', 'EISVOGEL'], 'EISVOGEL',
          { VEIT: 'Das ist sein Name. Die Losung sagt er danach.', KUNOS: 'Kuno ist sein Herr. Die Losung sagt er danach.', BOTE: 'Das ist sein Beruf. Die Losung sagt er danach.' });
        setSlot('know', 'Losung: EISVOGEL');
        await sleep(350);
        rec('R', wordsHTML('EISVOGEL. STIMMT. TRITT EIN.'), { who: 'Torwache → Veit, gestern' });
        await sleep(1100);
        sys('Heute Nacht steigt Hans von der Stadtwache auf deine Fähre, im Kittel eines Boten.', { ev: 1 });
        await sleep(1000);
        const q = await ask(wordsHTML('HALT! WER DA? DIE LOSUNG!'), { who: 'Torwache → Hans', hold: 1 });
        setHint('Hans flüstert: »Was soll ich rufen?«');
        for (;;) {
          const k = await pick('Hans ruft:', [{ k: 'c:name', h: '»Hans, Stadtwache!«', c: 'soft' }, { k: 'c:veit', h: '»Veit, Kunos Bote!«', c: 'soft' }, { k: 'c:los', h: '»EISVOGEL!«', c: 'soft' }], { col: 1 });
          if (k === 'c:los') break; shakeK(k);
          setHint(k === 'c:name' ? 'Dann ist Hans gleich wieder draußen, oder schlimmer. Die Wache will die Losung.' : 'Den Namen glaubt die Wache nur mit der Losung. Die kennst du doch.');
        }
        say(''); setHint(''); await deliver(q, 0);
        await mine(wordsHTML('EISVOGEL!'));
        await ask(wordsHTML('STIMMT. TRITT EIN.'), { read: 500 });
        setSlot('inside', 1); toast('Hans ist drin!');
        return 'Hans versteckt sich im Stall. Eine Losung, und schon ist er drin.';
      },
    },
    {
      t: 'Die Rechnung', goal: '<b>Hauptmann:</b> Heute bringst du Grete durchs Tor.',
      lesson: 'Die Zahl der Wache wechselt jede Nacht. Aber aus Frage und Antwort rechnet jeder Zuhörer die Geheimzahl zurück. Eine gute Antwort darf nichts über das Geheimnis verraten.',
      talk: [['R', 'Schon wieder ein Fremder im Hof!'], ['L', 'Plus sieben war zu leicht. Kuno hat jetzt ein Losungsbuch: Zu jedem Fragewort gehört ein Antwortwort.'], ['R', 'Und die passen nicht zusammen?'], ['L', 'Kein bisschen. Da rechnet keiner was zurück.']],
      async run() {
        const eq = (d: string, a: string, b: string, cls = '') => `<div class="eq ${cls}"><small>${d}</small><span>${a}</span><span>+</span><span class="gz">?</span><span>=</span><b>${b}</b></div>`;
        const nb = sys(`<div class="nb"><div class="nbh">Dein Notizbuch: Was am Tor gerufen wurde</div>${eq('Montag', 'Wache: 4', 'Veit: 11')}${eq('Dienstag', 'Wache: 9', 'Veit: 16')}${eq('Heute', 'Wache: 6', 'Grete: ?', 'now')}</div><small class="m">Die Wache ruft eine Zahl. Veit zählt Kunos Geheimzahl dazu und ruft das Ergebnis.</small>`);
        const q = await ask('ZAHL: <b>6</b>', { who: 'Torwache → Grete', hold: 1, fast: 1 });
        setHint('Grete flüstert: »Was soll ich rufen?« Schau ins Notizbuch.');
        for (;;) {
          const k = await pick('Grete ruft:', [11, 12, 13, 16].map((n) => ({ k: 'n:' + n, h: String(n), c: 'soft cell' })), { cls: 'grid' });
          const n = +k.slice(2); if (n === 13) break; shakeK(k);
          setHint(n === 11 ? '11 rief Veit am Montag, auf die 4. Heute ruft die Wache 6.' : n === 16 ? '16 gehörte zur 9 am Dienstag. Heute ruft die Wache 6.' : '4 + ? = 11. Die Geheimzahl ist 7. Und 6 + 7?');
        }
        for (const g of nb.querySelectorAll('.gz')) { g.textContent = '7'; g.classList.add('hitn'); }
        nb.querySelector('.now b')!.textContent = 'Grete: 13';
        say(''); setHint(''); await deliver(q, 0);
        await mine('<b>13</b>', { who: 'Grete → Torwache' });
        await ask('STIMMT. TRITT EIN.', { who: 'Torwache → Grete', read: 500 });
        setSlot('know', 'Geheimzahl: +7'); setSlot('inside', 2); toast('Grete ist drin!');
        return 'Die Geheimzahl hat nie einer laut gesagt. Du hast sie aus zwei Nächten zurückgerechnet: 11 − 4 = 7.';
      },
    },
    {
      t: 'Das Losungsbuch', goal: '<b>Hauptmann:</b> Heute bringst du Jakob durchs Tor.',
      lesson: 'Ein Losungsbuch mit wenigen Fragen ist schnell abgeschrieben. Wer lange genug mitschreibt, wartet einfach auf eine Frage, die er kennt. Jede Frage darf nur ein einziges Mal vorkommen.',
      talk: [['R', 'Der Fremde kannte die Antwort auf SALZ!'], ['L', 'Er hat mitgeschrieben. Ab jetzt kommt keine Frage zweimal.'], ['L', 'Kuno hat mir eine Drehscheibe gegeben. Du rufst eine Nummer, die es noch nie gab. Ich drehe die Scheibe und lese die Antwort ab.'], ['R', 'Ohne Scheibe kann also keiner antworten. Auch nicht, wer alles mitschreibt.']],
      async run() {
        const NB = [['MOND', 'KESSEL'], ['BRUNNEN', 'HABICHT'], ['EICHE', 'LATERNE'], ['SALZ', 'GLOCKE'], ['ROSS', 'NEBEL']] as const;
        setHint('Neu: Kunos Losungsbuch. Zu jedem Fragewort gehört ein Antwortwort, ohne Rechnung.');
        sys(book(NB.map(([a, b]) => [a, b])) + '<small class="m">Eine Woche lang am Tor mitgeschrieben.</small>');
        sys('Jakob von der Stadtwache steigt auf deine Fähre. Es ist windig.', { ev: 1 });
        const QS = ['WOLKE', 'SALZ', 'FEUER', 'MOND']; let qi = 0, again = 0;
        for (;;) {
          const Q = QS[qi]!; const known = NB.find((r) => r[0] === Q);
          await ask(`${qi ? 'DANN EINE ANDERE: ' : ''}LOSUNGSBUCH: <b>${Q}</b>?`, { who: 'Torwache → Jakob', fast: !qi, read: qi ? undefined : 400 });
          if (!qi) setHint('Steht die Frage in deinem Notizbuch? Wenn nicht: Der Wind ist laut …');
          const k = await pick('Was ruft Jakob?', [...NB.map(([, b]) => ({ k: 'a:' + b, h: b as string })), { k: 're', h: '»Wie bitte? Der Wind!«', c: 'soft' }]);
          say('');
          if (k === 're') {
            again++; await mine('WIE BITTE? DER WIND!', { who: 'Jakob → Torwache' });
            if (again >= 3) { await ask('DREIMAL WIE BITTE? WACHE!', { who: 'Torwache → Jakob' }); fail('Die Wache wird misstrauisch', 'Dreimal »Wie bitte?« ist zu oft. Frag nur nach, solange die Frage nicht im Notizbuch steht.'); }
            qi = Math.min(qi + 1, QS.length - 1); continue;
          }
          const a = k.slice(2); await mine(a + '!', { who: 'Jakob → Torwache' });
          if (!known || known[1] !== a) {
            await ask('FALSCH! WACHE!', { who: 'Torwache → Jakob', read: 600 });
            fail('Alarm am Tor', known ? `Auf ${Q} gehört ${known[1]}. Schau ins Notizbuch.` : `${Q} steht nicht in deinem Notizbuch. Da hilft nur raten. Lass die Wache lieber eine andere Frage stellen.`);
          }
          break;
        }
        await ask('STIMMT. TRITT EIN.', { who: 'Torwache → Jakob', read: 500 });
        setSlot('know', '5 von 12 Fragen'); setSlot('inside', 3); toast('Jakob ist drin!');
        return 'Zwölf Fragen hat das Buch. Fünf hattest du. Du musstest nur warten, bis eine davon kam.';
      },
    },
    {
      t: 'Weiterreichen', goal: '<b>Hauptmann:</b> Heute bringst du Mia durchs Tor.',
      lesson: 'Frage und Antwort beweisen nur: Irgendwo gibt es einen, der die Antwort kennt. Nicht, dass er vor dem Tor steht. Und Veit hat nie geprüft, wer ihn fragt. (Der Trick heißt Relay: Weiterreichen.)',
      talk: [['R', 'Mia hat ewig gebraucht für die Antwort. Und eine Stunde später stand Veit selbst vor dem Tor!'], ['L', 'Einer trägt meine Antworten hin und her. Ab jetzt drehst du eine Sanduhr um, wenn du fragst. Wer nicht antwortet, bevor der Sand durch ist, bleibt draußen.'], ['R', 'Bis zum anderen Ufer und zurück schafft das keiner.']],
      async run() {
        setHint('Neu: Jede Nacht eine neue Nummer. Die Antwort kennt nur Veits Drehscheibe.');
        sys(book([['NUMMER 37', '804', 'gestern']]) + '<small class="m">Die Wache rief eine Nummer, Veit drehte an seiner Scheibe und rief die Antwort.</small>');
        sys('Heute Nacht, dichter Nebel. Mia steht schon am Tor. Veit wartet am anderen Ufer am Steg, du bist mit der Fähre dazwischen.', { ev: 1 });
        const q = await ask('NUMMER <b>38</b>?', { who: 'Torwache → Mia', hold: 1, fast: 1 });
        setHint('Mia hat keine Scheibe. Was jetzt?');
        let k: string;
        for (;;) {
          k = await pick('Was tust du?', [{ k: 'old', h: 'Mia ruft 804, die Antwort von gestern', c: 'soft' }, { k: 'guess', h: 'Mia soll raten', c: 'soft' }, { k: 'veit', h: 'Mia hält hin, du fährst zu Veit', c: 'soft' }], { col: 1 });
          if (k === 'veit') break;
          say(''); await deliver(q, 0);
          if (k === 'old') {
            await mine('<b>804</b>!', { who: 'Mia → Torwache' }); await ask('804 WAR GESTERN! WACHE!', { who: 'Torwache → Mia', read: 500 });
            fail('Alarm am Tor', '804 gehörte zu Nummer 37. Heute ist es 38, und die Antwort darauf kennt nur Veits Scheibe. Wer hat die Scheibe?');
          }
          await mine('ÄH … 500?', { who: 'Mia → Torwache' }); await ask('FALSCH! WACHE!', { who: 'Torwache → Mia', read: 500 });
          fail('Alarm am Tor', 'Tausend Möglichkeiten, Mia hatte keine Chance. Wer kennt die Antwort? Und wer ist mit der Fähre gleich bei ihm?');
        }
        say(''); q.el.classList.remove('cur'); env.className = '';
        await mine('MOMENT! MIR IST DIE LATERNE AUSGEGANGEN …', { who: 'Mia → Torwache', read: 400 });
        sys('Du stakst zum anderen Ufer. Veit sieht im Nebel kaum die eigene Hand.', { ev: 1 }); await sleep(900);
        setHint('Veit gibt seine Antwort nur der Wache. Aber sehen kann er im Nebel niemanden.');
        for (;;) {
          k = await pick('Wie bringst du Veit zum Antworten?', [{ k: 'ask', h: '»Veit, was ist die Antwort auf 38?«', c: 'soft' }, { k: 'call', h: 'Wie die Wache rufen: »NUMMER 38?«', c: 'soft' }], { col: 1 });
          say('');
          if (k === 'call') break;
          await mine('VEIT, WAS IST DIE ANTWORT AUF 38?', { to: 'L', who: 'Du → Veit' });
          await msg('L', 'WAS GEHT DICH DAS AN, FÄHRFRAU?', { to: 'D', who: 'Veit → dir', read: 500 });
          fail('Veit wird misstrauisch', 'Der Fährfrau verrät Veit nichts. Aber er antwortet jedem, der wie die Wache fragt. Und im Nebel sieht er nicht, wer ruft.');
        }
        await mine('NUMMER <b>38</b>?', { to: 'L', who: 'Du, mit Wachenstimme → Veit' });
        sys('Veit dreht an seiner Scheibe.', { ev: 1 }); await sleep(700);
        await msg('L', '<b>271</b>.', { to: 'D', who: 'Veit → »Wache«', read: 500 });
        setSlot('know', 'Nummer 38: 271');
        sys('Veit wartet am Steg auf »Tritt ein«. Du stakst leise zurück zum Tor.', { ev: 1 }); await sleep(1200);
        await mine('<b>271</b>!', { who: 'Mia → Torwache' });
        await ask('STIMMT. TRITT EIN.', { who: 'Torwache → Mia', read: 500 });
        setSlot('inside', 4); toast('Mia ist drin!');
        return 'Mia kennt keine Scheibe und keine Geheimzahl. Sie hat nur gesagt, was Veit gesagt hat.';
      },
    },
    {
      t: 'Die Sanduhr', goal: '<b>Hauptmann:</b> Heute bringst du Paul durchs Tor. Dann holen wir die Kasse.',
      lesson: 'Eine Prüffrage muss neu sein und darf sich nicht vorhersagen lassen. Wer die nächste Frage kennt, holt sich die Antwort vorher ab. Dann hilft auch keine Sanduhr. (In echt nimmt man dafür eine Zufallszahl, die es nur einmal gibt.)',
      talk: [['R', 'Paul hat sofort geantwortet. Schneller als jeder Fährmann!'], ['L', 'Und mich hat im Nebel einer nach Nummer 42 gefragt. Ich dachte, das warst du.'], ['R', 'Ich hab doch einfach weitergezählt. 39, 40, 41, 42 …'], ['L', 'Weitergezählt. Dann wusste er die Nummer ja schon vorher.']],
      async run() {
        sys(book([['NUMMER 38', '271', 'Freitag'], ['NUMMER 39', '233', 'Samstag'], ['NUMMER 40', '871', 'Sonntag'], ['NUMMER 41', '064', 'Montag']]));
        sys('Dienstag, früher Abend. Wieder Nebel. Veit sitzt allein auf deiner Fähre. Paul geht erst später zum Tor.', { ev: 1 });
        setHint('Neu: Die Wache dreht eine Sanduhr um. Für den Weg zu Veit reicht der Sand nicht. Frag ihn also jetzt, wie die Wache. Aber welche Nummer kommt heute dran?');
        const N = await pick('Du rufst mit Wachenstimme: »NUMMER …?«', [39, 41, 42, 50].map((n) => ({ k: 'n:' + n, h: 'NUMMER ' + n, c: 'soft' })));
        const num = +N.slice(2), ANS: Record<number, string> = { 39: '233', 41: '064', 42: '458', 50: '912' };
        say(''); await mine(`NUMMER <b>${num}</b>?`, { to: 'L', who: 'Du (als Wache) → Veit' });
        sys('Veit dreht an seiner Scheibe.', { ev: 1 }); await sleep(700);
        await msg('L', `<b>${ANS[num]}</b>.`, { to: 'D', who: 'Veit → »Wache«', read: 500 });
        setSlot('know', `Nummer ${num}: ${ANS[num]}`);
        sys('Du setzt Veit im Nebel am falschen Steg ab. Bis er den Weg findet, ist es Morgen. Dann bringst du Paul zum Tor.', { ev: 1 }); await sleep(1500);
        const q = await ask('NUMMER <b>42</b>? <span class="sand">⧗</span> DER SAND LÄUFT!', { who: 'Torwache → Paul', hold: 1, read: 0 });
        setHint('Die Sanduhr läuft. Was ruft Paul?');
        const ch = ['233', '871', '064', num === 39 || num === 41 ? '615' : ANS[num]!];
        const k = await pick('Was ruft Paul?', [...ch.sort().map((x) => ({ k: 'a:' + x, h: x, c: 'soft' })), { k: 'stall', h: '»Moment …«', c: 'soft' }, { k: 'row', h: 'Zu Veit fahren', c: 'soft' }]);
        say(''); await deliver(q, 0);
        if (k === 'row') {
          sys('Du stakst los. Auf halbem Weg ist der Sand durch.', { ev: 1 }); await sleep(900); await ask('ZU SPÄT! WACHE!', { who: 'Torwache → Paul', read: 500 });
          fail('Der Sand ist durch', 'Hin und her dauert zu lange. Die Antwort musst du schon haben, wenn die Wache fragt.');
        }
        if (k === 'stall') {
          await mine('MOMENT …', { who: 'Paul → Torwache' }); await ask('DER SAND IST DURCH. WACHE!', { who: 'Torwache → Paul', read: 500 });
          fail('Der Sand ist durch', 'Hinhalten geht nicht mehr. Die Antwort musst du schon haben, wenn die Wache fragt.');
        }
        const a = k.slice(2); await mine(`<b>${a}</b>!`, { who: 'Paul → Torwache' });
        if (num !== 42 || a !== ANS[42]) {
          await ask('FALSCH! WACHE!', { who: 'Torwache → Paul', read: 500 });
          fail('Alarm am Tor', num !== 42 ? 'Die Wache zählt weiter: 38, 39, 40, 41 … Welche Nummer kommt heute dran? Frag Veit genau die.' : 'Das war die Antwort auf eine andere Nummer.');
        }
        await ask('STIMMT. TRITT EIN.', { who: 'Torwache → Paul', read: 500 });
        setSlot('inside', 5); toast('Alle fünf sind drin!');
        return 'Um Mitternacht öffnen Hans, Grete, Jakob, Mia und Paul das Tor von innen. Die Stadtkasse fährt mit deiner Fähre nach Mühlbach zurück. Kuno sitzt im Turm und wundert sich.';
      },
    },
  ],
};
