/**
 * The seven Geschichten doors (prototypes/mitm/geschichten.html). Each door's one play step opens its story
 * full screen, as `?s=<id>` did: the story's intro card ("Los geht’s"), then stage 1.
 */
import type { Door, PlayStep } from '../door.ts';
import { fullscreenGame } from '../stage.ts';
import { mountGeschichte, type Story } from './engine.ts';
import { anz } from './anz.ts';
import { fass } from './fass.ts';
import { hand } from './hand.ts';
import { los } from './los.ts';
import { mask } from './mask.ts';
import { post } from './post.ts';
import { turm } from './turm.ts';

function play<V>(id: string, story: Story<V>, title: string): PlayStep {
  return {
    kind: 'play',
    title,
    mount: (ctx) => fullscreenGame(ctx, 'advent-geschichten', (stage) => mountGeschichte(stage, id, story as Story<unknown>)),
  };
}

export const postDoor: Door = {
  id: 'PK',
  title: 'Die Postkarten',
  story: [
    'Kirchdorf, ein Dorf mit einer Kirche, einem Gasthaus und einem Briefträger: dir. Jeden Morgen fährst du mit dem Rad die Post aus.',
    'Oma Hilde erzählt dir von früher. Vor vierzig Jahren verschwand ihr liebstes Bild. Sie weiß auch, wer es war. Nur beweisen konnte sie es nie.',
    'Seit ein paar Tagen gehen seltsame Karten durch deine Tasche. Lauter Buchstabensalat. Zeit, genauer hinzusehen.',
  ],
  steps: [play('post', post, 'Die Postkarten')],
  today: {
    question: 'Otto und Bruno schrieben zum Schluss in Umschlägen, die keiner öffnen konnte. Verraten hat sie, was außen drauf stand. Wo ist das heute genauso?',
    answers: [
      { text: 'Beim Chatten: Die Nachricht ist verschlüsselt, aber wer wem wann schreibt, sieht der Anbieter.', correct: true },
      { text: 'Beim Taschenrechner: Er zeigt jede Rechnung offen an.', reply: 'Der Taschenrechner schickt nichts weg. Es geht um Nachrichten, die unterwegs sind.' },
      { text: 'Beim Tagebuch mit Schloss: Das Schloss schützt die Seiten.', reply: 'Ein Tagebuch geht durch keine fremden Hände. Wer schickt hier wem etwas?' },
      { text: 'Bei der Uhr: Sie zeigt allen dieselbe Zeit.', reply: 'Eine Uhr verrät nichts über dich. Denk an Briefe, die durch viele Hände gehen.' },
    ],
  },
  resolution: [
    'Du hast fünf Geheimschriften geknackt. Beim Verschieben gibt es nur 25 Schlüssel: Man probiert einfach alle aus. Das heißt *Brute Force*, rohe Gewalt.',
    'Beim gemischten Alphabet hilft Zählen: Im Deutschen ist E der häufigste Buchstabe. Diese *Häufigkeitsanalyse* kannte schon im 9. Jahrhundert der arabische Gelehrte al-Kindi. Und wer weiß, wie eine Karte anfängt („LIEBER BRUNO“), rechnet den Schlüssel aus. Das heißt *bekannter Klartext*. So wurde auch die Enigma geknackt.',
    'Zum Schluss konntest du nichts mehr lesen. Trotzdem hat der Umschlag alles verraten: an wen, wie schwer, wie oft. Solche Angaben um eine Nachricht herum heißen *Metadaten*. Verschlüsselung versteckt den Inhalt, aber nicht die Metadaten.',
  ],
};

