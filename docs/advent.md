# Adventskalender (advent calendar)

24 doors, one opens each day in December. Every door is a small game of its own with a story set in olden times; the
player decides, there are no points, stars or scores (success shows in the game itself). The content of the doors is
planned in [advent-interactive.md](advent-interactive.md) (the written-out versions are binding).

**Status: frame, the Zeitleiste, the Karte des Reiches, the Warteschlange, the Fadenbrett and the doors T4, S13, C2, N12, S3, T14, N6 and C7 built, the other 16 doors not yet**; the route is `#/advent`, listed first under "Spiele"
on Home. The calendar is German only; its Home card is translated.

## Which day, which door

- `web/src/advent/calendar.ts`, `DAY_TO_DOOR`: day → door code. **Provisional order** (T4 on day 1); the rules kept so
  far: map days (S3, S5, T6) and timeline days (C1, C2) not next to each other, S5 after S3 (a unit test checks them).
- `web/src/advent/doors/index.ts`, `DOORS`: the doors that are built. A day whose door is not built shows "wird noch
  gebaut" once its date has come.

## The calendar: a binary fir

The overview `#/advent` hangs the doors on a Christmas tree that is a binary tree (`web/src/advent/tree.ts`, drawn by
`web/src/advent/tree-view.ts`): rows of 1, 2, 3, 5, 6, 7 doors from the top, door 24 alone under the star, days 1–23
filling the rows bottom-up and left to right (1–7 on the bottom row), so the calendar grows toward the star. Every door
has at most two children, each one row lower and at most one door to the side; the edges are drawn as fir twigs
(brown core, needles), behind them the fir's tiers, below trunk, a wooden tub and snow. The star shines once day 24
is open. Doors: wood (locked; dashed when open by date but not built), cream (open), lit gold with ✓ (played, like a
candle), today's door with a glowing ring (it pulses; with reduced motion it stays still). The doors are buttons laid over the
drawing in percent, list items in day order; the title of a playable door is in its label and tooltip (no titles on
the tree, the doors are too small on a phone: 44 px on a Pixel 7). The status line above the tree names today's door
when it is built ("Heute ist der 8. Dezember: Türchen 8 ist offen – Die Sanduhr der Audienz."). A unit test checks the
tree's shape.

### Die Lichterkette

A small game on the same fir, always playable (no date: November, December and after Christmas alike), entered by
the "Lichterkette" button by the tub (`#/advent` stays the calendar first). It opens its own view (header
"Lichterkette", back to the calendar) with the tree and below it one card and one button, all on one phone screen. The
doors still open (or say "Geduld!") as in the calendar; opened doors keep their ✓ but lose their candle glow there,
so only a lit candle glows (the door shines warm under its flame); today's ring does not pulse there, to keep it calm;
the flame never opens a door. Logic in `web/src/advent/lights.ts`, view in
`web/src/advent/lights-view.ts`.

- **What it is:** a wick (Schnur) runs from candle to candle; lit, a flame runs along it, each candle gets a flame and a
  halo and a soft chime (rising), the last candle's flame jumps to the star if it is 24 (right under the star), else
  goes out with a puff (and a red dashed ring when that is not where the wish wanted it). The order is tree traversal
  (pre-, in-, post-order: depth first; level order: breadth first), named only in "Was steckt dahinter?": at every candle the card says what comes first: the candle itself, the left branch or the
  right branch (each branch is laid by the same rule). Left/right: of two children the one further left; a single
  child by the side it hangs to (straight below counts as left).
- **Every wish has a reason** the figure says in its bubble (≤ 12 words) that makes the order logical: the star
  shines only when everything below it burns (postorder: the whole after its parts); the children are small and reach only the
  bottom (start in a corner); every candle passes its light on to its branches (preorder: the parent before its
  children); the children's greeting must read in order (inorder).
