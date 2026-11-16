# Adventskalender: 40 Entwürfe

**Stand: abgeschlossen. 22 Türchen sind ausgeschrieben und behalten; 2 fehlen noch für 24. Die Entscheidung steht hinter jeder Überschrift, ausgeschriebene Türchen zeigen alle vier Antworten (✓ = richtig).** Gebaut ist noch nichts.

## So funktioniert ein Türchen

Du bist der Hofgelehrte. Eine kurze Geschichte (120–200 Wörter) endet an einem Problem. Danach triffst du fünf
Entscheidungen, jede mit vier Antworten:

1. **Erste Idee:** Welchen naheliegenden Weg probieren wir?
2. **Warum es schiefgeht:** Die Geschichte zeigt, was passiert. Was genau ist schiefgegangen?
3. **Die Lösung:** Welcher Weg hilft wirklich?
4. **Neue Lage:** Etwas ändert sich. Hält die Lösung noch?
5. **Heute:** Wo begegnet uns das heute?

Eine falsche Wahl bekommt eine kurze Szene: Was wäre in der Geschichte passiert? Am Ende steht, wie die Sache
heute heißt. Fachwörter kommen nur in Schritt 5 und in dieser Auflösung vor.

Jeder Entwurf wurde geprüft: Versteht ein Laie jeden Satz? Ist die Lösung *in der Geschichte selbst* besser als der
naive Weg? Wo das nicht gelingt, steht **Streichen** mit Begründung.

Kürzel: **S** Sicherheit, **C** gleichzeitiges Arbeiten, **N** Nachrichten und Daten, **T** theoretische
Informatik, **O** Sonstiges.

---

## Sicherheit

### S1 Zwei Chroniken, eine Woche Ritt voneinander — *Prüfsumme* — **Streichen**
In ausgeschriebener Fassung (Seiten, Buchstaben, Buchstabenwerte, Wert mal Stelle) verworfen.

### S2 Das Gewürz für jeden Gast — *Salz bei Passwörtern* — **Streichen**
Braucht zwei abstrakte Schritte hintereinander: „eine Form, aus der man das Wort nicht zurückgewinnt“ und „dem
etwas Zufälliges beimischen“. Dafür gibt es kein Bild aus dem Alltag.

### S3 Das Schnappschloss — *öffentliche Schlüssel* — **Behalten (ausgeschrieben)**
**Geschichte:** König Balduin will von seinen zwölf Fürsten jeden Monat geheime Berichte: über Ernten, Grenzen und
Verschwörungen. Die Berichte reisen in verschlossenen Truhen, getragen von Boten. Doch auf den Straßen lauern Räuber und
Spione, und immer wieder wird ein Bote überfallen. Der König ruft dich, den Hofgelehrten: „Sorge dafür, dass niemand
außer mir die Berichte lesen kann.“

(✓ = richtig)
1. Erste Idee: Alle Truhen bekommen dasselbe Schloss, jeder Fürst einen Schlüssel. Was ist der Haken?
   ✓ Ist ein einziger Fürst untreu oder wird ihm der Schlüssel gestohlen, kann man damit jeden Bericht des Reiches
   öffnen. / Kein Haken. / Die Schlüssel sind zu schwer. / Die Fürsten verwechseln die Truhen.
2. Zweite Idee: Jeder Fürst bekommt ein eigenes Schloss mit eigenem Schlüssel, der König hat von jedem einen zweiten.
   Was ist der Haken?
   ✓ Die Schlüssel müssen erst zu den Fürsten gebracht werden, wieder per Bote, und der kann überfallen werden. / Kein
   Haken. / Zwölf Schlösser sind zu teuer. / Der König mag keine Schlüssel.
3. Lösung: Der Schmied baut Schnappschlösser. Offen kann jeder sie zudrücken, dann rasten sie ein; öffnen kann sie nur
   der eine Schlüssel des Königs, und der verlässt nie die Burg. Der König schickt jedem Fürsten einen Korb offener
   Schlösser. Was passiert, wenn ein Räuber so einen Korb erbeutet?
   ✓ Nichts Schlimmes: Mit einem offenen Schloss kann er nur etwas verschließen, nichts öffnen. Der König schickt
   einfach neue. / Er kann alle Berichte öffnen. / Er kann den Schlüssel nachmachen. / Der König muss alle Schlösser
   austauschen.
4. Fürst Albrecht will Fürst Bertram einen Brief schicken, den nicht einmal der König lesen soll. Was braucht er?
   ✓ Ein offenes Schnappschloss von Bertram, zu dem nur Bertram den Schlüssel hat. / Ein Schloss des Königs. / Seinen
   eigenen Schlüssel. / Bertrams Schlüssel.
5. Wo gibt es das heute?
   ✓ Das kleine Schloss im Browser: Die Webseite deiner Bank schickt deinem Gerät ihr „offenes Schloss“; damit
   verschließt es deine Daten, und nur die Bank kann sie öffnen. / Das Fahrradschloss. / Die Bildschirmsperre. / Der
   Haustürschlüssel.

**Auflösung:** Verschlüsselung mit öffentlichem Schlüssel (offenes Schloss = öffentlicher Schlüssel, Schlüssel des
Königs = privater Schlüssel).

### S4 Der Siegelring des Königs — *digitale Unterschrift* — **Streichen**
Beweisen, wer einen Brief geschrieben hat, geht im Computer nur über Mathematik. Ein Siegel kann man immer
nachmachen; es gibt kein ehrliches Bild dafür. Die Frage „Ist das wirklich das Schloss des Königs?“ steckt in S5.

### S5 Der Räuber an der Furt — *Angreifer in der Mitte* — **Behalten (ausgeschrieben)**
**Geschichte:** Im Reich gibt es Schnappschlösser: Offen kann jeder sie zudrücken, öffnen kann sie nur der Schlüssel
ihres Besitzers. Wer jemandem etwas Geheimes schicken will, lässt sich von ihm ein offenes Schloss schicken, verschließt
damit die Truhe und schickt sie los. Fürstin Adelheid will mit Fürst Bertram geheime Briefe tauschen und bittet ihn um
ein offenes Schloss. Bertrams Bote muss über die Furt am Grauen Fluss, und dort sitzt der Räuber Raban. Er nimmt
Bertrams Schloss aus dem Beutel und legt sein eigenes offenes Schloss hinein. Adelheid verschließt ihren Brief mit
Rabans Schloss. Auf dem Rückweg öffnet Raban die Truhe, liest, verschließt sie mit Bertrams echtem Schloss und lässt den
Boten weiterziehen. Bertram bekommt den Brief und merkt nichts. Du bist der Hofgelehrte.

(✓ = richtig)
1. Warum hat niemand etwas gemerkt?
   ✓ Adelheid konnte nicht erkennen, dass das Schloss nicht von Bertram war, und Bertram bekam seinen Brief mit seinem
   eigenen Schloss. / Raban war unsichtbar. / Bertram hat nicht genau hingesehen. / Die Schlösser waren kaputt.
2. Erste Idee: festere Schlösser.
   ✓ Hilft nicht: Raban bricht nichts auf, er öffnet nur sein eigenes Schloss. / Ja, das hilft. / Ja, wenn sie aus
   Eisen sind. / Ja, wenn man zwei nimmt.
3. Was hilft?
   ✓ Schlösser auf einem Weg übergeben, an den kein Räuber kommt: Beim Hoftag geben sich Adelheid und Bertram
   persönlich je einen Korb offener Schlösser. / Den Boten bewaffnen. / Einen anderen Weg nehmen. / Die Schlösser
   bemalen.
4. Graf Konrad war nicht beim Hoftag. Adelheid will ihm schreiben.
   ✓ Jemand, dem Adelheid vertraut und der Konrad getroffen hat, bringt ihr ein Schloss von Konrad mit und bürgt
   dafür. / Konrad schickt einfach eins per Bote. / Adelheid nimmt ihr eigenes Schloss. / Sie schreibt ihm nie.
5. Wo gibt es das heute?
   ✓ Schickt dir die Webseite deiner Bank ihr „offenes Schloss“, prüft dein Browser, ob eine vertrauenswürdige Stelle
   dafür bürgt, dass es wirklich der Bank gehört. Fehlt die Bürgschaft, warnt er dich. / Der Spamfilter. / Das
   WLAN-Passwort. / Die Bildschirmsperre.

**Auflösung:** Angriff in der Mitte (Man-in-the-Middle); Schutz durch Zertifikate.

### S6 Das Losungsbüchlein — *Wiederholungsangriff, Einmal-Codes* — **Reserve**
**Geschichte:** Wer nachts ans Tor will, sagt das Losungswort. Ein Späher liegt im Gebüsch und hört zu.
**Deine Aufgabe:** Du bist Hauptmann der Wache. Wie kommt nur hinein, wer hinein darf?
1. Ein festes Losungswort? → Der Späher sagt es eine Stunde später selbst.
2. Jeden Tag ein neues Wort? → Der Späher benutzt es noch am selben Tag.
3. Lösung: Jeder Bote hat ein Büchlein mit 100 nummerierten Wörtern, die Wache dasselbe. Die Wache fragt eine
   zufällige Nummer („Siebzehn?“), danach wird sie gestrichen. Was nützt dem Späher das gehörte Wort Nummer 17? (Nichts.)
4. Neue Lage: Ein Bote verliert sein Büchlein. (Wer es findet, kommt hinein. Verlust sofort melden, das Büchlein
   ist so wertvoll wie ein Schlüssel.)
5. Heute: TAN-Listen, Codes aus der Authenticator-App.

### S7 Die nummerierten Zahlungsbefehle — *Nonce* — **Streichen**
Hält nicht: Die Schatzkammer behält den Zahlungsbefehl, wenn sie zahlt. Zweimal einreichen geht also gar nicht.
Der ehrliche Fall „aus Versehen doppelt“ steckt in O2.

