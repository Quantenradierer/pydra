# Sorting game ("Der Geldwechsler" / "The moneychanger")

A small game about sorting, not about Python. A medieval moneychanger gets a stack of coins of different weight
(clipped coins are lighter) and must sort it: lightest on top, heaviest at the bottom. The player sees every coin's
weight, but may only use the moves a computer has. A human would just put each coin where it belongs; here a coin
can only be compared with certain coins and put in certain places. The game counts the comparisons, the way sorting
algorithms are compared, and expects nothing: there is no budget, no failing, any number of comparisons is fine.
The point is to try things and see what they cost.

**Status: built** as advent door G1 on day 1 (`web/src/advent/doors/geldwechsler.ts`, rules in `advent/scale.ts`, picture in `advent/scale-view.ts`, cards in `advent/scale-explain.ts`). It is German only and not a route of its own. The four chapters are the door's four steps; the three levels are tabs inside each step; a step's "Weiter" appears once one level of the chapter is solved. The player's own best per level lives as long as the page.

**Feel (added later):** after every move one line says what it did ("9 g ist leichter: sie liegt obenauf.", "Gemischt: 4 Wägungen."); the coin just weighed against lights up, a placed coin pops, heavier coins are drawn a bit bigger, a solved stack shines coin by coin and the hint compares with the player's own earlier try ("Neuer Bestwert! Vorher: 11."). None of it with reduced motion except the text.

**Chapter 4 and the Kassenbuch (added later):** the first three chapters only ever ask "sort everything", so a player had little to find out after a minute. Chapter 4 changes the goal: find the one coin on a given place (the middle, or the 3rd heaviest of 15), with the divider moves of chapter 3. Only the pile that holds the place may be opened, the rest may stay unsorted, and the end says how many coins never had to be sorted. Chapters 1 to 3 show the player's own "Kassenbuch": the best count of each of the three stacks in each chapter, side by side, so the same coins can be compared across methods (own numbers only, no reference).

## Principles

1. **Weights are visible, moves are limited.** Every coin shows its weight. Only the moves of the current chapter
   are offered, so the player sorts like a computer, not like a human.
2. **Every weight is unique**, so a comparison always has an answer: lighter or heavier.
3. **One counter: comparisons ("Wägungen").** Every comparison puts both coins on the scale for a moment (about
   0.4 s, none with reduced motion) and adds 1. Nothing else costs anything.
4. **No expectation.** No budget, no stars, no "too many". When the stack is sorted the game shows the count and the
   player's own best for this level, and offers "Nochmal" (same coins) and "Weiter".
5. **The goal is in the picture.** One line at the top: „Sortiere den Stapel: die leichteste Münze nach oben.“

## The table

| Piece | What it is |
| --- | --- |
| Old stack | Left. The unsorted coins; only its top coin can be taken. |
| Hand | The coin just taken, shown above the table until it has a place. |
| Substacks | The middle of the table. Each one is sorted, lightest on top. Only its top and (from chapter 2) its bottom coin can be compared with. |
| New stack | Right. Where the merged result lands; when it holds every coin, the level is done. |
| Scale | Small, top centre; shows the last comparison ("12 g < 17 g"). |
| Counter | Top right: "Wägungen: 14", and "Bestwert: 11" once the level was solved before. |

## Chapter 1: Oben drauf (sorting into stacks, then merging)

Moves while the old stack has coins:

- **Take** the top coin of the old stack into the hand (free).
- **Compare with the top** of a substack (1 comparison). If the coin is lighter, it goes on top. If not, it stays
  in the hand and the substack shakes.
- **New substack**: put the coin down as a new substack of its own (free).

When the old stack is empty, **merging**: tap two substacks. They are merged like in merge sort: the two top coins
are compared, the lighter goes to the merged stack, until one side is empty and the rest follows for free. This
runs by itself, one comparison after the other, and each one is counted. Repeat until one stack is left; it goes
to the new stack and the level is done.

What the player can find out: many small substacks are cheap to fill but expensive to merge; which two substacks
to merge first changes the count (similar sizes are cheaper).

## Chapter 2: Oben oder unten (both ends)

As chapter 1, plus:

- **Compare with the bottom** of a substack (1 comparison). If the coin is heavier, it slides underneath.

A coin that is neither lighter than the top nor heavier than the bottom cannot go on that substack (a 5 for a
substack 3 … 9); it goes to another one or starts a new one. With both ends there are fewer substacks, and merging
gets cheaper.

## Chapter 3: Der Teiler (quicksort)

Different moves, no substacks:

- **Draw a divider**: a random coin of the old stack is put in the middle of the table (free).
- **Take** the top coin and **compare with the divider** (1 comparison): lighter goes to the pile on the left,
  heavier to the pile on the right. There is no other choice.
- When the old stack is empty, the row reads: left pile, divider, right pile. The piles are not sorted. **Tap a
  pile with more than one coin** and it becomes the old stack again: go through it again, with a new divider. The
  piles keep their place in the row.
- When every pile has at most one coin, the row is sorted; it is pushed together onto the new stack (free).

What the player can find out: a divider from the middle splits well and is cheap; a divider that happens to be the
lightest or heaviest coin splits nothing and is expensive. "Nochmal" draws new random dividers.

## Chapter 4: Nur die Mitte (quickselect)

Same moves and table as chapter 3, other goal. The picture says "Gesucht: Platz 4 von 7, von leicht nach schwer." and
labels every part of the row with the places it covers ("Plätze 1–5", "Platz 6"). The part that holds the wanted place
has a dashed gold outline; the other piles are dimmed and cannot be opened. The level is done when the wanted place is
a single coin (a divider, or a pile of one): "Gefunden: 23 g liegt auf Platz 4! 11 Wägungen, 2 Münzen blieben ungeordnet."
Levels: 7 coins (place 4), 11 coins (place 6), 15 coins (place 13, the 3rd heaviest). Card: Quickselect, `statistics.median`.

## Levels

Chapters 1 to 3 have the same three stacks (chapter 4 has its own, bigger ones, above), so counts can be compared across chapters:

| Level | Coins | Stack |
| --- | --- | --- |
| x.1 | 5 | mixed |
| x.2 | 8 | mixed |
| x.3 | 8 | already almost sorted (two neighbours swapped) |

The chapters are open from the start; nothing has to be "passed". A level counts as solved when its stack is sorted
once.

## After each chapter: "Was steckt dahinter?"

A folded card, short, with a picture or a few lines of Python:

1. **Patience Sorting und Mergesort**: sorted runs, then merging two sorted runs with at most n−1 comparisons;
   merging similar sizes is cheaper.
2. **Beide Enden**: a double-ended queue (`collections.deque`, `appendleft` and `append`).
3. **Quicksort**: the divider is called the pivot; a good pivot halves the work, the worst one makes it about n²/2;
   that is why it is chosen at random.
4. At the end: Python's `sorted()` (Timsort) looks for already sorted runs and merges them, like chapter 1. On
   x.3, the almost-sorted stack, compare the counts.

## Tests

- Pure logic (`scale.ts`): the moves, what each comparison does, the merge count (a merge of a and b coins costs at
  most a+b−1), the divider row, "sorted" at the end.
- Unique weights in every level.
- A seeded random divider, so tests are repeatable.
- Chapter 4: the right coin is found on every level and seed; only the pile with the wanted place can be opened; it usually weighs less than sorting.
- e2e on a phone viewport: solve 1.1, 3.1 and 4.1; the counter goes up only on comparisons; "Nochmal" restores the stack.

## Decided

- No reference count next to the player's count; no budget; no failing.
- German only (the advent calendar is German only).