export const fassDoor: Door = {
  id: 'FA',
  title: 'Die Fässer',
  story: [
    'Nachts riecht der Fluss nach Chemie. Die Fische treiben mit dem Bauch nach oben. Beim Naturschutz weiß jeder, wer dahintersteckt. Aber niemand kann es beweisen.',
    'Du hast ein kleines Gerät an den Funkmast an der Landstraße gehängt. Jeder Funkspruch der Firma läuft hindurch. Lesen kannst du ihn nicht, er ist verschlüsselt.',
    'Aber vielleicht musst du gar nicht lesen, um etwas zu ändern.',
  ],
  steps: [play('fass', fass, 'Die Fässer')],
  today: {
    question: 'Verschlüsselt allein reicht nicht: Man muss auch merken, wenn jemand etwas verändert. Wo passiert das heute bei jeder Nachricht?',
    answers: [
      { text: 'Bei Webseiten mit https: Jedes Datenpaket trägt ein Siegel, das nur mit dem geheimen Schlüssel passt.', correct: true },
      { text: 'Bei einer Postkarte: Der Briefträger liest sie, ändert aber nichts.', reply: 'Auf einer Postkarte gibt es kein Siegel. Ob jemand etwas ändert, merkt keiner.' },
      { text: 'Beim Radio: Alle hören dasselbe Programm.', reply: 'Das Radio prüft nicht, ob etwas verändert wurde. Wo wird jedes Paket versiegelt?' },
      { text: 'Bei einer Prüfsumme auf einem Lottoschein.', reply: 'Eine Prüfsumme fängt Tippfehler. Ein Fälscher rechnet sie einfach mit, wie du bei Jonas.' },
    ],
  },
  resolution: [
    'Du hast Funksprüche verändert, ohne sie je zu lesen. Viele einfache Verschlüsselungen lassen das zu: Was man am Geheimtext dreht, kommt beim Empfänger genauso an. Fachleute sagen, die Verschlüsselung ist *verformbar*.',
    'Eine *Prüfsumme* hilft nur gegen Rauschen. Wer absichtlich ändert, rechnet sie mit. Gegen Fälscher braucht es ein Siegel mit geheimem Schlüssel, einen *MAC* (Message Authentication Code).',
    'Auch Blöcke, die immer gleich verschlüsselt werden (der *ECB-Modus*), lassen sich neu zusammensetzen. Und das Siegel schützt nur, was darunter steht. Gegen das Verschlucken hilft kein Siegel: Nur wer Antworten erwartet, merkt, dass etwas fehlt.',
  ],
};

export const turmDoor: Door = {
  id: 'LT',
  title: 'Der Leuchtturm',
  story: [
    'Auf der Klippe steht dein Leuchtturm. Nachts schaust du aufs Meer, und manchmal blinkt da draußen eine Lampe: kurz, lang, kurz.',
    'Die Schiffe hinter den Klippen sehen den Hafen nicht. Ihre Lichtzeichen gehen über dich. Du gibst sie weiter, wie es sich gehört.',
    'Doch seit in Süderhoog die Kirchenglocke fehlt, blinkt es jede Nacht. Der Zollinspektor klopft an deine Tür.',
  ],
  steps: [play('turm', turm, 'Der Leuchtturm')],
  today: {
    question: 'Mit KRAKE konntest du sogar Lichter von vor Wochen lesen. Wo sorgt man heute dafür, dass ein gestohlener Schlüssel keine alten Nachrichten öffnet?',
    answers: [
      { text: 'Bei Messengern wie Signal: Für jedes Gespräch gibt es neue Schlüssel, die alten werden gelöscht.', correct: true },
      { text: 'Bei einem Fahrradschloss mit Zahlencode.', reply: 'Der Code bleibt immer gleich. Wer ihn kennt, öffnet es heute wie morgen.' },
      { text: 'Bei einem Haustürschlüssel, den man nachmachen lässt.', reply: 'Der nachgemachte Schlüssel öffnet die Tür für immer. Gesucht ist das Gegenteil.' },
      { text: 'Bei einem Passwort, das man nie ändert.', reply: 'Genau das hatten Hinnerk und Greta. Wer es einmal hat, liest alles.' },
    ],
  },
  resolution: [
    'Jede Sicherung hatte eine Lücke. Die Schablone ist ein *Einmal-Schlüssel* (One-Time-Pad): sicher, aber nur, wenn man sie wirklich nur einmal benutzt. Zwei Drehscheiben hintereinander sind nur eine Drehscheibe.',
    'Die Listen hast du so geändert, dass beide die schwache Scheibe nahmen. Das heißt *Downgrade-Angriff*: herabstufen. Und Gretas Schloss verriet mit seiner Prüfzeit, wie viele Ziffern stimmten. So etwas heißt *Seitenkanal*.',
    'Am Ende öffnete eine einzige Karte alle alten Lichter. Wer für jedes Gespräch einen neuen Schlüssel nimmt und ihn danach vernichtet, hat *Forward Secrecy*: Ein gestohlener Schlüssel öffnet keine alten Nachrichten.',
  ],
};