### S8 Der Schlüsselbund des Kastellans — *nur so viele Rechte wie nötig* — **Streichen**
**Geschichte:** Ein neuer Küchenjunge fängt an. Der Kastellan ist beschäftigt und gibt ihm einfach den ganzen
Schlüsselbund.
**Deine Aufgabe:** Du bist der neue Kastellan.
1. Der ganze Bund ist bequem, warum nicht? → Der Junge verliert ihn in der Schenke. Nachts sind Schatzkammer,
   Waffenkammer und Weinkeller leer.
2. Was war das eigentliche Problem? → Ein verlorener Bund öffnet alles.
3. Lösung: Jeder bekommt nur die Schlüssel für seine Arbeit. Welche bekommt der Stalljunge?
4. Neue Lage: Der Kastellan selbst braucht die Schatzkammer einmal im Jahr. (Der Hauptschlüssel liegt versiegelt in
   einer Kiste. Wer das Siegel bricht, schreibt auf, warum.)
5. Heute: nicht ständig als Administrator arbeiten; die Taschenlampen-App, die deine Kontakte lesen will.

### S9 Der Bote in großer Eile — *Betrug durch Überrumpeln* — **Streichen**
**Geschichte:** Um Mitternacht reitet ein Mann in den Farben der Königin vor: „Die Königin braucht sofort den
Schlüssel zur Schatzkammer, keine Zeit für Fragen!“
**Deine Aufgabe:** Du bist die Wache. Was tust du?
1. Ihm den Schlüssel geben, er trägt ja die Farben? → Am Morgen ist die Schatzkammer leer. Das beste Schloss des
   Landes wurde gar nicht angerührt.
2. Welche Tricks hat er benutzt? → Eile, Macht, Verkleidung.
3. Lösung: Auf einem eigenen, bekannten Weg nachfragen (den eigenen Pagen zur Königin schicken), nie über den Weg,
   den der Fremde anbietet. Keine Ausnahmen wegen Eile.
4. Neue Lage: „Frag meinen Begleiter draußen, er bestätigt es!“ (Der gehört zu ihm, das ist keine Prüfung.)
5. Heute: gefälschte Mails und Anrufe („Ihr Konto wird gesperrt!“), der falsche Chef am Telefon.

### S10 Die Hochzeitsbanner — *gemeinsames Geheimnis über einen offenen Weg* — **Behalten (ausgeschrieben)**
**Geschichte:** Herzog Ottokar heiratet im Frühling. Die Banner sollen in einer neuen Farbe leuchten, die es noch
nie gab und die niemand nachmachen kann. Die eine Hälfte der Banner färbt Meisterin Hedwig in Eschenbach, die andere
Hälfte Meister Konrad in Lindau. Am Hochzeitstag müssen alle genau gleich aussehen. Zwischen Eschenbach und Lindau
liegt eine Grenze. Der Zöllner öffnet jedes Fass und jeden Brief, der hinübergeht, nimmt Proben und verkauft sie an
die Färber der Konkurrenz. Hedwig und Konrad können sich vor der Hochzeit nicht treffen; alles, was sie austauschen,
geht durch die Hände des Zöllners. Du bist der Hofgelehrte des Herzogs. Hilf den beiden.

(✓ = richtig)
1. Hedwig hat eine schöne neue Farbe gemischt und schickt Konrad ein Fass davon. Was passiert?
   ✓ Der Zöllner nimmt eine Probe, bald hat die Konkurrenz die Farbe. / Konrad bekommt sie unversehrt, alles gut. /
   Der Zöllner beschlagnahmt das Fass. / Die Farbe trocknet unterwegs ein.
2. Dann eben in einer verschlossenen Kiste? Was ist das Problem?
   ✓ Konrad braucht den Schlüssel, und der müsste auch über die Grenze. / Die Kiste ist zu schwer. / Der Zöllner darf
   keine Kisten öffnen. / In der Kiste verdirbt die Farbe.
3. Der Hofgelehrte schlägt vor: „Schreibt euch offen: Wir nehmen beide einen Eimer Gelb. Dann mischt jeder heimlich
   einen Eimer einer eigenen Farbe hinein, die er niemandem verrät: Hedwig Rot, Konrad Blau. Jeder schickt dem anderen
   ein Fass seiner Mischung. Wer ein Fass bekommt, gibt noch einen Eimer seiner eigenen Geheimfarbe hinein.“ Haben
   beide am Ende dieselbe Farbe?
   ✓ Ja, in beiden Fässern sind Gelb, Rot und Blau; die Reihenfolge des Mischens ist egal. / Nein, bei Hedwig kam Rot
   zuerst. / Nur wenn beide gleichzeitig mischen. / Nein, Konrads Fass hat mehr Blau.
4. Der Zöllner hat Proben von „Gelb mit Rot“ und „Gelb mit Blau“ und schüttet sie zusammen. Hat er die Hochzeitsfarbe?
   ✓ Nein: Darin ist doppelt so viel Gelb, und Rot oder Blau allein bekommt er nicht heraus, Farben kann man nicht
   entmischen. / Ja, genau dieselbe. / Ja, wenn er noch Gelb dazugibt. / Ja, wenn seine Proben groß genug sind.
5. Wo nutzt man diesen Trick heute?
   ✓ Wenn dein Handy mit der Webseite deiner Bank einen geheimen Schlüssel vereinbart, obwohl jeder im Internet
   mitlesen kann; statt Farben mischt man Zahlen, die man ebenso wenig auseinanderrechnen kann. / Beim Drucken von
   Farbfotos. / Bei der „Passwort vergessen“-Mail. / Beim WLAN-Passwort auf dem Router.

**Auflösung:** Diffie-Hellman-Schlüsseltausch (1976).

### S11 Das Zahlenschloss der Schatzkammer — *Durchprobieren, Länge des Schlüssels* — **Streichen**
**Geschichte:** Die Schatzkammer hat ein Schloss mit drei Rädern zu je zehn Ziffern. Ein Dieb hat die ganze Nacht Zeit.
**Deine Aufgabe:** Mach das Schloss sicher.
1. Wie viele Möglichkeiten gibt es? → 1000; in einer Nacht durchprobiert.
2. Was bringt ein Rad mehr? → Zehnmal so viel Arbeit.
3. Lösung: Was ist besser, vier Räder mit Buchstaben (26) oder sechs Räder mit Ziffern? (Etwa 457.000 gegen
   1.000.000.) Dazu eine Wache, die nach drei falschen Versuchen Alarm schlägt.
4. Neue Lage: Der Schatzmeister stellt sein Geburtsjahr ein. (Viele Räder helfen nicht gegen Raten.)
5. Heute: lange Passwörter, Sperre nach Fehlversuchen.

## Gleichzeitiges Arbeiten

### C1 Tintenfass und Feder — *Verklemmung* — **Offen (ausgeschrieben, nicht abgestimmt)**
**Geschichte:** Im Schreibsaal des Klosters Maulbronn gilt ein Schweigegelübde. Es gibt nur ein Tintenfass und nur eine
gute Feder, und zum Schreiben braucht man beides. Heute Morgen stellt Bruder Anselm das Tintenfass auf sein Pult. Im
selben Augenblick nimmt Bruder Benno die Feder. Jeder wartet still, dass der andere seins hergibt. Keiner darf sprechen,
keiner gibt nach. Am Abend sitzen beide noch da, und keine Zeile ist geschrieben. Du bist der Hofgelehrte. Der Abt
bittet dich um eine Hausregel.

(✓ = richtig)
1. Warum wird nichts geschrieben?
   ✓ Jeder hält eins fest und wartet auf das, was der andere festhält; keiner kann weiter. / Die Tinte ist
   eingetrocknet. / Beide sind faul. / Die Feder ist stumpf.
2. Erste Idee: einfach länger warten.
   ✓ Hilft nicht: Ohne neue Regel warten beide ewig. / Ja, bis Mittag. / Ja, bis zur Vesper. / Ja, irgendwann ist die
   Tinte leer.
3. Welche Hausregel hilft?
   ✓ Immer zuerst das Tintenfass nehmen, erst dann die Feder. Wer das Tintenfass nicht bekommt, nimmt auch die Feder
   nicht. / Wer zuerst kommt, darf alles nehmen. / Nie zwei Brüder gleichzeitig im Schreibsaal. / Der Abt teilt jeden
   Morgen aus.
4. Bruder Clemens braucht zum Siegeln Feder und Siegel, Bruder Anselm Tintenfass und Siegel. Wie muss die Regel jetzt
   heißen?
   ✓ Eine feste Reihenfolge für alle Dinge, etwa erst Tintenfass, dann Feder, dann Siegel; jeder nimmt, was er braucht,
   in dieser Reihenfolge. / Für jedes Paar eine eigene Regel. / Siegel sind ausgenommen. / Clemens geht leer aus.
5. Wo gibt es das heute?
   ✓ Zwei Programme blockieren sich gegenseitig, weil jedes etwas festhält, das das andere braucht; der Rechner „hängt“.
   Feste Reihenfolgen verhindern das. / Ein leerer Akku. / Ein vergessenes Passwort. / Ein voller Papierkorb.

**Auflösung:** Verklemmung (Deadlock); Vorbeugung durch feste Reihenfolge.

### C2 Zwei Schreiber, ein Kassenbuch — *Wettlauf um dieselben Daten* — **Offen (ausgeschrieben, nicht abgestimmt)**
**Geschichte:** In der Schatzkammer der Stadt Lindau steht ein Kassenbuch. Darin steht: 100 Taler. Schreiber Arnold soll
30 Taler Zoll einbuchen, Schreiber Berthold 20 Taler für neue Fackeln abbuchen. Beide gehen gleichzeitig zum Buch, lesen
„100“ und schreiben es auf ihre Wachstafel. Jeder rechnet in seiner Kammer. Arnold kommt zurück und trägt 130 ein. Kurz
danach kommt Berthold und trägt 80 ein. Am Monatsende fehlen 30 Taler, und der Kämmerer verdächtigt Arnold. Du bist der
Hofgelehrte. Finde heraus, was passiert ist, und sorge dafür, dass es nicht wieder geschieht.

