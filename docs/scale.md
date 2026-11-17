# Sorting game ("Der Geldwechsler" / "The moneychanger"), version 2: hidden weights

Advent door G1 (day 1), German only. A medieval moneychanger must line up coins from lightest to heaviest. The coins
all look alike; their weights are **hidden**. The only source of truth is the balance scale. So every weighing is a
real decision, and the fun is deduction: "Ich weiß schon, dass A leichter als C ist, ohne zu wiegen."

Version 1 (visible weights, computer-only moves, commits 66fc152 to d40db63) was dropped: the player never had to
think (the right move was always obvious from the weights) and the clever part, merging, ran by itself.

## Principles

1. **Weights hidden until solved.** A coin shows only its letter and colour (A, B, C, …). After the level is
   solved, the weights appear under the coins.
2. **The player does all the thinking; the game does the bookkeeping.** The game remembers every weighing and
   draws what follows from it (also by chain: A < B and B < C proves A < C). Nothing runs by itself that the player
   should decide.
3. **The goal is in the picture:** between every two neighbours on the shelf there is a mark: green `<` when the
   order of that pair is proven, red `>` when it is proven wrong, grey `?` when unknown. The level is solved when
   every coin is on the shelf and all marks are green.
4. **One counter: Wägungen.** No budget, no failing, no reference count; the player may weigh as often as they like.
   Own best per level and the Kassenbuch (own bests side by side) stay.
5. Tap only on a phone in portrait, short texts, one bubble at a time, dark mode, reduced motion.

## The table

| Piece | What it is |
| --- | --- |
| Tisch | The coins not yet on the shelf, in a loose group at the top. |
| Regal | A row of slots, feather left (leicht), anvil right (schwer). Between neighbours the `<` / `>` / `?` marks. |
| Waage | Centre. Two coins fly onto the pans, the heavier side sinks (about 0.5 s, none with reduced motion). |
| Tafel | A small slate listing what was weighed ("A < D"), newest on top, the last few visible, the rest folded. |
| Zähler | "Wägungen: 7", "Bestwert: 6". |

## The two verbs (all chapters)

- **Weigh:** tap a coin, then a second coin (on the table or the shelf). They are weighed: 1 Wägung. The result goes on
  the slate and updates every mark it proves.
- **Place:** tap a coin, then a gap on the shelf: it moves there (free). Coins on the shelf can be moved the same way.
  Moving changes the neighbours, so the marks are recomputed from what is known; no knowledge is lost.

A tapped coin is lifted (outline); the hint line says what the second tap can do ("Tippe eine zweite Münze zum
Wiegen oder eine Lücke im Regal"). Tapping it again puts it down.

Weighing two coins whose order is already proven is allowed but answered by the slate without using the scale:
„Das weißt du schon: A < C.“ (0 Wägungen). This is the moment the deduction pays off, so it must be visible.

## Chapters

Every chapter uses the same table and verbs; what changes is the starting situation and one tool.

| Chapter | Start | Tool | What the player discovers |
| --- | --- | --- | --- |
| 1 · Die Waage | 4 coins on the table | none | Weigh, place, the marks; with 4 coins chains already save weighings |
| 2 · Zwei Lehrlinge | two rows of 4, each already proven in order (their marks green), shown as two short rows | none | Merging by hand: weighing the two fronts is enough, 8 coins in at most 7 weighings |
| 3 · Der Teiler | 7 coins on the table | **Teiler**: tap "Teiler" and a coin; from then on one tap on another coin weighs it against the divider and moves it to the left or right side of it | Splitting: everything left is lighter, so the two sides never need to be compared |
| 4 · Der große Beutel | 8 coins | everything | Free play with all ideas; own best and Kassenbuch matter here |

Each chapter has 2 or 3 levels (more coins, or an unlucky start such as an almost sorted table). Exact level
contents are up to the builder; every level must have unique weights.

## After each chapter: "Was steckt dahinter?"

A folded card, short: (1) Vergleichen and Transitivität (a < b, b < c ⇒ a < c), the slate as a computer's memory;
(2) Mergesort: merging two sorted lists, at most n−1 comparisons, Python code; (3) Quicksort and the pivot; (4) why a
computer must do exactly this: `sorted()` sees no weights either, only `<`; Timsort.

## Tests

- Pure logic: weighing, the knowledge with transitive closure, the marks, "solved", the 0-Wägungen answer, the
  divider tool, unique weights.
- e2e on a phone viewport: solve 1.1; a chained deduction gives „Das weißt du schon“; weights appear only after solve.

## Status (built)

Rules in `web/src/advent/scale.ts` (class `Game`, with unit tests), picture in `scale-view.ts`, cards in `scale-explain.ts`, styles
in `scale.css`. Decisions the spec left open:

- Levels: chapter 1 has 4, 5 and 6 coins; chapter 2 has 3+3, 4+4 and "4+4, glatt" (one whole row lighter than the other, so a
  single weighing of the two ends proves everything); chapter 3 has 7, 8 and 9 coins; chapter 4 has 8, 10 and "8, fast sortiert".
  Letters are not in weight order (except in "fast sortiert"), so a letter tells nothing.
- Table: a list of trays (piles). In chapter 2 the two rows are piles whose neighbours already show a green `<`. A tray only shows
  a mark between neighbours whose order is proven.
- The shelf only holds the coins placed so far (no empty slots); a gap lies in front of every coin and after the last one. A gap
  between two coins shows their mark; while a coin is lifted the gaps are drop targets. Rows of at most 4 coins.
- Teiler: tap "Teiler", then a coin of a pile with at least two coins. The pile becomes three trays (leichter, Teiler + not yet
  weighed, schwerer); one tap per coin weighs it with the Teiler and sends it left or right. The Teiler can be put away until the
  first weighing. When the last coin is weighed the three trays become ordinary piles; each can be split again.
- After a weighing the note says what else follows from it ("Daraus folgt auch: B < C"), so chains are visible when they arise.
- A lifted shelf coin can go back to the table ("Zurück auf den Tisch").
- The Kassenbuch shows own bests per chapter and level; the "Was steckt dahinter?" cards appear once a level of that chapter is solved.
- A test plays randomly through all chapters and checks that no coin label ever says "undefined"; the e2e checks the page text after every tap.