export const losDoor: Door = {
  id: 'LW',
  title: 'Das Losungswort',
  story: [
    'Dein Fährboot schaukelt am Steg. Drüben auf dem Felsen steht Kunos Burg, die Fackeln brennen am Tor.',
    'Seit dem Überfall ist die Stadtkasse von Mühlbach leer. Der Hauptmann der Stadtwache sitzt bei dir in der Hütte und hat einen Plan. Dafür braucht er dich und deine Ohren.',
    'Wer zum Tor will, muss mit dir fahren. Und am Tor wird gerufen.',
  ],
  steps: [play('los', los, 'Das Losungswort')],
  today: {
    question: 'Mia kam durchs Tor, weil du Veits Antwort einfach weitergetragen hast. Wo klappt dieser Trick heute noch?',
    answers: [
      { text: 'Beim Auto mit Funkschlüssel: Diebe reichen das Funksignal vom Schlüssel im Haus bis zum Auto weiter.', correct: true },
      { text: 'Beim Briefkasten: Jeder kann einen Brief einwerfen.', reply: 'Beim Briefkasten fragt niemand, wer du bist. Wo wird geprüft und weitergereicht?' },
      { text: 'Bei einer Klingel an der Haustür.', reply: 'Eine Klingel prüft nichts. Gesucht ist etwas, das eine Antwort erwartet.' },
      { text: 'Beim Zahlenschloss am Spind.', reply: 'Das Zahlenschloss fragt nicht zurück. Wo wird eine Antwort aus der Ferne geholt?' },
    ],
  },
  resolution: [
    'Am Tor ging es darum, sich *auszuweisen*. Eine feste Losung hört jeder Lauscher mit und kann sie wiederholen. Das heißt *Replay*: abspielen, was man gehört hat.',
    'Besser ist Frage und Antwort, auf Englisch *Challenge-Response*. Aber die Antwort darf das Geheimnis nicht verraten, und keine Frage darf zweimal kommen.',
    'Selbst dann kann einer Frage und Antwort einfach hin und her tragen: ein *Relay-Angriff*. Und wenn man die nächste Frage vorhersagen kann, holt man die Antwort vorher ab. Darum nimmt man echte Zufallszahlen, die es nur einmal gibt. Sie heißen *Nonce*.',
  ],
};

export const anzDoor: Door = {
  id: 'KA',
  title: 'Die Kleinanzeigen',
  story: [
    'Im Keller des Abendblatts rattern die Druckmaschinen. Du stehst am Setzkasten und baust Zeile für Zeile aus kleinen Bleibuchstaben.',
    'Zu deinen Aufgaben gehören die Kleinanzeigen: Klaviere, Kinderwagen, Heiratswünsche. Manche sind sehr seltsam. Wer verkauft eine Harfe und ein Federbett zusammen?',
    'Am Morgen steht Kommissarin Brandt in der Setzerei. Sie hat einen Verdacht, und du sollst ihr helfen.',
  ],
  steps: [play('anz', anz, 'Die Kleinanzeigen')],
  today: {
    question: 'Bei den Pferden hast du jeden Fingerabdruck vorwärts ausgerechnet, bis einer passte. Wo schützt man sich heute genau dagegen?',
    answers: [
      { text: 'Bei Passwörtern: Webseiten speichern nur einen Fingerabdruck davon, mit einer Zufallszahl („Salz“) gemischt.', correct: true },
      { text: 'Bei einer Telefonnummer im Telefonbuch.', reply: 'Die steht offen da. Gesucht ist etwas, das man nur als Fingerabdruck speichert.' },
      { text: 'Beim Wetterbericht in der Zeitung.', reply: 'Den darf jeder lesen. Wo will man verhindern, dass jemand zurückrät?' },
      { text: 'Bei einem Kreuzworträtsel mit Lösung auf der letzten Seite.', reply: 'Da soll man die Lösung ja finden. Gesucht ist das Gegenteil.' },
    ],
  },
  resolution: [
    'Zuerst war die Nachricht nur versteckt, nicht verschlüsselt. Verstecktes Schreiben heißt *Steganografie*. Beim *Buchcode* ist das Buch der Schlüssel, und ein Buch, das jeder hat, ist schnell gefunden.',
    'Ein *Hashwert* ist ein Fingerabdruck: leicht ausgerechnet, nicht zurückzurechnen. Gibt es aber nur wenige Möglichkeiten, rechnet man alle vorwärts. Dagegen mischt man eine lange Zufallszahl hinein, das *Salz*.',
    'Den Code in zwei Hälften zu teilen heißt *Geheimnisteilung* (Secret Sharing). Das hilft nur, wenn die Hälften verschiedene Wege nehmen. Und zum Schluss hast du Lottes eigene Frage an sie zurückgegeben: ein *Reflexionsangriff*.',
  ],
};