(✓ = richtig)
1. Was müsste im Buch stehen?
   ✓ 110 Taler. / 80 Taler. / 130 Taler. / 150 Taler.
2. Wo sind die 30 Taler hin?
   ✓ Gestohlen hat niemand: Berthold hat mit dem alten Stand 100 gerechnet und Arnolds 130 überschrieben. / Arnold hat
   sie gestohlen. / Berthold hat sie gestohlen. / Der Zoll kam nie an.
3. Welche Regel hilft?
   ✓ Wer den Stand abliest, nimmt das Buch mit in seine Kammer und bringt es erst zurück, wenn er eingetragen hat; so
   lange wartet der andere. / Immer zweimal nachrechnen. / Nur ein Schreiber pro Woche. / Schneller rechnen.
4. Zwei Ratsherren wollen nur nachsehen, wie viel in der Kasse ist. Müssen sie aufeinander warten?
   ✓ Nein: Wer nur liest, ändert nichts; beide dürfen gleichzeitig hineinsehen. Warten muss nur, wer schreibt. / Ja,
   immer. / Nur der Jüngere. / Ja, sonst verlesen sie sich.
5. Wo gibt es das heute?
   ✓ Zwei Leute buchen im Internet gleichzeitig den letzten Platz im Zug; ohne so eine Regel bekommen beide eine
   Bestätigung. / Ein Tippfehler. / Ein Virus. / Ein Stromausfall.

**Auflösung:** Wettlaufsituation (Race Condition); Schutz durch Sperren.

### C3 Der Redestab — *Sperre mit Zeitlimit* — **Offen (nur Kurzfassung, nicht abgestimmt)**
**Geschichte:** Im Rat reden alle durcheinander, der Schreiber kann nichts festhalten.
**Deine Aufgabe:** Bring Ordnung in den Rat.
1. Lauter reden? → Noch mehr Durcheinander.
2. Lösung: Nur wer den Redestab hält, spricht, dann gibt er ihn zurück.
3. Was geht schief? → Der alte Baron Udo nickt mit dem Stab im Schoß ein. Der Rat schweigt bis zum Abend.
4. Lösung für Udo: Ist die Sanduhr abgelaufen, holt der Haushofmeister den Stab zurück. Neue Lage: Die Sanduhr ist zu
   kurz für eine lange Rede. (Der Redner verliert den Stab mitten im Satz; die Uhr muss passen.)
5. Heute: Sperren in Programmen, die nach einer Zeit verfallen.

### C4 Die Taverne mit vier Schemeln — *begrenzte Plätze* — **Streichen**
**Geschichte:** Die Taverne hat vier Schemel. Ohne Regel drängen sich zwölf hinein, und es gibt eine Schlägerei.
**Deine Aufgabe:** Du bist der Wirt.
1. Den Wirt zählen lassen? → Er steht hinter dem Tresen und verliert den Überblick.
2. Lösung: Am Eingang hängen vier Holzmarken. Wer eine nimmt, darf hinein. Wer keine bekommt, wartet. Wer geht,
   hängt sie zurück.
3. Was passiert mit dem fünften Gast? → Er wartet, bis eine Marke frei wird.
4. Neue Lage: Gäste verschwinden durch die Hintertür und nehmen die Marke mit. (Jede Woche passen weniger Gäste
   hinein.)
5. Heute: begrenzte Verbindungen zu einem Server.

### C5 Der vergessene Bittsteller — *Verhungern in der Warteschlange* — **Offen (nur Kurzfassung, nicht abgestimmt)**
**Geschichte:** Der König hört immer zuerst die Adligen an, dann die Bauern. Es kommen ständig neue Adlige.
**Deine Aufgabe:** Der Bauer mit der abgebrannten Scheune wartet seit drei Wochen. Was tust du?
1. Ist der König faul? → Nein, er arbeitet den ganzen Tag, nur nie für den Bauern.
2. Was ist der Unterschied zu C1? → Hier geht die Arbeit weiter, nur nicht für ihn.
3. Lösung: Für jeden Tag Warten steigt ein Bittsteller einen Rang.
4. Neue Lage: Alle der Reihe nach, wer zuerst kommt? (Gerecht, aber das Feuer im Kornspeicher wartet hinter einem
   Streit um eine Ziege.)
5. Heute: wie ein Computer entscheidet, welches Programm drankommt.

### C6 Der Kanzler und der Küchenjunge — *Prioritätsumkehr* — **Behalten (ausgeschrieben)**
**Geschichte:** Das Archiv der Burg hat nur einen Schlüssel. Er hängt am Brett in der Halle; wer ins Archiv muss,
nimmt ihn und hängt ihn danach zurück. Heute früh hat ihn Lukas geholt, der Küchenjunge, um das alte Rezeptbuch zu
holen. Auf dem Rückweg ruft der Stallmeister: „Lukas, schnell, Wasser für die Pferde!“ Dann der Kellermeister:
„Lukas, Fässer rollen!“ Dann wieder der Stallmeister. Lukas gehorcht, die Herren stehen über ihm. Der Schlüssel
steckt die ganze Zeit in seiner Tasche. Mittag: Der Kanzler steht vor dem Archiv. In einer Stunde kommt der
Gesandte, und er braucht den Vertrag. Der mächtigste Mann nach dem König wartet auf einen Küchenjungen. Du bist der
Hofgelehrte. Sorg dafür, dass das nie wieder passiert.

(✓ = richtig)
1. Warum wartet der Kanzler?
   ✓ Weil Lukas ständig neue Arbeit bekommt und nie dazu kommt, den Schlüssel zurückzuhängen. / Weil Lukas trödelt. /
   Weil der Kanzler zu spät gekommen ist. / Weil das Archiv zu weit weg ist.
2. Lukas bestrafen?
   ✓ Bringt nichts: Er hat nur gehorcht, wie es die Regel verlangt. / Ja, dann passt er nächstes Mal auf. / Ja, und
   den Stallmeister auch. / Ja, er hätte „Nein“ sagen müssen.
3. Welche neue Regel hilft?
   ✓ Wer den Archivschlüssel nimmt, bindet sich ein rotes Band um den Arm. Wer das rote Band trägt, bekommt von
   niemandem eine neue Arbeit, bis der Schlüssel wieder am Brett hängt. / Küchenjungen dürfen nie ins Archiv. / Der
   Kanzler bekommt einen eigenen Schlüssel. / Lukas muss immer rennen.
4. Ein Fass im Keller läuft aus, der Kellermeister braucht Lukas sofort, aber der trägt das rote Band. Was lernt die
   Burg daraus?
   ✓ Wer das Band trägt, fällt für alle anderen aus; darum den Schlüssel so kurz wie möglich behalten und direkt
   zurückbringen. / Die Regel ist falsch, weg damit. / Das Band gilt nur bis Mittag. / Der Kellermeister darf das Band
   abnehmen.
5. Wo ist das wirklich passiert?
   ✓ 1997 auf dem Mars: Der Rover Pathfinder startete immer wieder neu, weil eine wichtige Aufgabe auf eine unwichtige
   wartete, die von mittelwichtigen ständig verdrängt wurde. Eine solche Regel, per Funk eingeschaltet, behob es. /
   Bei einem Stau auf der Autobahn. / Beim Einkaufen an der Kasse. / Bei einem Stromausfall.

**Auflösung:** Prioritätsumkehr.

### C7 Die Sanduhr der Audienz — *Zeitscheiben (Round Robin)* — **Behalten (ausgeschrieben)**
**Geschichte:** Jeden Donnerstag hält Königin Mechthild Audienz. Wer ein Anliegen hat, stellt sich in die Reihe vor
dem Thronsaal. Heute steht ganz vorn der Wollhändler Gerbrand. Er erklärt die Wollpreise der letzten zehn Jahre, Jahr
für Jahr, Sorte für Sorte. Hinter ihm warten eine Witwe, deren Dach eingestürzt ist, ein Junge, der nur sagen will,
dass die Brücke morsch ist, und zwanzig andere. Als die Abendglocke läutet, redet Gerbrand immer noch. Alle anderen
gehen heim; nächsten Donnerstag stehen sie wieder an. Du bist der Hofgelehrte. Die Königin bittet dich: „Ordne meine
Audienz.“

(✓ = richtig)
1. Was ist das eigentliche Problem?
   ✓ Ein einziger Redner hält alle anderen auf, auch die mit kurzen, dringenden Anliegen. / Die Königin hört zu langsam
   zu. / Die Reihe ist zu lang. / Die Audienz fängt zu spät an.
2. Welche Regel hilft?
   ✓ Jeder spricht, solange eine Sanduhr läuft. Ist er nicht fertig, stellt er sich hinten wieder an und redet in der
   nächsten Runde weiter. / Wer zuerst kommt, redet, bis er fertig ist. / Nur Adlige dürfen lange reden. / Jeder darf
   nur einen Satz sagen.
3. Wer gewinnt am meisten durch die Sanduhr?
   ✓ Der Junge mit der morschen Brücke: Sein Anliegen passt in eine Sanduhr, er ist gleich in der ersten Runde fertig.
   / Gerbrand. / Die Königin, sie hat früher frei. / Niemand.
4. Der Kämmerer kauft eine winzige Sanduhr, die nur zehn Atemzüge läuft. Was passiert?
   ✓ Die Leute treten vor, verbeugen sich und treten wieder ab, mehr als sie reden; die Sanduhr muss zur Länge der
   Anliegen passen. / Alles geht schneller. / Keiner kommt mehr dran. / Gerbrand ist sofort fertig.
5. Auf deinem Computer läuft Musik, der Browser lädt und eine Mail kommt an, alles zugleich, obwohl der Rechner nur
   eins auf einmal kann. Wie geht das?
   ✓ Er wechselt hundertmal in der Sekunde zwischen den Programmen; jedes bekommt eine kurze Zeitscheibe. / Jedes
   Programm hat seinen eigenen Rechner. / Nur das Programm im Vordergrund läuft wirklich. / Die Musik wurde vorher
   fertig abgespielt.