- **Steps, one at a time:** (1) the Küster's wick lies row by row from the top; his wish "Der Stern leuchtet erst,
  wenn alles unter ihm brennt" and an "Ende" tag at the star; only "Anzünden" (pulsing until used once); the flame ends at 7, "Pff!", the
  tag turns ✗. (2) The wick comes off and the card appears: tap the parts in order (after two the third follows;
  the third pops as it sets itself; tapping the first or second of a full order starts over with it, "Von vorn",
  tapping the third changes nothing); each tap outlines on the tree what the part means at the top (candle
  24 in gold, the whole left branch in blue, the right one in pink, the card's tiles carry the same colours); the
  bubble follows ("Und was kommt als Zweites?", then "Erst links, dann rechts, dann die Kerze. Zünd an!"); the wick
  is laid at once (drawn from start to end, a small waiting flame where it begins), then "Anzünden". Every new wish
  starts with an empty card; the button keeps its place when it is gone, so the card never moves under a finger. Star last needs both branches before the candle (two orders work).
  (3) The children's wish ("Wir sind klein: Anfang unten bei Kerze 7"): start at the bottom corner the player's wick did *not* start
  from, star last (so the branches must be swapped). (4) The Küster on the ladder ("Jede Kerze reicht ihr Licht an ihre
  Äste. Zuletzt zu den Kindern!"): start at 24, end with the children (candle first, the other branch first). (5) The children's
  greeting: a letter on every candle (a small badge at its lower left corner) and a ribbon on the tub with "SCHÖNE
  WEIHNACHT EUCH ALLEN" faint; as the flame passes, each candle's letter fills the next place on the ribbon (gold if
  right, red and struck through if not; "Da steht „SCÖNHE…“. Das kann keiner lesen!"). The letters hang like a search
  tree ordered by place in the greeting (at every candle its left branch earlier, its right branch later), so only
  left branch, candle, right branch reads it (starts at 1, ends at 7). (6) The end scene, one wick after the other:
  the card steps aside (keeping its place), "Meinen zeigen" runs the Küster's rows again, then his rows stay as a faint
  blue dashed line and "Deine zeigen" runs the player’s own wick from step (4) (preorder from the top): "Meine geht in
  die Breite, deine in die Tiefe." Then "Frei legen" without tags (an empty card). Tags "Anfang"/"Ende" sit on the tree and turn ✓/✗ when the
  flame gets there (start on the first candle, end at the end); the bubble names one mismatch ("Fängt bei Kerze 1
  an. Wir stehen doch bei 7!"); from the second miss in a wish a hint follows. A won wish: the whole fir glows.
- **Was steckt dahinter?** After each wish comes true (and in free play after every run) a folded card below the
  game (`lights-explain.ts`, in the style of the doors' Auflösung) that never interrupts play; it is hidden when the
  next wish starts. Open, it names the rule (Preorder / Inorder / Postorder, a kind of Tiefensuche; mirrored orders
  "bleibt Postorder"), shows it as Python (`def kette(kerze):` calling itself for `kerze.links` and `kerze.rechts` in
  the player's order, the lines edged in the card's colours, the `zuenden(kerze)` line lit with "# zuerst" /
  "# dazwischen" / "# zuletzt"), one everyday example (postorder: deleting a folder, a folder's size; preorder:
  copying a folder, a table of contents; inorder: a search tree with a small 8/3/12 drawing, sorted output, finding a
  name fast) and the recursion sentence ("Ein Ast ist selbst wieder ein Baum …"). After the end scene: Breitensuche
  against Tiefensuche with two small firs side by side, each candle numbered in its wick's order (the first six
  highlighted), the queue as Python (`warteschlange.pop(0)`), and the example: what is one step away first, the
  shortest way (a Navi), friends of friends.
- While the flame runs the bubble steps aside (one thing at a time). "Schneller" during the run. Reduced motion: no pulsing, drawing, flicker or tweening; the flame still steps candle
  by candle. No points, no counters.
- Decisions: the level order is only the Küster's given wick (it is not built from the three parts). Inorder is not
  "left to right as the candles hang" on this tree (16 hangs straight below 20, its child 11 to the right of 20), so
  the letters are placed by the in-order, not by x. Unit tests check every order on the 24-door tree, that each wish
  has exactly the intended rule(s) (the greeting: only left, candle, right), and that the letters form a search tree.

## Dates

- Day d opens on December d. In November all doors are shut (Home and the calendar count down to December 1); from
  December 25 until the end of October all 24 stay open (the last season's calendar).
- "Today" is injected (`AdventCalendar(storage, today)`). Override it with a query parameter before the hash:
  `http://localhost:5173/?heute=2026-12-05#/advent`, or with `VITE_ADVENT_TODAY=2026-12-05 npm run dev`. The query
  parameter wins. Invalid dates are ignored.

## The door frame

`web/src/advent/door.ts` describes a door as data; `web/src/views/advent.ts` plays it:

1. **Geschichte**: the story paragraphs, "Los geht’s".
2. **Steps**, one after the other, each with "Schritt n: Titel":
   - `choice`: prompt and choices; each choice has its scene. `next: true` leads on ("Weiter"), `next: false` shows the
     scene and lets the player choose again (the tried choice is struck through).
   - `play`: the door's own widget (`mount(ctx)`); it calls `ctx.done()` when the player made it, then "Weiter" shows
     and, if it is off-screen, scrolls into view after a moment (not when `done()` comes while mounting).
     `ctx.chosen(step)` reads an earlier choice, `ctx.reducedMotion` asks to skip animations.
   - `help` (optional, three texts): the button "Rat des Hofgelehrten" shows one level per press; a play widget also
     gets `showHelp(level)` (level 3: the scholar shows it in the game).
3. **Wo gibt es das heute?**: one question, four answers (shuffled), one right. A wrong answer shows its `reply`
   and the player picks again; the right one shows the **Auflösung** and marks the door finished.

"Weiter" stands right under the step, the help box below it. A row of phases on top shows where the player is: one
line that scrolls sideways with soft edges, the current phase scrolled into view. Progress: only the finished door codes, under the storage key
`advent` (`{ finished: ["T4"] }`); a door is played in one go and starts from its story when reopened.

Paragraphs render `*text*` in italics and `` `text` `` as code.

## T4 Das Gold des Drachen

- Rules (pure): `web/src/advent/dragon.ts`. The dragon never picks a number: he answers so that the bigger part stays
  possible (tie: "mehr"), and says "richtig" only when one number is left and it is guessed. A guess he already ruled
  out gets the same answer and wastes a try. Halving needs exactly 10 tries for 1–1000 and 20 for 1–1,000,000; fewer
  never win (unit tests).
- Screen: `web/src/advent/dragon-view.ts` (scene SVG with Glutberg, dragon, Hans and the sun that sinks one step per
  try along faint marks, one per try still left: the sun is the try counter, the number of tries left stands on it, and
  "Noch 2 Versuche!" joins it at the end; on a phone the SVG slices off the top of the sky so scene, pile and input fit on one screen; the gold pile
  as a number line drawn as a mound of stacked coins that turns grey and zooms in once the gold is less than a third;
  one status line "Noch möglich: 700 · 301 bis 1.000"; the trail "So schrumpfte das Gold: 1.000 → 500 → …" only once
  the round is over; the tries below the pile under "Hans’ Versuche:" / "Deine Versuche:"; the zoomed pile says
  "vergrößert, der ganze Haufen geht von 1 bis 1.000"; the input's placeholder is the current range), door data `web/src/advent/doors/t4-dragon.ts`.
- Before a guess (tap on the pile or a typed number) a mark stands at the number; the button reads "750 raten". Over the
  gold on each side stands how many numbers that side keeps (the bigger one bold), but not in the first round of step
  2, so the halving is the player's to find: it shows from help level 1 on, after a lost round, and in the million
  round from the start. Each answer gets a reaction: near the middle (at most 3/5 left) the dragon dodges slyly (a wink,
  raised brow, smirk, tail swish, head tilt; his head is drawn 1.5 times as big so the face reads on a phone) and Hans hops; lopsided, he lashes his tail and licks his lips and Hans flinches;
  on grey he shakes his head. Hans edges away from the dragon as the halving progresses (log of what is ruled out).
  After a guess the given-up side
  turns grey in the old view with the dragon's word ("mehr ▶" / "◀ weniger") at the guess, and after 0.75 s the pile
  zooms (as a jump, so the gold never seems to grow back; no pause with reduced motion). The sky goes noon blue →
  lilac → pink → night (HSL, never grey). A win: Hans runs off and the dragon
  snorts smoke; a loss: Hans trembles in the dark. The input only gets the focus back when the guess was typed.
- Steps: (1) Hans’ dream, a time-lapse of 1, 2, 3 … (990 left at sunset), (2) guess 1–1000 with 10 tries, (3) the
  estimate "Wie viele Versuche brauchst du jetzt höchstens?" (every answer leads on with the dragon’s reaction), (4)
  guess 1–1,000,000 with 20 tries; the win compares what was needed with the estimate. A lost round can be played again.
- Help level 3 marks the middle of the golden part, after every answer again.
- Clarity: the story is two short paragraphs; the dragon says each round's wish in one line („Rate meine Zahl von 1 bis
  1000, bevor die Sonne sinkt!“); the pile glows and bobs until the first number is picked or typed. Step 3 reminds
  "Für 1000 Zahlen hast du 10 Versuche gebraucht" before asking, and no longer gives away the 20 tries.
- "Was steckt dahinter?" (`web/src/advent/dragon-explain.ts`, the T14 card pattern): after the dream *lineare Suche*
  (a `for` loop over 1..1000, `in` on a list, Strg+F), after the win in step 2 *binäre Suche* with `lo`/`hi` finding the
  same 427 in 9 tries instead of 427, the cheating dragon as the worst case (contacts in a phone); the tries under the
  pile are plain text, not chips, after the million the *Logarithmus* as a halving
  `versuche(n)` (10, 20, 33 for eight billion people; a database index). dragon.test.ts runs the cards' loops.

## The Fadenbrett (S13, later T13)

- Geometry (pure): `web/src/advent/threads.ts`. A thread is a quadratic curve that sags a little like wool;
  repeated threads between the same two pins fan out by `lane`, and b → a bends to the other side than a → b, so both
  directions stay visible. `ring(n, w, h, margin, turn)` sets pins on an ellipse, `clampTo` keeps one on the board.
- Screen: `web/src/advent/threads-view.ts`, `createThreadBoard({ width, height, pins, pinSize, drawPin, onTap,
  onTapThread, onMove })`: a corkboard; the door draws each pin (`drawPin(id, look)`, redrawn by `look(id, look)` for a
  mood). `setThreads` (tone `faint`/`plain`/`bold`, colour `red`/`gold`, a small arrow for the direction; a wide
  invisible stroke takes the tap), `fly(from, to, { ms, onArrive })` (a sealed envelope along the thread, with a little
  hop), `badge` (bumps when it changes), `bubble` (over a pin, or under it near the top edge or where the bubble over it
  would hide another pin), `mark(id, name)` (a
  class `tb-<name>`), `place`, `glide(to, ms)` (pins move together, threads follow), `stop`. Pins can be dragged
  (the threads follow; only the pins take the touch, the cork still scrolls the page); a tap without moving is
  `onTap`. For T13: knights as coats of arms, feuds as threads that turn red, `onMove(id, at, done)` to snap a knight
  to a table with `place`.

## S13 Das Postbuch

- Rules (pure): `web/src/advent/postbook.ts`. The doc's eight days (31 letters), the chain (Hartwig → three lords on
  day 3 → Gerold on day 4 → Hartwig on day 6 → Ulrich on day 7 → Hartwig on day 8), the false trails (Ruprecht writes
  11, nobody else more than 5; Albrecht gets 6, the most, and on day 1 already 2), `silencedBook` (after the broken
  seal no plotter writes from day 2 on), `accuse` (the doc's reply per person), `arrestObjections` (innocents on the
  list, plotters missing), `hartwigReads(plan)` (the book from day 9 to the arrest on day 12 as Hartwig reads it: a
  stronger seal shows "Kanzler → König" once and he flees on day 10, the abbess shows a chain and he flees on day 11,
  not writing leaves the king ignorant, a letter every day looks the same every day). Unit tests check all of it.
- Screen: `web/src/advent/postbook-view.ts` on the Fadenbrett, door data `web/src/advent/doors/s13-postbook.ts`. Ten
  portraits in wooden frames, each drawn with its office (crowns, the Kämmerer's chain, the smith's hammer and beard,
  the captain's kettle hat, the merchant's cup, the hennin, the abbess's wimple, the builder's square) and a face that
  can look calm, smile, worry, gasp, smirk, yawn, sit behind bars or be gone. Over the board in every step the
  chancellor (his own portrait) says what he wants in one short sentence, and beside it is what "geschafft" looks
  like: an empty dashed frame with "?" for the head (steps 1-2), the arrest list with a dashed place for his seal
  (step 3), "König weiß Bescheid" / "Hartwig merkt nichts" with "?" marks (step 4). One bubble at a time: when someone
  on the board speaks the chancellor keeps quiet, then answers. The badge on a portrait counts the letters he got
  (not in step 3 and not once the chain is gold). The Postbuch below the board on a phone, on the left on a wide
  screen: a bookmark ribbon per day sticking out of the top of the book (swallow-tail end; the open day sticks out
  furthest and is red, days to come are short stubs) and a gold "Alle"; the day's page lists its letters. When a
  day passes the scribe writes each line the moment the letter goes out, the envelope flies, the receiver's badge
  bumps. The open day's threads are bold, the day before's faint, older days are not on the board (coloured
  threads and a tapped portrait's threads stay), so the week's knot of 31 threads shows only on "Alle"; "Alle" is
  there from step 3 on and in step 2 once the head is found. On "Alle" the page is one short line (the week hangs on
  the board) and the threads the player did not colour go faint once he has coloured some; tapping a line (or a
  thread) colours it red; tapping a portrait shows "schreibt 11, bekommt 0", his lines on the page and only his
  threads. Where the player dragged the portraits and which
  threads he coloured carries over to the next step.
- Steps: the story is cut to three short paragraphs and no longer says that a broken seal warns everyone (step 1
  lets the player find out). (1) day 1 comes in, Albrecht says "Zwei Briefe!", then the chancellor asks and only
  now the two choices appear, side by side and short ("Siegel brechen", "Erst ins Postbuch") so board and choice fit
  one phone screen; breaking his seal shows Adelheid's apple-cake recipe, Albrecht ("Mein Siegel!", "Ich
  warne die anderen!") rides off, and days 2–8 run fast with no plotter writing (faces stay calm, that would give
  them away); the chancellor: "Jetzt sind sie gewarnt …", then "So wäre es gekommen" and on from day 1 with every
  seal whole; looking at the book first leads on at once. (2) The wish names what a head is ("Der Kopf schreibt, und
  am Tag danach schreiben die anderen weiter. Wer?"); "Ein Tag vergeht" nods until used and is the only way
  through the week (no "Bis Tag 8": a day at a time, never all threads at once); once the week is over a tapped portrait gets "„… ist der Kopf!“". A wrong pick goes into the frame,
  protests ("Ich verkaufe Wein!", "Ich schmiede nur!"), shakes out again, the chancellor asks the doc's question in
  his bubble, and the letters he speaks of fly again (the book stays at its day or opens at day 4; the accused stays
  tapped, so only his threads of the week hang) (Ruprecht's eleven at once; a lord's letter to the smith and
  Gerold's three on day 4; the two letters Ulrich got; the innocent's own letters). Hartwig fills the frame with a
  glow and gasps "Ich …?!", the board glides into the plot as a tree (Hartwig and Ulrich on top, the three lords,
  Gerold below them; the innocent two by two in the lower corners), only the chain's threads stay and fly again in
  gold. (3) Tap portraits onto the list (red frame; Hartwig is on it, the names appear on the chancellor's sheet);
  "Liste dem Kanzler geben" appears once someone is added; the chancellor names one mistake at a time (whoever is
  wrong speaks up and shakes: "Mein Bruder!", "Die Rechnung!", "Glück gehabt!" for a plotter left off, "Ich öffne das
  Tor." for Ulrich; then his letters fly again, for a plotter his letters in the chain; then the chancellor's reason
  in a short sentence); the right six get his seal stamped on the sheet. (4) Neue
  Lage: Hartwig at his desk with the book for days 9–12; a choice scrolls the desk into view and writes the pages one
  line at a time while his face reacts ("Kanzler an König? Gerade jetzt?", "Eine Kette! Wie bei mir.", a yawn at
  the daily letter), then his frame is empty ("fort") or he sits behind bars on day 12, the two goal marks turn ✓/✗
  and the chancellor sums it up. The four choices are short and of about equal length.
- Choices not in the doc: Adelheid also writes Albrecht on days 6 and 7 (with the table alone four people tie at four
  letters received, but the doc says Albrecht gets the most); the seal is broken on day 1 (only then does "Albrecht
  gets the most" hold when the chancellor says it, and "from the next day on" leaves a week to fall quiet), and the
  broken seal is shown as what would have happened, like Hans' dream in T4; the day control is the book's ribbons
  instead of the doc's slider (C7 has the slider); the king left for Lindau the day before the Neue Lage, so a daily
  letter starting now has a reason Hartwig accepts; days 9–12 have a few ordinary letters; Ruprecht is fetched and let
  go, for the others the chancellor objects before anyone is arrested; Bertram and Konrad get Albrecht's reply; the
  wrong choices in step 3 for Hildegard, the lords and Gerold are not in the doc; the story leaves out that a broken
  seal warns everyone (step 1 shows it); the chancellor's wish in step 2 says what a head does (writes, and the day
  after the others write on), which the doc leaves to the player (a deliberate deviation: knowing what to look for
  beats finding it out with no goal in sight); the doc's "Alle" view of the week is held back until the head is
  found, and the week can only be walked a day at a time; step 3 names one mistake per check; the step 3/4
  reasons and scenes are shortened.
- Help (step 2): level 2 pages to day 3 and then day 4 and lets their envelopes fly again; level 3 colours the chain
  red and plays it (coloured threads hang whatever day is open). The chancellor's bubbles stay at about twelve words
  at most.

## N12 Der Löwe der Herzogin

- Rules and data (pure): `web/src/advent/banner.ts`. The duchess' lion (rampant, looking left, red on gold, black
  eye and claws) as shapes on a 100 × 100 field (`lion(look)`: mane, snout lion/cat/dog, ears, three or four legs,
  mouth, tongue, tail, lean, mirrored); `rasterize(shapes, n)` samples 5 × 5 points per square (black counts three
  times). At 12 × 12 the painter's lion is drawn by hand (`LION_12`, a rasterization loses the jaw and the gaps
  between the legs; it agrees with the rasterized one on two squares of three), `painterGrid(n)`. The letter:
  `letterLine` in words („Reihe 1: Gold, Gold, Rot, …“), described („dunkles Rot wie Kirschen“) or numbers with the
  colour table 1 Gold, 2 Rot, 3 Schwarz („Reihe 1: 1 1 2 …“); `readLetter` weaves it back. 288 squares a page, a
  scribe writes a page a day, three copies: 144 / 576 / 2304 squares, ½ / 2 / 8 pages, 1½ / 6 / 24 days; `verdict`:
  12 blocky from the chapel door, 48 looks the same as 24 from there but takes over three weeks, 24 is right;
  `MESSENGER_DAY` = 7, `inTime(n)`: the messenger rides a week after the order (12 and 24 in time, 48 not), so only
  24 meets both of step 3's goals (unit test).
  `HAND_COPIES`, `WORD_LIONS`, `CHERRY_REDS`, `translated` are Schritt 1 and 2's failures. Unit tests check the
  doc's numbers and that the copies drift and the letter in numbers copies exactly. No run-length abbreviation: N6's
  Auflösung names it (N6's game is about signs for frequent words).
- Screen: `web/src/advent/banner-view.ts`, door data `web/src/advent/doors/n12-banner.ts`. The workshop: the duchess
  (calm, happy, frowning, cross) with her painting on an easel and a speech bubble, the road with a messenger who
  rides from loom to loom carrying what is sent (painting, scroll, letter, letter with threads), three looms
  (Brügge, Arras, Tournai) on which the banner comes up row by row with a shuttle; each weaver speaks in a bubble
  under his loom (green when it works, red when not), one weaver at a time (the next one's bubble hides the last).
  Between the looms two marks, "?" until judged, then "=" or "≠" one after the other when the messenger is back
  (an empty loom is never equal): the goal "three equal banners" in the picture. Equal banners glow. "Schneller"
  while it plays.
- UX pass: the story is two short paragraphs; the duchess says each step's wish in one bubble of about twelve words;
  choices are short (step 1 with a picture of what the messenger carries, step 2's colour table with its three
  threads) and beckon until the first pick; step texts one short line (step 2 none, the duchess says it).
- Steps: (1) Wie verschicken? the painting copied from town to town (Brügge close, Arras a cat, Tournai a dog's
  snout), the description in words (three legs, a tongue, Tournai reads „links“ from behind the shield and his lion
  looks right), the letter (three equal 12 × 12 lions; ends the step). (2) Den Brief schreiben: the duchess small with her wish, a 12 × 12 grid
  (about 30 px squares on a phone) over `LION_12` itself in pale squares (not the smooth painting, which did not fit
  the grid), the first square to paint beckons until the first touch; Rot/Schwarz/Gold, tap or drag to paint (the
  grid takes the touch); below it the letter in words, compact: only the row just painted and its neighbours, the
  word of the square just painted lit red, so grid, wool and letter fit a phone screen; after five squares "Den
  Rest malt der Lehrling" fills every square the player has not touched from `LION_12`; "Brief abschicken" only
  appears once the lion is there (130 of 144 squares right, or the apprentice done). Sent off: Brügge weaves,
  twelve skeins hang on Arras' loom ("Welches Rot? Ich habe zwölf!"), an unreadable letter with a red "?" on
  Tournai's ("Ich verstehe kein Deutsch."), both marks "≠". Then: describe closer (two different cherry reds, Tournai still nothing), translate
  (Arras weaves yellow for „jaune“, Tournai's translator drops a row), the colour table (the letter turns into
  numbers row by row with three threads on top, then shows whole; three equal lions; ends the step). (3) Wie fein?
  Over the view two goal tags, "Schön von der Kapellentür" ("?" up close, ✓/✗ at the door) and "Fertig vor dem Boten"
  (✓/✗ at once); 12 / 24 / 48 buttons (beckoning until the first change, then the door button beckons until used),
  the banner up close or "An die Kapellentür" in the view's corner (a chapel in perspective with the banner small
  and slightly blurred above the altar: 12 blocky, 24 and 48 alike); squares and pages as sheets in one line; the
  scribes' days as boxes, a week of them with the messenger on his horse at its end and what the three copies need
  outlined on top (red past the messenger); the duchess comments every change. "Mit n × n weben lassen": 12 is refused at the door, 48 runs 24
  day squares and she is cross, 24 runs six days, the three looms weave equal 24 × 24 lions and the chapel glows.
- Help: step 2 level 3 lets the apprentice paint the rest; step 3 level 3 makes the chapel-door button beckon.
- Choices not in the doc: the 12 × 12 lion is drawn by hand; the bubbles' words; the description's third lion
  looks right (heraldic left); Tournai's weaver stays without German when the colours are only described; the
  translations' mistakes (yellow, a dropped row); the messenger who rides after a week (step 3's second goal, so
  the cost of 48 is visible before ordering; the doc only says three weeks is too long); a page is 288 squares (so 144 is half a page, as in the doc);
  the player's own painting is woven in step 2 and is the 12 × 12 of step 3, 24 and 48 come from the painter's
  picture; the doc's slider-like choice is three buttons (C7 has the slider).

## T14 Die Kapelle bis zur Christmette

- Rules (pure): `web/src/advent/chapel.ts`. Irmgard's thirteen tablets (work, weeks, needs) exactly as in the doc's
  table: 27 weeks in all, the longest chain Fundament → Mauern → Dachstuhl → Dach → Gewölbe → Boden → Altar = 15
  (`CHAIN`). The Christmette is in week 16, so the chapel must stand at the end of week 15 (`DEADLINE`). `JOST_ROW`
  (by the alphabet), `firstFault`, `free`, `needsText`. `schedule(row, crews, changed)`: whole weeks; whenever a crew
  is free (lowest number first) it takes the first tablet of the row that is not taken and whose needs are finished,
  else it waits; returns jobs, finish and idle weeks per crew. `waitedOnChain` names the first chain work that could
  have started earlier and what was taken instead; `toFront`; `holdsUp(row)` = the works where a week longer makes
  the chapel later; `RAIN` (vault 5 weeks), `SPEEDUPS`, `withSpeedups`, `rainPlan`. Unit tests go through all 26,730
  rows that hold: one crew always 27; three crews give 15 (23,760) or 16 (2,970, always because the roof truss
  waited behind the centering and the window frames, and fixed by hanging it in front); four crews always 15; for
  every row that makes 15 the chain is exactly the doc's and the rain choices give 17 / 16 / 15 as in the doc; the
  cards' `fertig("Altar")` numbers (15, rain 17, faster tower still 17, roof truss and roof 15).
- Screen: `web/src/advent/chapel-view.ts`, door data `web/src/advent/doors/t14-chapel.ts`, the cards
  `web/src/advent/chapel-explain.ts`. The building site: a
  Kerbholz on top (a notch cut per week, the Christmette as a star on week 16, red past week 15, the finish week
  outlined), the hill with the chapel as a cut-away (each work its own part that grows from the bottom while it is
  built; the centering comes out when the floor is laid, the bell goes from the foundry into the tower), the foundry
  in the town, Irmgard with her plan, a bench where idle crews sit with dice ("Nichts frei!", a counter "n Wochen
  auf der Bank"); crews have coloured caps; the finished chapel as a dashed outline on the hill (the goal, filled
  by the parts, gone once all 13 stand); the finished roof is closed and tiled, the vault an arch with ribs under it; what Irmgard says below the hill. Something built without its needs topples
  and leaves debris (stones, beams, tiles, shards, the bell in the grass, the altar in the rain with a puddle) with a
  word ("Rumms!", "Klirr!", "Platsch!", "Dong!"). The Christmette: night, snow, the people of Eschenbach with
  lanterns, and the crews leave the bench and join them with lanterns (no bench counter at night); in time the
  windows glow and the bell rings, too early "Wo ist denn der Altar?". Under the hill the tablets: short name,
  weeks ("2 Wo."), what they need (a note such as "Woche 10 → 11" takes the needs' place, so a tablet stays two
  lines); a number when they are in a row. "Schneller" while
  weeks run.
- Steps: (1) Jost' Reihenfolge: Jost builds his row; the altar stands on the meadow in the rain and the build stops
  ("Altar aufstellen braucht: Boden"); "Jost weitermachen lassen" plays the rest (4 works stand, 9 lie in the grass).
  (2) Eine Reihe legen: tap a tablet and one crew builds it at once, week by week on the stick; bright tablets can go,
  grey ones may be tried and fall (no weeks counted). At week 16 the Christmette passes in the shell; at the end 27
  weeks, Jost asks about casting the bell first: also 27. Until the first build the bright tablets beckon. (3) Drei Bautrupps: the player's row on the wall, tap a
  tablet to hang it in front; three crews play it week by week; late rows end at the Christmette with Irmgard naming
  what waited (`waitedOnChain`); in time, then "Einen vierten Trupp holen": again 15, the fourth sat 14 weeks.
  (4) Was hält alles auf? the finished chapel and under it "Irmgards rote Kette", seven dashed slots in the chain's
  order; tapping a tablet makes it a week longer: the stick's finish moves or not, what moves shows "Woche 10 → 11"
  and flashes on the chapel; if the chapel gets late ("Zu spät!") the work is chalked red and fills its slot, else
  the tablet says "hat Luft"; with all seven the strip adds up "2 + 4 + 2 + 2 + 3 + 1 + 1 = 15 Wochen". (5) Neue
  Lage: rain, vault 5 weeks, week 17; the red chain with the vault's 5 weeks adds up to 17; two purses for two of
  five speedups; the build plays with rain during the vault; the strip shows the chain's weeks of the build; too
  late shows the Christmette in the shell and a line per speedup; Dachstuhl + Dach makes 15 with the full
  Christmette.
- Each step's start: Irmgard's wish in one short bubble (step 1 "Ob das hält?", step 3 "vor die Christmette ★",
  step 4 "Welche Arbeiten dürfen keine Woche länger dauern?"), the first button nods until used. After steps 2-5 a
  folded "Was steckt dahinter?" card (chapel-explain.ts) below the game: topological sorting with
  `graphlib.TopologicalSorter` (package installs, a spreadsheet's =A1+B1); several workers on one row as a loop
  (`make -j3`, parallel downloads); the critical path as the recursive `fertig(arbeit)` (`fertig("Altar")  # 15`,
  a build's longest chain, project plans); the bottleneck (the rain and speedup numbers in Python, a profiler).
- Help: step 2 level 1 lights the free tablets, level 2 pulses the newly freed after each build, level 3 lays the next
  one and leaves a button for more; step 3 level 2 lights the roof truss, level 3 hangs it in front; step 4 lights
  Turm and Dach, then the altar, level 3 chalks the whole chain; step 5 level 3 picks the two right speedups.
- Choices not in the doc: tablets are built the moment they are tapped instead of laying a whole row and then a
  trial build (feedback right away; grey tablets may still be tried and fall); the falls' words and reasons; the
  Christmette in week 16 means "done by the end of week 15"; the week bar with a row per crew is a Kerbholz plus
  crews on the site and a bench (no lanes: C2 has the Zeitleiste), no threads between tablets (S13 has the
  Fadenbrett); later steps use the player's row (every row that makes 15 behaves alike), else Irmgard's;
  step 3's help and step 5's help are not in the doc; step 4 has no separate chalk tool and check: what makes the
  chapel late is chalked at once and the chain's slots show how many are still missing; the doc's "twelve tablets" in the older draft are thirteen.

## N6 Die Kurzschrift des Mönchs

- Rules (pure): `web/src/advent/shorthand.ts`. Two chronicles as text (`REALM`: und 10, der 8, König 5, Burg 3,
  Ritter 2; `DRAGON`: Drache 10, und 8, der 6, Feuer 3, König 1), written without gaps; `tokens`, `counts`. A table
  gives each of the five words a sign of „/“ and „-“ (at most four strokes for the player) or none (written out);
  `cost` counts every letter and stroke of the five words (103 written out, Notker's 63, 122 for the dragon).
  `layout` writes the passage: runs of strokes where coded words stand side by side, each run checked like the abbot
  reads, stroke by stroke: more than one reading (`readings`, shortest first: „///“ = König / und der / der und / und
  und und), or one reading but a sign that is the beginning of another fitting the strokes after it (a `Doubt`).
  Readable is exactly prefix-free (a unit test checks all pairs of signs). `best(ch, allSigned)` searches every
  readable table: 61 and 60 with a sign for every word (the doc's numbers), 59 and 55 when short words may stay
  written out. `goal` = the all-signed best; Notker is `content` at or below it. `advice`: a word still written out,
  a sign that could lose a stroke, a frequent word with the longer sign, else "noch kürzer". Unit tests check every
  number of the doc (103, 63, the four readings of „///“, 61 and several tables with it, 98, 60).
- Screen: `web/src/advent/shorthand-view.ts`, door data `web/src/advent/doors/n6-shorthand.ts`. The scriptorium:
  Notker (quill) and the abbot (glasses, crozier) with faces and speech bubbles, between them the Pergamentstreifen
  (a number that bumps and a strip that shrinks, with marks: ausgeschrieben, Notker 63, alte Tafel 98); the
  parchment with the chronicle in scriptio continua, strokes drawn as red ink, the five words in letters dotted
  underlined, fresh ink flashes where a sign changed; where the abbot stops a red frame with „?“, tap it for his
  readings in a bubble. Notker's table as five cards (word, how often, sign, what it costs) and four keys („/“, „-“,
  one stroke back, write out), each key showing what it would change („−20“). The tree (help level 3): an SVG
  binary tree four deep, „/“ left and „-“ right, the words hanging from their twigs (red when one is the beginning
  of another); tap a twig to hang the chosen word there (who hung there comes off).
- UX pass (Nov 17): the goal in the picture: in steps 2 and 3 the strip has a dashed scrap of parchment ("Platz für
  61" / "60", the goal number; Notker's wish: „Nur noch Platz für 61 Zeichen. Und der Abt muss alles lesen!“), the
  paper beyond it turns red, and two goal chips under it („Passt aufs Pergament“, „Der Abt liest alles“, ✓/✗ at once).
  No other marks (ausgeschrieben, Notker 63, alte Tafel 98 are gone). The controls sit on the desk between the
  bubbles and the parchment (step 1: Notker's table as cards only and „Notker schreibt ab“, which nods; steps 2/3:
  cards and keys, the „/“ key nods until a key is used; step 3: the three choices), the tree below the desk. The
  abbot's readings are his speech bubble (no floating popup over the parchment); at the end of step 1 he says the
  four readings of „///“ and "Elf rote Stellen. Tippe eine an" sits above the parchment. Story cut to two short
  paragraphs, step texts to one or two short sentences, at most one bubble at a time (two for a direct reply).
  After each step a folded "Was steckt dahinter?" card (`shorthand-explain.ts`, T14's pattern): Kodieren and a
  mehrdeutiger Code (Morse needs pauses), präfixfrei with a stroke-by-stroke reader in Python (phone numbers, ZIP),
  the Huffman code with `heapq` giving 60 (ZIP/PNG keep their table in front of the file); `huffman` in
  shorthand.ts and a unit test check the cards' numbers (61 / 60, prefix-free, the reader's „/--/-/“).
- Steps: (1) Notkers Tafel: "Notker schreibt mit seiner Tafel ab" writes word by word (103 → 63), then the abbot reads
  with his finger, puzzles over the first two places (König Heinrich: „///“ with the doc's four readings) and shakes
  his head at the other nine; eleven red places. (2) Eine eigene Tafel: from all written out; the abbot reacts at once
  ("Hier stocke ich, an n Stellen", with help 1 the cause: ‚/‘ ist der Anfang von ‚//‘), Notker gives his advice
  when it is readable but long; readable at 61 or less: the abbot reads it all aloud, the parchment glows, Notker
  hops. (3) Die Drachenchronik: three choices in the scene: the old table (the player's from step 2; Drache and Feuer
  written out, 98 with the doc's table), leave the dragons out (struck through, the abbot objects), or its own table
  (the editor starts from the old one); at 60 or less the abbot reads to „Schlaf
  gut, Drache!“ and the table appears "Vorn im Buch". "Schneller" while Notker writes and the abbot reads.
- Help: step 2 as in the doc (level 1 also makes the abbot name the sign that is the beginning of another, level 2
  pulses the counts, level 3 opens the tree, which stays open for step 3); step 3 (not in the doc): which word is
  frequent now, „Drache“ gets the shortest sign, the scholar hangs „Drache“ on „/“.
- Choices not in the doc: the chronicle texts; signs are built with keys (and on the tree by tapping) instead of
  dragging stroke chips (S13 drags portraits; four keys fit a phone, thirty chips do not); the abbot also stops at
  a sign that is the beginning of another even where only one reading is possible (as hint 1 says); Notker's 63 has a
  five-stroke sign, the player's are at most four (as the doc's box); the goal is the doc's 61 / 60 or less, because
  with words written out 59 / 55 are possible (see below); the "old table" in step 3 is the player's own; the
  Auflösung adds a line on the weavers' run-length abbreviation from N12.
- **Discrepancy with the doc:** "weniger geht nicht" holds only when every word gets a sign. „der“ written out is
  three letters, as long as a three-stroke sign, and leaves the short branches to others: und „/“, der written out,
  König „-/“, Burg „--/“, Ritter „---“ is 59, and the dragon's best is 55. The game accepts 61 / 60 or less, and
  Notker says so when the player finds a shorter one.

## The Zeitleiste (C2, later C1)

- Rules (pure): `web/src/advent/timeline.ts`. A `Scenario<S>` is a start state and the people, each with cards. A card
  may be `ready` or not (then its person waits on the bench), `run`s on the state and may jump (`goto`, e.g. "von
  vorn"); `says` and `python`/`pythonOf` give the line in the timeline and the program. `go`, `isWaiting`,
  `isFinished`, `isStuck` (nobody can go on: a deadlock, for C1), `schedules` (every order of turns, ending `finished`,
  `stuck`, or `cut` after `maxSteps`, e.g. a livelock), `pathTo` (the turns to a goal, for the scholar's help). A card
  may have a `preview` (a few characters of what it will do now, `warn` when it does harm).
- Screen: `web/src/advent/timeline-view.ts`, `createTimeline({ scenario, center, holding, look, onChange, blocked,
  onBlocked, act, warn })`: the shared thing in the middle (drawn by the door, redrawn only when the run changed; it sticks to the
  top of the screen while the player scrolls), one column per person (figure, what he holds, his button, the cards
  with the next one marked and the Python under each; with three people on a phone only the next card shows its Python,
  done cards just their label with ✓). The button names the next card and its preview ("Eintragen · Buch 130 → 80",
  red with `warn` unless the door passes `warn: false`); who is through shows a small "fertig ✓" instead. `act(before,
  after)` gives the figure of who just stepped a gesture: `read` (he looks up at the book), `write` (a quill),
  `calc` (he scribbles on his wax tablet). A waiting person sits on
  a bench with an hourglass; his dashed "Wartet" button still answers: he shakes and says why in a bubble (`blocked`),
  and the door hears it (`onBlocked`). `slot` sits between the people and the timeline for the door's messages and
  buttons; below, the timeline as a list (newest line marked) or "Als Programm", and "Von vorn". `point(who)` marks a
  button for the help; `beckon(who)` lets a button pulse gently until the door clears it (the first thing to tap);
  `replay(order, stepMs)` plays an order turn by turn. A card's Python breaks after dots and before brackets with
  something inside, never before an empty `()`.

## C2 Zwei Schreiber, ein Kassenbuch

- Rules: `web/src/advent/ledger.ts`. The book starts at 100, Arnold +30, Berthold −20, cards read / reckon / write.
  `ledger(rule)`: `none` (20 orders: 2 give 110, 9 give 80, 9 give 130), `quick` (no reckoning card; 80 and 130 still
  happen), `check` (a fourth card "Nachsehen", back to the start if the book changed; a writer still slips in after the
  check), `lock` (who reads takes the book, the other waits; only 2 orders, both 110). `council(access)`: Berthold and
  the Ratsherren Gotthard and Lambert, `lock` (they queue), `free` (they can read a stand being changed), `rw` (readers
  together, writer alone; no stale read in any order). Unit tests check all of these by trying every order.
- Screen: `web/src/advent/ledger-view.ts` (lectern with the book and its number, wax tablets), door data
  `web/src/advent/doors/c2-ledger.ts`. Above the game the Kämmerer says the wish of the moment in one bubble ("Aufgabe
  n von 3" small in front in step 1), e.g. „Bring das Buch auf 80, wie im Herbst!“, „Hält die Regel? Versuch, das
  Buch auf 80 oder 130 zu bringen!“, „Schick Gotthard ans Buch und gleich danach Lambert.“; on the lectern bar a
  dashed "Ziel 110" / "Ziel 80 oder 130" stands where the seal will land. Arnold's first button pulses until the first
  tap; in Neue Lage Gotthard's, then Lambert's while Gotthard has the book. While a rule is tried the rule choices
  step aside and come back when it breaks. After step 1 (with the 20 orders, "A heißt: Arnold …"), step 3 and step 4
  a folded "Was steckt dahinter?" card (`ledger-explain.ts`): Wettlaufsituation with the autumn as a program (80) and
  the lost update when two save the same list; the Sperre with `threading.Lock` and `with sperre:`, why quick
  reckoning and checking fail (erst prüfen, dann handeln), the bank account; the Lese-Schreib-Sperre with
  `rw.acquire_read()` etc. and Wikipedia. Unit tests check the cards' numbers. Numbers fly from the book to a tablet when someone reads and back when he
  writes (red when he writes over an entry he never saw); such an overwritten number stays struck through beside the
  new one. A finished run of Arnold and Berthold gets the Kämmerer's seal: "Stimmt", "Es fehlen 30 Taler" or "20 Taler
  zu viel", with the Kämmerer beside it, pleased (he nods) or grumpy (he shakes his head). The scribes look up at the
  book when they read and write with a quill when they reckon or enter. In step 1 the preview never turns red (that
  would give task 2 away); from step 3 on a step that writes over an entry is red. Results, "Nächste Aufgabe", the 20 orders (each plays turn by turn) and "Andere Regel wählen" sit right
  under the people. With reduced motion nothing flies and orders play at once.
- Steps: (1) Nachspielen: tasks 110, 80, 130, then all 20 orders grouped by result (tap one to replay it); (2) "Wer war
  es?" (a choice; wrong suspects get a scene); (3) Eine Regel finden: pick a rule, try to get the book wrong; a broken
  rule is struck through and the player picks again; the book rule ends the step; (4) Neue Lage: with the book rule the
  second Ratsherr has to wait: when the player sends him anyway, he says the book is away and sits down, and a moment
  later the council has had enough (the queue), then three council rules: not looking (scene only), looking anytime (break
  it: a Ratsherr reads 100 while Berthold changes it to 80), readers together / writer alone (ends the step).
- Help level 3: the scholar makes the first step if nothing has happened yet, then marks the button of whoever goes
  next on a way to the goal (`pathTo`; for the queue, at the goal, the Ratsherr who has to wait); where there is no way
  (the right rule), he says so.
- Choices not in the doc: in Neue Lage the scribe is Berthold (−20), so the stale 100 really promises money that is
  gone; the Ratsherren are Gotthard and Lambert (names no other door uses); "Nachsehen" in Python is
  `tafel = alt = buch` … `if buch == alt:`; the reader-writer lock is sketched as `rw.acquire_read()` etc.

## The Karte des Reiches (S3, later S5 and T6)

- Data and rules (pure): `web/src/advent/realm.ts`. A `Realm` is places (`castle`, `seat`, `village`, `monastery`,
  `ford`, `bridge`, `forest`, `crossroads`, each with a position on the drawing and optionally a `lord`), roads with a
  `length` (days, or T6's hours) and the river as a line. `neighbours`, `routeLength`, `shortestRoute` (Dijkstra; roads
  can be closed, for T6's flood), `routeOf`, `passes`, `routeUntil`, `pointAlong` (where a messenger is on the drawing).
  `KINGDOM` is King Balduin's realm shared by S3 and S5: the Königsburg, twelve seats, the Dunkelwald (St. Gallus
  beyond it), the Tannenwald, the Graue Fluss with Furt (on the way to Bertram) and Brücke (on the way to Konrad). T6
  brings its own section (a unit test checks its 13 / 10 / 12 hours with this module).
- Screen: `web/src/advent/realm-view.ts`, `createRealmMap(realm, { lengths, onPlace })`: draws everything with names;
  `setFigures` (robbers with a sack and a count, a hut), `walk(walkers, ms)` (messengers, escorts, thieves carrying a
  chest, an opened chest, a key, a basket or a letter; they can be stopped at a place for a while, vanish on arrival;
  `ms` 0 for reduced motion), `markPlace`/`markRoad` (`alert` ring, `good` gold glow, `from`/`to`), `tag` (T6's
  tablets), `bubble(id, { text, mood, dx, dy })` (a speech bubble at a place, red `bad` / green `good` / plain
  parchment in both themes, kept
  inside the view; a walker's `pause.say` pops one the moment he is stopped, and `onStop` lets the door count it right
  then), `focus(ids)` (zoom to a few places; names that would be cut off at the edge and places outside are hidden),
  `overlay` (S5's threads). A robber's badge that changed bumps once. Place names are 12 px on the drawing (about
  11 px on a phone). `carryIcon` draws one carried thing for lists below the map.

## S3 Das Schnappschloss

- Rules: `web/src/advent/padlock.ts`. Six months (März–August), every month twelve chests to the castle. Three
  robbers: Dunkelwald (Ried, Adelheid, Friedrich pass him) and Tannenwald (Kunigunde, Ottokar, Walburga) keep what
  they catch; the one at the Furt (Bertram, Ruthard) is a spy: he looks, copies keys in wax and lets the messenger go.
  Who is stopped when (`AMBUSHES`) and the burglary at Burg Ried in June are the same for every choice; only what the
  loot is good for differs. Read reports per month: one lock for all 0, 0, 0, 1, 4, 7 (with the shared key the
  Dunkelwald stops everyone on his road); own locks 4 (Bertram's key copied on its way out in March, plus the Ried key
  for Ried's chest); armed men 2 (two lost fights, and the robber has the Ried key); snap locks 0 (Adelheid's basket is
  taken and replaced, the thieves find no key). `firstMishap` gives the moment "Noch einmal langsam" stops at.
  `tryBasket` (step 2) and `giftPlan` (step 3) are pure too. Unit tests check all of it.
- Screen: `web/src/advent/padlock-view.ts`, door data `web/src/advent/doors/s3-padlock.ts`.
- Steps: (1) pick an order (the choices sit under the map; while the months run they step aside and the picked
  order stands above the map, "anders wählen" until the first month), then "Ein Monat vergeht" or "Bis August" (runs
  the months on their own and halts once at the month it first goes wrong, e.g. March for own locks, June for one
  lock for all; pressed again it runs to the end). Messengers walk; where a robber stops one a bubble says what he
  got ("Zu! Mist.", "Zu.", "Offen!", "Abdruck!", "Au! Weg hier!" for the armed men, "Ein Schlüssel!" when the thieves
  of Ried arrive), and the plaque "Gelesen: n" above the map and the robbers' badges go up at that moment. Under the
  map only the current month's news (red where something was read or a key got away), all months collapsed below;
  the list of read reports and the sacks below that. A wrong order: the verdict, the choices come back with it
  struck through, "Noch einmal langsam" scrolls back to the map, replays the month it went wrong and halts at the
  place (ring and bubble). Snap locks end the step: the castle glows, "Alles nur für mich!", every robber "Alles zu!",
  the plaque turns green at 0, the choices go away. (2) The robber's basket, each try played out with a bubble: the
  open lock goes to the chest and rattles ("Passt nicht!"), a lock clicks shut and drops to the ground ("Klick … und
  jetzt?"), the basket is tipped out ("Kein Schlüssel?!"); after the first two the basket flies into the river with a
  splash ("Pah! Weg damit!"). (3) Neue Lage on the zoomed map, now above the choices (Albrecht, Furt, Bertram,
  Königsburg): the king's lock ("Geht nicht auf!" at Bertram, "Für mich? Wie nett!" at the castle), Albrecht's own
  (stays shut), Bertram's key ("Abdruck!" at the Furt), Bertram's snap lock ("Danke!" for the basket, then "Offen! Nur
  für mich." and a glow at Bertram; ends the step).
- Help level 3 (steps 1 and 3): "Beim Schmied", a snap lock to press shut and open with the king's key, and the right
  choice gets a dashed outline.
- Choices not in the doc: the twelve lords' names (Ried, Adelheid, Friedrich, Leopold, Mathilde, Albrecht, Bertram,
  Ruthard, Konrad, Kunigunde, Ottokar, Walburga: Ottokar and Kunigunde as in S10/N12, Ruthard as in S5); the robber
  at the Furt lets messengers go (as in the doc's wax scene), so he never keeps chests; the burglary at Ried happens
  in every order (with own locks it costs only Ried's chest; with snap locks there is no key to steal); with armed
  men the shared lock stays; the months are März–August.

## The Warteschlange (C7, later N5 and N7)

- Rules (pure): `web/src/advent/queue.ts`. `Clock`: `at(time, what)` / `after(delay, what)`, `run(until)` lets
  everything due happen in time order (same time: in the order planned); what happens may plan more, and `run` can be
  called again with a later time, so a player can act while time runs (N5's "Abschrift schicken" at `clock.now`).
  `Line<T>`: first come, first served, with since when each one waits (`longest`, `waitingLongerThan` for N7's moldy
  sacks, `joinFront`, `remove`). `Film<S>`: snapshots by time, `at(t)` for playing a day back. `seeded(seed)`: the same
  "random" every time (N5: which messenger slips). Time is just a number (C7 minutes after 8, N5/N7 days). Unit tests
  include an N7-like mill (30 sacks a day in, 10 out, the pile reaches 200) and N5-like letters with loss, answers and
  copies after five days.
- Screen: `web/src/advent/queue-view.ts`. `createTimeLapse({ from, to, rate, pace, onTime })` runs the time with
  requestAnimationFrame and calls the door's drawing every frame (`play`, `finish`, `stop`, `setFast`; reduced motion
  jumps to the end); the optional `pace(t)` lets dull stretches pass faster (C7: three times as fast while someone
  talks on and on); `timeControls` ("Schneller", "Bis zum Ende"); `createBoard(caption, columns)`, a table with one row
  per run, kept in order of a number (C7: the hourglass), the latest marked.

## C7 Die Sanduhr der Audienz

- Rules: `web/src/advent/audience.ts`. The doc's twenty petitioners (Gerbrand 720 minutes: ten years of wool prices),
  8:00 to the bell at 18:00 (600 minutes), every turn 2 minutes (1 forward and bow, 1 stepping back). Rules: `line`
  (0 of 20), `rank` (Graf, then Gerbrand: only the Graf, at 8:42), `shortest` (everybody claims "Nur ganz kurz,
  Majestät", the order stays: 0), `sentence` (one minute each; matters under 10 minutes fit, the other 10 go home; the
  hall is empty at 9:00), `slice` (round robin; nobody steps forward who cannot bow before the bell; at the bell the
  line and a speaker cut off go home). `hallAt(day, t)` gives everybody's place and the sand at any minute;
  `outcome` the board's numbers; `thursdays(slice)` Gerbrand's weeks for the Neue Lage. Unit tests reproduce the doc's
  table exactly (1: 13, 9:09, 15:27, 400; 5: 17, 8:18, 10:28, 178; 15: 18, 8:33, 8:29, 86; 30: 18, 8:48, 8:44, 60;
  120: 18, 10:18, 10:14, 40) and that on the slider the goal holds exactly for 15 to 40.
- Screen: `web/src/advent/audience-view.ts` (the throne hall: sky and sun from 8 to 6, the clock, the queen with the
  hourglass (a longer one is drawn bigger), the line along the bottom with a bar of minutes over each, the widow and
  the boy named under their feet, the left door "heim" and the right door "fertig" with counts that bump (the words beside the counts, clear of the
  line's bars and bubbles; the hourglass's minutes beside the glass), the bell),
  door data `web/src/advent/doors/c7-audience.ts`. Under the wall a band fills as the sun goes: gold where someone
  spoke, red where people stepped forward, bowed and stepped back, a mark at 9, so where the day went is visible
  while it runs. People speak in bubbles when something happens to them: what they want when they step forward
  (Gerbrand year by year, "Wo war ich?" when he comes back), thanks on the way out (green), "Aber …!" when sent home
  (red), "Schon um?!" when the sand runs out; at nine the widow and the boy complain if they still wait; the queen
  nods off when one talks for more than 100 minutes and says "Ich sehe nur noch Verbeugungen!" when bowing takes
  almost half the day; in front of the throne only the current speaker has a bubble, and at the end of the day the
  petitioners' bubbles go. Tapping someone in line makes him say what he wants. The start button and the slider sit
  right under the hall and give way to "Schneller"/"Bis zum Ende" while the day runs.
- Steps: (1) "Audienz beginnt": Gerbrand talks all day, 0 of 20; (2) four rules, each first acted out in the hall (the queen asks
  who is most important and the Graf and Gerbrand step up; everybody answers "Nur ganz kurz"; "Einen Satz. Mehr
  nicht."; the big hourglass is fetched), then a day in time-lapse; wrong ones are struck through; the big hourglass from the treasury (120 minutes) ends the step: 18 done, but the widow at 10:14;
  (3) the slider (1, 5, 10, … 120 minutes), "Tag beginnen", the scribe's board, "Wer wann fertig wurde" and the
  queen's verdict (also as her bubble); the goal (widow and boy before 9, at least 18 done) ends the step and the
  right door glows; (4) Neue Lage: Gerbrand complains;
  "redet zu Ende" and "gar nicht mehr dran" get their scenes, "redet nächste Woche weiter" shows the scribe's sheet,
  Thursday by Thursday with the player's hourglass (5 or 6 Thursdays), the lines written one after the other.
- Help level 3 (step 3): the scholar sets the slider to 15 and it gets a dashed outline.
- Choices not in the doc: the slider goes in steps of five (plus 1 minute): with every single minute the goal would
  also hold at 13 and 41 (a unit test shows it), so the steps make the doc's "15 to 40" exact. Step 2's hourglass is
  the big one of two hours, so step 3 has something to improve. Gerbrand needs 720 minutes; the petitioners' matters
  ("about") and looks; the "sentence" rule's line at 10 minutes (exactly half go home, as in the doc); in the Neue Lage
  whoever was not done comes back in front and the others are new petitioners with the same matters. The doc's step 2
  scene says the boy is done and the widow right after; with the widow ahead of him in line she is done first for any
  hourglass of 10 minutes or more, so the game says it that way round.

## Tests

`web/src/advent/*.test.ts` (dates, override, mapping rules, the tree's shape, the Lichterkette's orders and wishes, door data, the dragon's numbers, the Fadenbrett's threads, S13's Postbuch, N12's lion, letter and numbers, T14's tablets, crews, chain and rain, N6's chronicles, readings and best tables, the Zeitleiste with a
C1-like deadlock toy, C2's counts and rules, the realm's routes and T6's numbers, S3's six months for every order, the Warteschlange with N5/N7-like toys, C7's table and rules) and
`e2e/advent.spec.ts` (Home card, November/December with the tree's rows and today's glow, the Lichterkette in November and on 1 December, T4, S13, C2, N12, S3, T14, N6 and C7 played to the end with `?heute=`).