export const maskDoor: Door = {
  id: 'GM',
  title: 'Die Goldmaske',
  story: [
    'Im Stadtmuseum liegt eine Maske aus purem Gold, dreitausend Jahre alt. Jeden Tag stehen Schulklassen davor.',
    'Bei der Zentrale der Polizei hast du einen Tisch mit vielen Kabeln. Eine Leitung gehört zwei Leuten, die sich Fuchs und Rabe nennen. Was sie schreiben, läuft über deinen Tisch.',
    'Noch schreiben sie offen. Aber das wird nicht so bleiben.',
  ],
  steps: [play('mask', mask, 'Die Goldmaske')],
  today: {
    question: 'Ein geheimer Trick schützt nur, bis ihn einer durchschaut. Wie macht man es heute?',
    answers: [
      { text: 'Das Verfahren (zum Beispiel AES) ist öffentlich und von allen geprüft. Geheim ist nur der Schlüssel.', correct: true },
      { text: 'Jede Firma erfindet ihr eigenes geheimes Verfahren und verrät es keinem.', reply: 'Genau so hat es Fuchs gemacht. Bis du den Trick durchschaut hast.' },
      { text: 'Man schickt den Schlüssel immer gleich mit, damit nichts verloren geht.', reply: 'Dann liest jeder mit, wie bei Schlüssel DREI.' },
      { text: 'Man schreibt einfach rückwärts.', reply: 'Das war Fuchs’ erster Trick. Du hast ihn in einer Minute geknackt.' },
    ],
  },
  resolution: [
    'Fuchs vertraute auf einen geheimen Trick. Der Niederländer Auguste Kerckhoffs schrieb schon 1883: Ein Verfahren muss sicher bleiben, auch wenn der Feind es kennt. Geheim darf nur der Schlüssel sein. Das heißt *Kerckhoffs-Prinzip*.',
    'Dann kam der Schlüssel offen durch die Leitung, und jeder neue Schlüssel im alten versteckt. Mit einem Glied hattest du die ganze *Schlüsselkette*.',
    'Mit dem Schlüssel konntest du fälschen und sogar ganze Nachrichten in fremdem Namen schreiben. Ein Siegel aus Text und Schlüssel, ein *MAC*, hilft nur, solange der Fälscher den Schlüssel nicht hat.',
  ],
};

export const handDoor: Door = {
  id: 'UE',
  title: 'Die Übergabe',
  story: [
    'Die Goldmaske ist weg. Trotz Wächter, trotz Alarm im Keller. Fuchs und Rabe haben es doch geschafft. (Das war die Geschichte hinter Türchen 18.)',
    'Jetzt wollen sie die Maske übergeben. Und sie haben dazugelernt: neue Schlüssel nur noch in verschlossenen Kisten, unter jeder Nachricht ein Siegel.',
    'Du sitzt wieder an deinem Tisch in der Zentrale. Die Leitung läuft noch immer über dich.',
  ],
  steps: [play('hand', hand, 'Die Übergabe')],
  today: {
    question: 'Fuchs und Rabe verglichen ihre Schlossnummer durch die Leitung, und du hast sie gleich mit gefälscht. Wie macht man es heute richtig?',
    answers: [
      { text: 'In Messengern zeigt jeder seine Sicherheitsnummer, und man vergleicht sie Auge in Auge oder per QR-Code.', correct: true },
      { text: 'Man schickt die Nummer in einer zweiten Nachricht hinterher.', reply: 'Die läuft durch dieselbe Leitung. Die fälschst du gleich mit.' },
      { text: 'Man wählt eine besonders lange Nummer.', reply: 'Lang oder kurz: Wer in der Mitte sitzt, tauscht sie einfach aus.' },
      { text: 'Man vertraut einfach dem ersten Schloss, das ankommt.', reply: 'Genau das hat Rabe getan. Angekommen ist deins.' },
    ],
  },
  resolution: [
    'Beim Schlüsseltausch hast du dein eigenes Schloss untergeschoben und danach umgepackt. Das ist der *Mann-in-der-Mitte-Angriff* (Man in the Middle). Dagegen hilft nur, auf einem anderen Weg zu vergleichen: die *Sicherheitsnummer*.',
    'Alte, echte Antworten mit echtem Siegel passten auf neue Fragen. Das ist ein *Replay*. Und obwohl du nichts lesen konntest, verriet die Länge viel. Auffüllen heißt *Padding*, und es schützt erst, wenn alles gleich lang ist.',
    'Zum Schluss war der Schlüssel ein Wort, das man raten konnte, und das Siegel sagte dir, wann du richtig lagst. So arbeitet ein *Wörterbuchangriff*. Ein Schlüssel ist nur so stark wie das, woraus er gemacht ist.',
  ],
};