**Auflösung:** Zeitscheiben-Verfahren (Round Robin).

### C8 Das Regal des Herolds — *Zwischenspeicher* — **Behalten (ausgeschrieben)**
**Geschichte:** König Balduin stellt in jedem Rat Fragen: „Wie viel Korn ist im Speicher? Was schuldet uns der Graf
von Ried? Was steht im Vertrag mit Lindau?“ Herold Fridolin muss jedes Mal in den Archivturm laufen, die Treppe
hinauf, die Rolle suchen und zurück. Das dauert eine Viertelstunde, und der König trommelt mit den Fingern. Fridolin
merkt: Fast immer fragt der König dasselbe. Er lässt sich neben dem Thron ein kleines Regal mit fünf Fächern bauen
und legt die Rollen hinein, die er gerade gebraucht hat. Du bist der Hofgelehrte und hilfst ihm dabei.

(✓ = richtig)
1. Warum spart das Regal Zeit?
   ✓ Weil der König meist nach denselben Rollen fragt, und die liegen jetzt griffbereit. / Weil Fridolin dann
   schneller läuft. / Weil der Turm dann leerer ist. / Weil der König weniger fragt.
2. Alle fünf Fächer sind voll, der König fragt nach einer sechsten Rolle. Welche bringt Fridolin in den Turm zurück?
   ✓ Die, nach der der König am längsten nicht mehr gefragt hat. / Die älteste Rolle. / Die dickste Rolle. /
   Irgendeine, das ist egal.
3. Warum nicht einfach alle Rollen ins Regal?
   ✓ Dann wäre das Regal so groß wie der Turm, und das Suchen dauerte wieder so lange. / Weil der König es verbietet.
   / Weil Rollen im Regal verstauben. / Das ginge, wäre sogar besser.
4. Der Kämmerer schreibt im Turm die Rolle über die Erntesteuer neu. Was passiert im nächsten Rat?
   ✓ Fridolin liest die alte Fassung aus dem Regal vor; wer im Turm etwas ändert, muss dem Herold Bescheid geben. /
   Nichts, die Rolle im Regal ändert sich mit. / Fridolin merkt es sofort. / Der König fragt nie danach.
5. Wo begegnet dir so ein Regal heute?
   ✓ Dein Browser behält Bilder von Webseiten, die du oft besuchst, und lädt sie nicht jedes Mal neu; manchmal zeigt
   er deshalb eine alte Fassung. / Der Papierkorb. / Die Druckerwarteschlange. / Ein USB-Stick.

**Auflösung:** Zwischenspeicher (Cache); verdrängt wird das am längsten Unbenutzte (LRU).

### C9 Der Kornspeicher — *Erzeuger und Verbraucher* — **Behalten (ausgeschrieben)**
**Geschichte:** Im Herbst bringen die Bauern ihr Korn in Säcken zum Speicher der Stadt, und die Bäcker holen dort
Säcke für ihr Brot. Der Speicher hat zehn Fächer, in jedes passt ein Sack. Bisher gibt es keine Ordnung. Die Bäcker
laufen den ganzen Tag hin und her und schauen nach, ob Korn da ist; oft ist keins da, und sie gehen mit leeren Händen
zurück. Bauern stehen mit vollen Karren vor einem vollen Speicher. Und gestern sahen zwei Bauern gleichzeitig das
letzte freie Fach, beide legten ihren Sack hinein, und einer platzte. Du bist der Hofgelehrte. Der Speichermeister
bittet dich um eine Ordnung.

(✓ = richtig)
1. Was ist am Hin- und Herlaufen der Bäcker schlecht?
   ✓ In der Zeit backen sie nicht, und meistens finden sie nichts. / Sie werden müde. / Sie stören die Bauern. /
   Nichts, Bewegung ist gesund.
2. Was ging bei den zwei Bauern schief?
   ✓ Beide sahen „frei“, bevor einer seinen Sack hineingelegt hatte. / Das Fach war zu klein. / Ein Bauer war zu
   langsam. / Der Speichermeister hat geschlafen.
3. Welche Ordnung hilft?
   ✓ Am Eingang hängt für jedes freie Fach eine Marke. Ein Bauer nimmt erst eine Marke, dann legt er seinen Sack ab;
   gibt es keine Marke, wartet er auf der Bank. Für jeden vollen Sack hängt eine Marke auf der anderen Seite, die
   nimmt der Bäcker. Wer einen Sack bringt oder holt, hängt eine Marke auf die andere Seite und läutet die Glocke,
   damit der Wartende kommt. / Mehr Fächer bauen. / Die Bauern kommen nur montags. / Ein Bäcker zieht in den Speicher.
4. Der Speichermeister will lieber tausend Fächer bauen, dann muss nie jemand warten. Was ist der Haken?
   ✓ Das Korn liegt lange herum und verdirbt; ein paar Fächer genügen, damit Bauern und Bäcker nicht dauernd
   aufeinander warten. / Kein Haken. / Die Bauern finden ihr Fach nicht mehr. / Die Glocke ist zu leise.
5. Wo gibt es das heute?
   ✓ In Programmen: Ein Teil legt Arbeit in eine Warteschlange, ein anderer holt sie heraus; ist sie voll, wartet der
   eine, ist sie leer, der andere. / Ein Lagerhaus mit Strichcodes. / Ein Kühlschrank. / Ein Briefkasten.

**Auflösung:** Erzeuger-Verbraucher-Problem mit begrenztem Puffer (Semaphoren).

## Nachrichten und Daten

### N1 Der Gruß am Turm — *Verbindungsaufbau* — **Behalten (ausgeschrieben)**
**Geschichte:** Burg Falkenstein liegt hoch über dem Tal. Boten rufen ihre Nachrichten zum Turm hinauf, ein Wächter
schreibt sie auf und ruft manchmal eine Antwort hinunter. Gestern kam ein Bote mit einer Warnung: Räuber im
Westwald! Er rief sie dreimal hinauf und ritt weiter. Doch der Wächter war gerade auf seiner Runde, niemand hat es
gehört. In der Nacht wurden zwei Händler im Westwald überfallen. Du bist der Hofgelehrte. Erfinde eine Regel, wie
Bote und Wächter ein Gespräch beginnen.

(✓ = richtig)
1. Was war das Problem?
   ✓ Der Bote hat einfach losgerufen, ohne zu wissen, ob jemand zuhört. / Er hat zu leise gerufen. / Der Wächter ist
   faul. / Die Nachricht war zu lang.
2. Erste Regel: Der Bote ruft „Hörst du mich?“, der Wächter ruft „Ja!“, dann kommt die Nachricht. Aber oft weht der
   Wind talwärts, und die Stimme des Wächters kommt unten nicht an. Was fehlt?
   ✓ Der Wächter weiß nicht, ob der Bote sein „Ja“ gehört hat, also ob seine Antworten unten ankommen. / Nichts, die
   Regel reicht. / Der Bote kennt den Namen des Wächters nicht. / Der Bote muss lauter rufen.
3. Welche Regel hilft?
   ✓ „Hörst du mich?“ – „Ich höre dich. Hörst du mich auch?“ – „Ich höre dich auch.“ Erst dann die Nachricht. /
   Viermal „Hörst du mich?“ rufen. / Der Wächter ruft zuerst. / Die Nachricht gleich zweimal rufen.
4. Ein Spaßvogel schickt hundert Jungen. Jeder ruft „Hörst du mich?“ und rennt weg. Was passiert?
   ✓ Der Wächter antwortet allen und wartet auf hundert dritte Rufe; die echten Boten kommen nicht dran. Er darf nur
   kurz warten und muss dann vergessen. / Nichts, er antwortet einfach. / Die Jungen erfahren Geheimnisse. / Der
   Wächter erkennt sie sofort.
5. Wo gibt es das heute?
   ✓ Jede Verbindung im Internet beginnt mit genau diesen drei kurzen Nachrichten, bevor Daten fließen; der Streich
   mit den Jungen ist ein bekannter Angriff. / Beim Einschalten des Fernsehers. / Beim Schreiben einer SMS. / Beim
   Aufladen des Handys.

**Auflösung:** Drei-Wege-Handschlag (TCP); der Streich heißt SYN-Flut.

### N2 Die gezählten Münzsäcke — *Prüfsumme* — **Streichen**
Steckt jetzt in S1 (Zwei Chroniken).

### N3 Das Register des Ausrufers — *Namen in Adressen übersetzen* — **Reserve (ausgeschrieben)**
**Geschichte:** Die Stadt Hohenfurt ist gewachsen: 5000 Häuser, und jedes hat eine Nummer im Türbalken. Die Leute
kennen einander aber nur bei Name und Viertel: „Gerold vom Fischmarkt“, „Witwe Agnes vom Domplatz“. Boten mit
Briefen irren tagelang durch die Gassen. Der Stadtrat stellt einen Ausrufer an, der ein dickes Buch führt: Name →
Hausnummer. Bald steht vor ihm eine Schlange bis zum Markt. Du bist der Hofgelehrte. Der Rat fragt dich, wie es
besser geht.

(✓ = richtig)
1. Warum braucht man beides, Namen und Nummern?
   ✓ Namen kann man sich merken, aber nur die Nummer zeigt den Weg zum Haus. / Nummern sind schöner. / Namen sind
   geheim. / Braucht man nicht, Namen reichen.
2. Warum ist die Schlange so lang?
   ✓ Ein einziger Ausrufer muss für alle 5000 Häuser antworten. / Er liest zu langsam. / Die Boten sind unhöflich. /
   Das Buch ist falsch sortiert.
3. Welche Ordnung hilft?
   ✓ Jedes Viertel bekommt einen eigenen Ausrufer für seine Häuser. Der oberste Ausrufer sagt nur noch: „Fischmarkt?
   Frag den Ausrufer am Fischmarkt.“ Und jeder Bote schreibt sich die Antworten auf und fragt bis zum Abend nicht noch
   einmal. / Zwei Ausrufer mit demselben Buch. / Jeder Bote lernt alle 5000 Häuser auswendig. / Die Häuser bekommen
   Namen statt Nummern.
4. Gerold vom Fischmarkt zieht mittags in ein anderes Haus. Was passiert an diesem Tag?
   ✓ Boten, die sich morgens die alte Nummer aufgeschrieben haben, gehen bis zum Abend zum alten Haus; darum gilt eine
   Notiz nur einen Tag. / Alle Boten wissen es sofort. / Gerold bekommt nie wieder Post. / Der oberste Ausrufer muss
   alle Bücher neu schreiben.
5. Wo gibt es das heute?
   ✓ Tippst du „wikipedia.org“ ein, fragt dein Gerät nach der Nummer des Rechners: erst die Stelle für „.org“, dann
   die für „wikipedia.org“; die Antwort merkt es sich eine Weile. / Beim Ausdrucken einer Seite. / Bei der Uhrzeit auf
   dem Handy. / Beim Speichern eines Fotos.

**Auflösung:** DNS (Domain Name System); die Merkdauer heißt TTL.

### N4 Die Poststationen — *Weiterleiten von Station zu Station* — **Behalten (ausgeschrieben)**
**Geschichte:** Im Königreich gibt es zwölf Poststationen, durch Straßen verbunden. Ein Brief wird von Station zu
Station weitergereicht, bis er ankommt. Bisher hängt in jeder Station die große Karte des Reiches, und der
Stationsmeister sucht darauf den Weg. Doch jedes Mal, wenn irgendwo eine Straße gebaut oder gesperrt wird, müssen alle
zwölf Karten neu gezeichnet werden, und solange zeigen manche noch den alten Stand. Du bist der Hofgelehrte. Die
Postmeisterin fragt dich, ob es auch ohne die große Karte geht.

(✓ = richtig)
1. Was ist an der großen Karte in jeder Station mühsam?
   ✓ Jede Änderung muss in alle zwölf Karten eingetragen werden. / Sie ist zu bunt. / Niemand kann Karten lesen. /
   Sie ist zu klein.
2. Welche Ordnung hilft?
   ✓ Jede Station führt nur eine Tafel, z. B. „Zum Kloster: über die Furt, 4 Tage“. Einmal die Woche sagt jede Station
   ihren Nachbarn, wie weit sie selbst von jedem Ort ist; jeder trägt den kürzesten Weg ein. / Jeder Reiter bekommt
   eine eigene Karte. / Jeder Brief geht über die Hauptstadt. / Jeder Brief wird an alle Nachbarn zugleich geschickt.
3. Station Eichenhof hat zwei Nachbarn. Die Mühle meldet: „Ich bin 2 Tage vom Kloster.“ Der Ritt zur Mühle dauert 3
   Tage. Die Furt meldet: „Ich bin 3 Tage vom Kloster.“ Der Ritt zur Furt dauert 1 Tag. Wohin schickt Eichenhof Briefe
   zum Kloster?
   ✓ Zur Furt: 1 + 3 = 4 Tage statt 3 + 2 = 5. / Zur Mühle, sie ist näher am Kloster. / An beide. / Egal, gleich
   schnell.
4. Die Brücke bei der Mühle stürzt ein. Was passiert in den Tagen danach?
   ✓ Die Mühle sagt es ihren Nachbarn, die ihren Nachbarn und so weiter; bis alle es wissen, gehen manche Briefe noch
   den alten Weg und müssen umkehren. / Alle Stationen wissen es sofort. / Die Briefe gehen für immer verloren. /
   Nichts, die Brücke spielt keine Rolle.
5. Wo gibt es das heute?
   ✓ So reichen Router im Internet deine Daten weiter: Keiner kennt das ganze Netz, jeder nur den besten nächsten
   Nachbarn. / So funktioniert ein Briefkasten. / So lädt ein Handy. / So druckt ein Drucker.

**Auflösung:** Routing (Distanzvektor-Verfahren).

### N5 Der Brief im Fluss — *Empfangsbestätigung* — **Behalten (ausgeschrieben)**
**Geschichte:** Das Kloster St. Gallus liegt jenseits des Dunkelwalds. Der Pfarrer der Stadt schickt jede Woche
Briefe hin: Bestellungen, Abrechnungen, Bitten. Der Weg führt über einen wilden Fluss, und manchmal rutscht ein Bote
aus und der Brief treibt davon. Der Pfarrer erfährt davon nie. Erst Wochen später kommt ein zorniger Brief vom
Kloster: „Wo bleibt das bestellte Wachs?“ Du bist der Hofgelehrte. Sorge dafür, dass jeder Brief irgendwann ankommt.

(✓ = richtig)
1. Erste Idee: jeden Brief zweimal schicken. Was ist der Haken?
   ✓ Doppelt so viel Arbeit, und trotzdem können beide im Fluss landen. / Kein Haken. / Das Kloster wird verwirrt. /
   Der Fluss verstopft.
2. Was fehlt dem Pfarrer eigentlich?
   ✓ Er erfährt nicht, ob ein Brief angekommen ist. / Ein schnellerer Bote. / Eine Brücke. / Besseres Pergament.
3. Welche Regel hilft?
   ✓ Jeder Brief bekommt eine Nummer. Das Kloster schickt für jeden Brief eine kurze Antwort: „Brief 7 erhalten.“
   Kommt nach vier Tagen keine Antwort, schickt der Pfarrer eine Abschrift. / Das Kloster schreibt einmal im Jahr
   zurück. / Briefe nur noch bei Niedrigwasser. / Jeder Brief wird dreimal geschickt.
4. Diesmal kommt Brief 7 an, aber die Antwort „Brief 7 erhalten“ fällt in den Fluss. Was passiert?
   ✓ Der Pfarrer schickt eine Abschrift; das Kloster sieht die Nummer 7, weiß, dass es den Brief schon hat, legt die
   Abschrift weg und antwortet noch einmal. / Das Kloster liefert das Wachs zweimal. / Der Pfarrer erfährt nie etwas.
   / Die Ordnung bricht zusammen.
5. Wo gibt es das heute?
   ✓ Eine Webseite reist in vielen kleinen nummerierten Päckchen; was fehlt, wird nachgeschickt, darum kommt sie
   vollständig an. / Beim Briefkasten an der Ecke. / Beim Fotografieren. / Beim Fernsehen über Antenne.

**Auflösung:** Empfangsbestätigung und erneutes Senden (TCP: ACK und Retransmission).

### N6 Die Kurzschrift des Mönchs — *Verdichten von Text* — **Behalten (ausgeschrieben)**
**Geschichte:** Im Kloster Lorsch schreibt Bruder Anselm die Chronik des Reiches ab. Pergament ist teuer, ein dickes
Buch kostet so viel wie ein Bauernhof. Anselm hat eine Idee: Wörter, die ständig vorkommen, schreibt er mit einem
kurzen Zeichen. „und“ wird „/“, „der“ wird „//“. Seine Abschrift ist ein Drittel dünner. Doch der Abt stößt beim
Lesen auf „///“ und weiß nicht weiter: Heißt das „und der“, „der und“ oder „und und und“? Du bist der Hofgelehrte.
Hilf Anselm, Pergament zu sparen, ohne dass etwas unlesbar wird.

(✓ = richtig)
1. Warum bekommen gerade häufige Wörter kurze Zeichen?
   ✓ Dort spart es am meisten, weil sie so oft vorkommen. / Weil sie wichtiger sind. / Weil sie sowieso kurz sind. /
   Weil seltene Wörter niemand liest.
2. Warum kann der Abt „///“ nicht lesen?
   ✓ Das Zeichen für „und“ ist zugleich der Anfang des Zeichens für „der“; man weiß nicht, wo ein Zeichen aufhört. /
   Die Tinte ist verwischt. / Der Abt kennt die Zeichen nicht. / Drei Striche sind zu viel.
3. Welche Regel hilft?
   ✓ Kein Zeichen darf der Anfang eines anderen sein, zum Beispiel „/“ für „und“, „-/“ für „der“, „--“ für „König“.
   Dann ist jede Stelle eindeutig. / Die Zeichen größer schreiben. / Die Zeichen nach dem Alphabet ordnen. / Nur noch
   ein einziges Zeichen benutzen.
4. Anselm schreibt jetzt eine Chronik über Drachen; „Drache“ steht in jedem Satz, „König“ kaum. Was tut er?
   ✓ Diese Chronik bekommt ihre eigene Zeichentafel vorn im Buch, und „Drache“ ein kurzes Zeichen. / Die alte Tafel
   passt immer. / Drachen darf man nicht abkürzen. / Er schreibt wieder alles aus.
5. Wo gibt es das heute?
   ✓ ZIP-Dateien und Bilder werden so kleiner: Häufiges bekommt kurze Zeichen. Auch beim Morsen ist das häufige E ein
   einziger Punkt. / Beim Kopieren einer Datei. / Beim Löschen alter Mails. / Beim Vergrößern eines Fotos.

**Auflösung:** Huffman-Kodierung (präfixfreier Code), Datenkompression.

### N7 Die Mühle läuft über — *Gegendruck* — **Behalten (ausgeschrieben)**
**Geschichte:** Nach der Ernte fahren die Bauern von zwanzig Höfen ihr Korn zur Mühle am Bach. Die Mühle mahlt zehn
Säcke am Tag, die Höfe bringen dreißig. Der Hof der Mühle füllt sich, Säcke stapeln sich im Regen, und nach einer Woche
schimmelt das Korn ganz unten. Die Bauern sind wütend, der Müller verzweifelt. Du bist der Hofgelehrte. Der Müller
bittet dich um Rat.

(✓ = richtig)
1. Erste Idee: einen größeren Hof mit Dach bauen. Was ist der Haken?
   ✓ Er füllt sich nur später; solange mehr kommt als gemahlen wird, wächst der Berg immer weiter. / Kein Haken. /
   Dächer sind teuer. / Die Bauern finden die Mühle nicht.
2. Was ist das eigentliche Problem?
   ✓ Die Höfe erfahren nicht, dass die Mühle nicht nachkommt; sie liefern einfach weiter. / Der Müller ist zu langsam.
   / Es regnet zu viel. / Das Korn ist schlecht.
3. Welche Ordnung hilft?
   ✓ Die Mühle gibt jeden Morgen zehn Marken aus. Ein Karren darf nur mit Marke losfahren; ohne Marke bleibt das Korn
   trocken in der Scheune des Hofes. / Die Bauern fahren langsamer. / Jeder Hof bringt nur einen Sack. / Der Müller
   mahlt schneller.
4. Auch die Scheunen der Höfe werden voll. Was nun?
   ✓ Dann müssen auch die Höfe bremsen, etwa später dreschen; das Warten wandert Schritt für Schritt nach hinten, bis
   dorthin, wo es nicht schadet. / Die Mühle muss doch alles annehmen. / Die Marken abschaffen. / Das Korn in den Bach
   kippen.
5. Wo gibt es das heute?
   ✓ Beim Herunterladen sagt dein Gerät dem Server ständig, wie viel es gerade noch aufnehmen kann; der Server schickt
   nie mehr. / Beim Laden des Akkus. / Beim Wecker. / Beim Fotografieren.

**Auflösung:** Gegendruck (Backpressure), Flusskontrolle.

### N8 Der Pferdehandel — *alles oder nichts* — **Behalten (ausgeschrieben)**
**Geschichte:** Auf dem Markt in Ulmenau verkauft Händler Ruprecht sein Pferd an Händler Volkmar, für 30 Gulden.
Ruprecht übergibt das Pferd, Volkmar sagt: „Das Gold hole ich aus meiner Herberge.“ Auf dem Weg wird ihm der
Geldbeutel gestohlen. Jetzt hat Ruprecht weder Pferd noch Gold, und Volkmar kann nicht zahlen. Es gibt Streit auf dem
ganzen Markt. Der Marktvogt ruft dich, den Hofgelehrten: „Ich will eine Ordnung, damit so etwas bei keinem Geschäft
mehr passiert.“

(✓ = richtig)
1. Was ist schiefgegangen?
   ✓ Der Handel ist nur halb geschehen: Das Pferd ist weg, das Gold nicht da. / Ruprecht war zu gutgläubig. / Das
   Pferd war zu teuer. / Nur der Dieb ist schuld.
2. Erste Idee: Der Käufer zahlt immer zuerst. Hilft das?
   ✓ Nein, dann trägt eben der Käufer die Gefahr: Der Verkäufer kann mit dem Gold verschwinden. / Ja, Problem gelöst.
   / Ja, Gold ist sicherer als Pferde. / Ja, wenn er schnell zahlt.
3. Welche Ordnung hilft?
   ✓ Beide geben Pferd und Gold dem Notar. Erst wenn beides da ist, gibt er beides weiter; fehlt etwas, bekommt jeder
   sein Eigenes zurück. / Geschäfte nur noch unter Freunden. / Ein Wächter begleitet jeden Käufer. / Nur noch
   Tauschhandel.
4. Mitten in einer Übergabe bricht im Amt Feuer aus, der Notar flieht. Wie weiß er danach, was noch zu tun ist?
   ✓ Er schreibt vor jedem Schritt in sein Buch, was er gleich tun wird; danach liest er nach und bringt den Handel zu
   Ende oder macht ihn rückgängig. / Er erinnert sich schon. / Er fragt die Händler. / Er fängt alle Geschäfte von
   vorn an.
5. Wo gibt es das heute?
   ✓ Bei einer Überweisung wird das Geld bei dir abgebucht und beim anderen gutgeschrieben, beides oder keins; es
   verschwindet nie dazwischen. / Beim Bargeld im Portemonnaie. / Beim Sparschwein. / Beim Drucken des Kontoauszugs.

**Auflösung:** Transaktion (Atomarität: alles oder nichts), Protokoll vor dem Handeln (Write-Ahead-Log).

### N9 Der Katalog der Bibliothek — *Verzeichnis* — **Behalten (ausgeschrieben)**
**Geschichte:** Die Bibliothek des Klosters Reichenau hat 10.000 Bücher, aufgestellt in der Reihenfolge, in der sie
angekommen sind. Wer etwas über Drachen wissen will, fragt Bruder Notker, und Notker geht alle Regale ab, Buch für
Buch. Das dauert drei Tage. Jeden Tag kommen neue Gelehrte mit Fragen, und die Liste wird immer länger. Du bist der
Hofgelehrte. Hilf Notker.

(✓ = richtig)
1. Warum dauert es so lange?
   ✓ Notker muss jedes Mal alle 10.000 Bücher ansehen, weil nichts verrät, wo die Drachenbücher stehen. / Notker liest
   zu langsam. / Die Regale sind zu hoch. / Es gibt zu wenige Drachenbücher.
2. Erste Idee: alle Bücher nach Thema umstellen. Was ist der Haken?
   ✓ Ein Buch steht nur an einem Platz: Ein Buch über Drachen und Ritter kann nicht in beiden Regalen stehen. Und
   morgen fragt jemand nach dem Verfasser. / Kein Haken. / Bücher darf man nicht bewegen. / Die Bücher werden schmutzig.
3. Welche Ordnung hilft?
   ✓ Ein Kasten mit Karteikarten, nach Thema sortiert: „Drachen: Regal 4, Regal 17, Regal 203.“ Ein Buch über Drachen
   und Ritter bekommt einfach zwei Karten. Für die Verfasser gibt es einen zweiten Kasten. / Notker lernt alles
   auswendig. / Zwei Mönche suchen gemeinsam. / Nur noch Bücher über ein Thema kaufen.
4. Jede Woche kommen 50 neue Bücher. Was kostet der Kasten jetzt?
   ✓ Für jedes neue Buch müssen Karten geschrieben und einsortiert werden: Suchen geht schnell, Einräumen dauert
   länger. / Nichts. / Der Kasten muss jedes Mal neu gebaut werden. / Neue Bücher kann man nicht mehr finden.
5. Wo gibt es das heute?
   ✓ Ein Online-Shop sucht unter Millionen Artikeln in Sekundenbruchteilen, weil seine Datenbank eigene
   „Karteikästen“ führt und nicht alles durchgehen muss. / Beim Papierkorb. / Beim Bildschirmschoner. / Bei der
   Lautstärke.

**Auflösung:** Index (in Datenbanken).

### N10 Leuchtfeuer im Nebel — *Fehler erkennen und beheben* — **Behalten (ausgeschrieben)**
**Geschichte:** Vom Grenzposten bis zur Burg stehen vier Feuerstellen auf einem Hügel. Jeden Abend meldet der Posten
damit vier Dinge, jedes mit Ja oder Nein: Feuer an heißt Ja, kein Feuer heißt Nein. Feuer 1: Feinde gesichtet. Feuer
2: von Norden. Feuer 3: mehr als hundert. Feuer 4: mit Reitern. Im Herbstnebel liest der Wächter auf der Burg manchmal
ein Feuer falsch. Letzte Woche rief er Alarm wegen hundert Reitern aus dem Norden. Es waren drei Hirten. Du bist der
Hofgelehrte. Mach die Meldung sicher.

(✓ = richtig)
1. Erste Idee: jede Feuerstelle dreimal nebeneinander; was zwei von dreien zeigen, gilt.
   ✓ Das funktioniert, braucht aber dreimal so viel Holz und Wachen. / Das hilft nicht. / Dann sieht man gar nichts
   mehr. / Dann kann man nur noch Nein melden.
2. Zweite Idee: ein fünftes Feuer, das brennt, wenn von den vier eine ungerade Zahl brennt. Was bringt es?
   ✓ Der Wächter merkt, dass etwas falsch gelesen wurde, aber nicht, welches Feuer. / Er weiß genau, welches falsch
   ist. / Nichts. / Es verdoppelt die Fehler.
3. Die Lösung: Die vier Feuer stehen im Quadrat, 1 und 2 oben, 3 und 4 unten. Dazu kommen vier Prüffeuer, eins für
   jede Reihe und eins für jede Spalte; jedes brennt, wenn in seiner Reihe oder Spalte genau ein Feuer brennt. Der
   Wächter sieht: Das Prüffeuer der unteren Reihe passt nicht, das der rechten Spalte auch nicht. Welches Feuer hat
   er falsch gelesen?
   ✓ Feuer 4, unten rechts, wo sich beide kreuzen. / Feuer 1. / Feuer 3. / Das kann man nicht wissen.
4. In einer sehr dichten Nacht liest der Wächter zwei Feuer falsch. Was nun?
   ✓ Dann hilft das Quadrat nicht mehr sicher: Oft merkt er noch, dass etwas nicht stimmt, aber nicht mehr, was; er
   schickt einen Reiter. / Das Quadrat behebt jeden Fehler. / Zwei Fehler heben sich immer auf. / Dann brennen alle
   Prüffeuer.
5. Wo gibt es das heute?
   ✓ Ein QR-Code lässt sich auch mit Kratzer oder Fleck noch lesen, weil zusätzliche Prüfstellen verraten, was fehlt.
   / Beim Lichtschalter. / Beim Kassenbon. / Bei der Taschenlampe.

**Auflösung:** Fehlerkorrigierende Codes (Prüfbits; Hamming-Code, in QR-Codes Reed-Solomon).

## Theoretische Informatik

### T1 Das Klopfzeichen — *Zustandsautomat* — **Behalten (ausgeschrieben)**
**Geschichte:** Unter der Burg liegt ein geheimer Weinkeller. Seine Tür öffnet sich nur auf das Klopfzeichen klopf,
klopf, Pause, klopf. Zimmermann Berthold hat dafür einen Riegel mit einem Zeiger gebaut. Der Zeiger hat vier
Stellungen: „Anfang“, „1 klopf gehört“, „2 klopf gehört“, „Pause gehört“. Bei jedem Klopfen oder jeder Pause rückt er
weiter. Steht er auf „Pause gehört“ und es klopft, springt der Riegel auf. Doch gestern klopfte der Mundschenk aus
Versehen dreimal hintereinander, und seitdem klemmt die Tür. Du bist der Hofgelehrte. Hilf Berthold.

(✓ = richtig)
1. Was muss sich die Tür merken?
   ✓ Nur, bei welchem Schritt sie gerade ist: die Stellung des Zeigers, nicht alles, was je geklopft wurde. / Jedes
   Klopfen seit dem Bau. / Wer geklopft hat. / Wie laut geklopft wurde.
2. Warum klemmt die Tür?
   ✓ Berthold hat nie festgelegt, wohin der Zeiger geht, wenn bei „2 klopf gehört“ noch ein Klopfen kommt. / Der
   Mundschenk klopfte zu fest. / Der Riegel ist verrostet. / Dreimal klopfen ist verboten.
3. Welche Regel hilft?
   ✓ Für jede Stellung und jedes Zeichen (Klopfen oder Pause) wird festgelegt, wohin der Zeiger geht, ohne Lücke; was
   nicht passt, schickt ihn zurück auf „Anfang“. / Dreimal klopfen verbieten. / Einen stärkeren Riegel einbauen. / Die
   Tür offen lassen.
4. Berthold legt fest: Kommt bei „2 klopf gehört“ noch ein Klopfen, bleibt der Zeiger auf „2 klopf gehört“. Öffnet
   sich die Tür jetzt bei klopf, klopf, klopf, Pause, klopf?
   ✓ Ja: Nach drei Klopfen steht der Zeiger auf „2 klopf gehört“, dann Pause, dann klopf, und der Riegel springt auf.
   / Nein, drei Klopfen sind falsch. / Nur beim zweiten Versuch. / Nein, die Tür klemmt wieder.
5. Wo gibt es das heute?
   ✓ Ein Getränkeautomat, der sich merkt, wie viel Geld schon drin ist, oder eine Ampel: wenige Stellungen und für
   jede eine feste Regel, was als Nächstes kommt. / Ein Buch. / Ein Spiegel. / Ein Kissen.

**Auflösung:** Endlicher Automat (Zustandsautomat).

### T2 Das Zollbuch von Kaub — *Muster in Text* — **Streichen**
Zwei Fassungen verworfen: Als Prüfung gegen Schmuggler ergibt ein Formmuster keinen Sinn (man schreibt einfach eine
Zahl dazu); als Suche im Zollbuch überzeugt es auch nicht.

### T3 Tellerstapel und Brotschlange — *Stapel und Schlange* — **Behalten (ausgeschrieben)**
**Geschichte:** In der Burgbäckerei ist morgens Gedränge. Bäcker Gottfried hat eine eigene Art: Er bedient immer den,
der zuletzt hereingekommen ist, der ruft ja am lautesten. Wer früh kommt, wird immer weiter nach hinten gedrängt; die
Magd Grete kam bei Sonnenaufgang und steht mittags noch da. Nebenan in der Spülküche geht dagegen alles gut: Gewaschene
Teller kommen oben auf den Stapel, und wer einen braucht, nimmt den obersten. Du bist der Hofgelehrte. Bring Ordnung
in die Burgküche.

(✓ = richtig)
1. Warum wartet Grete so lange?
   ✓ Wer zuletzt kommt, wird zuerst bedient; solange neue Kunden kommen, ist sie nie dran. / Sie ist zu leise. /
   Gottfried mag sie nicht. / Das Brot ist aus.
2. Welche Ordnung passt in die Bäckerei?
   ✓ Eine Reihe: Wer zuerst kommt, wird zuerst bedient. / Wer am lautesten ruft. / Wer am meisten kauft. / Wer zuletzt
   kommt, wie bisher.
3. Und warum ist der Tellerstapel in der Spülküche trotzdem richtig?
   ✓ Bei Tellern ist egal, welcher genommen wird, und oben nehmen ist am einfachsten. / Weil Teller gerechter behandelt
   werden müssen. / Weil Teller nicht warten können. / Er ist falsch, auch dort braucht es eine Reihe.
4. Koch Ulrich backt eine Pastete. Dafür braucht er Teig, für den Teig Mehl, für das Mehl geht er zur Mühle. Jede
   halbe Arbeit legt er oben auf seinen Tisch. Womit wird er zuerst fertig?
   ✓ Mit dem, was er zuletzt begonnen hat: erst das Mehl, dann der Teig, dann die Pastete, wie beim Tellerstapel. /
   Mit der Pastete. / Mit dem Teig. / Mit allem gleichzeitig.
5. Wo gibt es das heute?
   ✓ „Rückgängig“ nimmt deine letzte Änderung zuerst zurück, wie ein Stapel; der Drucker druckt Aufträge in der
   Reihenfolge, in der sie kamen, wie eine Reihe. / Ein Kalender. / Ein Lineal. / Eine Uhr.

**Auflösung:** Stapel (Stack: zuletzt hinein, zuerst heraus) und Warteschlange (Queue: zuerst hinein, zuerst heraus).

### T4 Das Gold des Drachen — *halbierend suchen* — **Behalten (ausgeschrieben)**
**Geschichte:** Im Glutberg haust der alte Drache Glutzahn. Er hat den Knecht Hans gefangen und spricht: „Ich habe
zwischen 1 und 1000 Goldstücke. Rate die Zahl, dann darfst du gehen. Nach jedem Versuch sage ich dir nur ‚mehr‘ oder
‚weniger‘. Aber bei Sonnenuntergang habe ich Hunger.“ Hans rät: 1? „Mehr.“ 2? „Mehr.“ 3? „Mehr.“ Die Sonne steht schon
tief. Du bist der Hofgelehrte und darfst Hans einen Rat zurufen.

(✓ = richtig)
1. Wie oft muss Hans auf seine Art schlimmstenfalls raten?
   ✓ 1000-mal. / 10-mal. / 100-mal. / 500-mal.
2. Welcher Rat hilft?
   ✓ Immer die Mitte dessen raten, was noch möglich ist: zuerst 500; bei „mehr“ dann 750, bei „weniger“ 250, und so
   weiter. / In Zehnerschritten raten. / Mit 1000 anfangen und rückwärts. / Zufällige Zahlen raten.
3. Wie oft muss Hans damit höchstens raten?
   ✓ 10-mal: Jeder Versuch halbiert, was übrig ist, 1000, 500, 250 …, nach zehnmal Halbieren bleibt eine Zahl. /
   100-mal. / 500-mal. / 1000-mal.
4. Der Drache grinst: „Es können auch bis zu eine Million sein.“ Wie oft muss Hans jetzt höchstens raten?
   ✓ 20-mal: tausendmal mehr Gold, aber nur doppelt so viele Versuche. / 1000-mal. / 2000-mal. / 10.000-mal.
5. Wo gibt es das heute?
   ✓ Wer im dicken Wörterbuch ein Wort sucht, schlägt in der Mitte auf und macht in der richtigen Hälfte weiter;
   Computer suchen in sortierten Listen genauso. / Beim Würfeln. / Beim Lotto. / Beim Kopfrechnen.

**Auflösung:** Binäre Suche.

### T5 Die Urkunden nach dem Hochwasser — *Sortieren, wie Arbeit mit der Menge wächst* — **Behalten (ausgeschrieben)**
**Geschichte:** Das Hochwasser hat das Archiv der Abtei überschwemmt. 1000 Urkunden wurden gerettet, aber sie liegen
als wilder Haufen auf dem Boden. Jede trägt ein genaues Datum, und der Abt will sie wieder nach Datum geordnet im
Schrank haben. Bruder Leo geht so vor: Er sucht im ganzen Haufen die älteste Urkunde und legt sie in den Schrank. Dann
sucht er im ganzen restlichen Haufen wieder die älteste, und so weiter. Nach zwei Tagen hat er 60 Urkunden eingeordnet.
Du bist der Hofgelehrte, und dir stehen acht Novizen zur Verfügung.

(✓ = richtig)
1. Warum dauert Leos Art so lange?
   ✓ Für jede einzelne Urkunde muss er den ganzen restlichen Haufen durchsehen, zusammen fast eine halbe Million
   Blicke. / Leo liest zu langsam. / Die Urkunden sind nass. / Der Schrank ist zu klein.
2. Wie viel länger bräuchte Leo bei 2000 Urkunden?
   ✓ Etwa viermal so lange: doppelt so viele Urkunden, und jedes Mal ein doppelt so großer Haufen. / Doppelt so lange.
   / Genauso lange. / Achtmal so lange.
3. Welcher Weg hilft?
   ✓ Jeder Novize ordnet einen kleinen Stapel. Dann führen je zwei ihre geordneten Stapel zusammen, dann wieder je
   zwei, bis nur noch ein Stapel übrig ist. / Alle Novizen suchen gemeinsam die älteste im ganzen Haufen. / Die
   Urkunden nach Farbe sortieren. / Den Haufen trocknen lassen und warten.
4. Zwei Novizen haben je einen geordneten Stapel, die älteste Urkunde liegt oben. Wie führen sie die Stapel zusammen?
   ✓ Sie vergleichen nur die beiden obersten Urkunden und legen die ältere auf den neuen Stapel; dann wieder die beiden
   obersten, und so weiter. / Sie vergleichen jede mit jeder. / Sie legen einen Stapel einfach auf den anderen. / Sie
   nehmen abwechselnd eine von jedem Stapel.
5. Wo gibt es das heute?
   ✓ Klickst du in einer Tabelle mit Millionen Zeilen auf „Sortieren“, ist sie im Nu fertig, weil das Programm so
   zusammenführt, statt immer den ganzen Rest zu durchsuchen. / Beim Geldzählen. / Beim Abwaschen. / Beim Würfeln.

**Auflösung:** Sortieren durch Mischen (Mergesort); bei 1000 Stück etwa 10.000 Vergleiche statt einer halben Million.

### T6 Der schnellste Weg zum Kloster — *kürzester Weg* — **Behalten (ausgeschrieben)**
**Geschichte:** Bote Hans soll eine dringende Botschaft von der Burg zum Kloster bringen. Es gibt vier Straßen:
Burg–Dorf 1 Stunde, Burg–Mühle 3 Stunden, Dorf–Kloster 9 Stunden (durch den Sumpf), Mühle–Kloster 2 Stunden. Hans hat
eine Regel: An jeder Kreuzung nimmt er die kürzeste Straße. Du bist der Hofgelehrte. Prüfe seine Regel.

(✓ = richtig)
1. Welchen Weg nimmt Hans mit seiner Regel, und wie lange braucht er?
   ✓ Burg–Dorf–Kloster, 10 Stunden. / Burg–Mühle–Kloster, 5 Stunden. / Burg–Dorf, 1 Stunde. / Burg–Mühle–Dorf–Kloster.
2. Warum versagt seine Regel?
   ✓ Er schaut nur einen Schritt weit: Ein kurzes erstes Stück kann zu einem langen Rest führen. / Er ist zu langsam. /
   Die Karte ist falsch. / Die Straßen sind gesperrt.
3. Der Hofgelehrte rechnet so: Er notiert für jeden Ort die beste bisher bekannte Zeit ab der Burg. Dann nimmt er immer
   den Ort mit der kleinsten Zeit, der noch nicht fertig ist, hält ihn für fertig und rechnet von dort die Nachbarn
   neu. Bisher: Burg 0, Dorf 1, Mühle 3; das Dorf ist fertig, Kloster über das Dorf 10. Was kommt als Nächstes?
   ✓ Die Mühle mit 3 Stunden ist der nächste Ort; von dort ist das Kloster in 3 + 2 = 5 Stunden, besser als 10. / Das
   Kloster mit 10, fertig. / Zurück zur Burg. / Das Dorf noch einmal.
4. Die Straße Mühle–Kloster ist wegen Hochwasser gesperrt. Was nun?
   ✓ Neu rechnen: Jetzt ist Burg–Dorf–Kloster mit 10 Stunden der schnellste Weg. / Hans kommt gar nicht mehr hin. / Es
   bleibt bei 5 Stunden. / Burg–Mühle–Dorf–Kloster.
5. Wo gibt es das heute?
   ✓ Ein Navi rechnet so den schnellsten Weg aus, und rechnet neu, wenn eine Straße gesperrt ist. / Ein Kompass. / Eine
   Landkarte aus Papier. / Eine Uhr.

**Auflösung:** Kürzeste Wege (Dijkstra-Algorithmus).

### T7 Die Garderobenmarken — *Schubfachprinzip* — **Streichen**
In ausgeschriebener Fassung (300 Gäste, zweistellige Marken) verworfen.

## Sonstiges

### O1 Der Kriegsrat mit dem Verräter — *Einigung trotz Lügnern* — **eher Streichen**
Hält, aber „warum vier Feldherren und nicht drei“ ist ohne Rechnung kaum zu erklären. Reserve.

### O2 Die Glockenkasse — *gefahrlos wiederholen* — **Behalten (ausgeschrieben)**
**Geschichte:** Abt Bernward sammelt für eine neue Glocke. Jeden Monat schickt er einen Boten zum Schatzmeister in der
Stadt: „Lege 10 Taler in die Glockenkasse.“ Diesmal kommt keine Bestätigung zurück. Ist der Bote verloren gegangen? Der
Abt schickt sicherheitshalber einen zweiten Boten mit demselben Auftrag. Bei der Abrechnung zeigt sich: Beide kamen an,
der Schatzmeister hat 20 Taler eingelegt, und dem Kloster fehlt das Geld für Brennholz. Du bist der Hofgelehrte.

(✓ = richtig)
1. Warum hat der Abt den zweiten Boten geschickt?
   ✓ Ohne Antwort konnte er nicht wissen, ob der Auftrag angekommen war; keine Antwort heißt nicht, dass nichts
   geschah. / Er hatte den ersten vergessen. / Er wollte 20 Taler geben. / Der Schatzmeister verlangt immer zwei Boten.
2. Einfach nie nachschicken?
   ✓ Dann fehlen die 10 Taler, wenn der erste Bote wirklich verloren ging. / Ja, Problem gelöst. / Ja, Boten sind
   teuer. / Ja, der Schatzmeister merkt sich alles.
3. Welchen Auftrag darf man gefahrlos doppelt schicken?
   ✓ „Die Glockenkasse soll jetzt 110 Taler enthalten.“ Kommt das zweimal an, sind trotzdem 110 Taler drin. / „Lege 10
   Taler hinein.“ / „Lege 5 Taler hinein“, zweimal geschickt. / „Lege so viel hinein, wie du willst.“
4. Der Auftrag „Kaufe ein Fass Wein“ lässt sich nicht so umschreiben. Was hilft?
   ✓ Jeder Auftrag bekommt eine Nummer; der Schatzmeister hakt erledigte Nummern ab und tut nichts, wenn dieselbe
   Nummer noch einmal kommt. / Gar keine Aufträge mehr schicken. / Zwei Fässer kaufen und eins zurückgeben. / Den Boten
   schneller laufen lassen.
5. Wo gibt es das heute?
   ✓ Klickst du im Online-Shop zweimal auf „Jetzt bezahlen“, weil die Seite hängt, wird trotzdem nur einmal abgebucht,
   weil die Bestellung eine Nummer hat. / Beim Doppelklick auf ein Symbol. / Beim Wecker mit Schlummertaste. / Beim
   zweimal Klingeln an der Tür.

**Auflösung:** Idempotenz (gefahrlos wiederholbare Aufträge), Auftragsnummern.

### O3 Die Liste am Stadttor — *schnelles „sicher nicht“* — **Behalten (ausgeschrieben)**
**Geschichte:** Ans Stadttor von Augsburg kommt eine Liste mit 10.000 Namen von Verbannten, die die Stadt nicht betreten
dürfen. Die Torwache soll jeden Reisenden prüfen. Doch das Blättern in der dicken Liste dauert für jeden eine
Viertelstunde, und am Markttag staut es sich vor dem Tor bis zum Fluss. Fast alle Reisenden sind harmlos. Du bist der
Hofgelehrte. Mach die Prüfung schneller.

(✓ = richtig)
1. Erste Idee: Die Wachen lernen die Liste auswendig.
   ✓ Unmöglich bei 10.000 Namen. / Gute Idee. / Nur die Namen mit A. / Nur am Markttag.
2. Lösung: ein Steckbrett mit drei Reihen: Anfangsbuchstabe (A–Z), Endbuchstabe (A–Z), Anzahl der Buchstaben (1–20).
   Für jeden Verbannten steckt man drei Stifte, für „Gunter“ also bei G, bei R und bei 6. Eine Reisende heißt
   „Gisela“: Bei G steckt ein Stift, beim Endbuchstaben A nicht. Was weiß die Wache?
   ✓ Gisela ist sicher nicht verbannt, sonst stünde dort ein Stift; sie darf ohne Blättern durch. / Gisela ist
   verbannt. / Man muss trotzdem blättern. / Gar nichts.
3. Ein Reisender heißt „Gerhard“: Bei G, D und 7 stecken Stifte. Ist er verbannt?
   ✓ Vielleicht: Die Stifte können auch von anderen Namen stammen, etwa „Gebhard“. Nur jetzt schaut die Wache in die
   dicke Liste. / Sicher verbannt. / Sicher nicht. / Er wird ohne Prüfung abgewiesen.
4. Ein Verbannter wird begnadigt. Darf man seine Stifte ziehen?
   ✓ Nein: Andere Verbannte nutzen dieselben Stifte, sonst käme vielleicht ein echter Verbannter durch. Der
   Begnadigte landet eben bei „vielleicht“ und wird in der Liste geprüft. / Ja, einfach ziehen. / Nur den ersten Stift.
   / Ein neues Brett bauen, jedes Mal.
5. Wo gibt es das heute?
   ✓ Dein Browser prüft blitzschnell, ob eine Webseite auf der Liste gefährlicher Seiten stehen könnte, und fragt nur
   bei „vielleicht“ genauer nach. / Bei der Akku-Anzeige. / Beim Taschenrechner. / Beim Wetterbericht.

**Auflösung:** Bloom-Filter.

---

## Reserve (nicht ausgearbeitet)
Großes Archiv, kleines Pult (zu nah an C8), Garderobenmarken, Uhren und Reihenfolge, Aufräumen nicht mehr gebrauchter
Dinge, Rekursion.

## Ergebnis

**Behalten, ausgeschrieben (22):** S3 Das Schnappschloss, S5 Der Räuber an der Furt, S10 Die Hochzeitsbanner,
C6 Der Kanzler und der Küchenjunge, C7 Die Sanduhr der Audienz, C8 Das Regal des Herolds, C9 Der Kornspeicher,
N1 Der Gruß am Turm, N4 Die Poststationen, N5 Der Brief im Fluss, N6 Die Kurzschrift des Mönchs, N7 Die Mühle läuft
über, N8 Der Pferdehandel, N9 Der Katalog der Bibliothek, N10 Leuchtfeuer im Nebel, T1 Das Klopfzeichen,
T3 Tellerstapel und Brotschlange, T4 Das Gold des Drachen, T5 Die Urkunden nach dem Hochwasser, T6 Der schnellste Weg
zum Kloster, O2 Die Glockenkasse, O3 Die Liste am Stadttor.

**Es fehlen 2 für 24.** Kandidaten:
- offen, nicht abgestimmt: C1 Tintenfass und Feder, C2 Zwei Schreiber (beide ausgeschrieben), C3 Der Redestab,
  C5 Der vergessene Bittsteller (nur Kurzfassung)
- Reserve: S6 Das Losungsbüchlein, N3 Das Register des Ausrufers (ausgeschrieben), O1 Der Kriegsrat mit dem Verräter

**Gestrichen:** S1, S2, S4, S7, S8, S9, S11, C4, N2, T2, T7.

Die Reihenfolge der Türchen (leicht → schwer, Themen gemischt) ist noch nicht festgelegt. S5 erklärt die
Schnappschlösser selbst und hängt nicht von S3 ab.
