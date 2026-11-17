# Sorting game ("Der Geldwechsler" / "The moneychanger")

A small game about sorting, not about Python. A medieval moneychanger gets a stack of coins of different weight
(clipped coins are lighter) and must sort it: lightest on top, heaviest at the bottom. The player sees every coin's
weight, but may only use the moves a computer has. A human would just put each coin where it belongs; here a coin
can only be compared with certain coins and put in certain places. The game counts the comparisons, the way sorting
algorithms are compared, and expects nothing: there is no budget, no failing, any number of comparisons is fine.
The point is to try things and see what they cost.

**Status: built** as advent door G1 on day 1 (`web/src/advent/doors/geldwechsler.ts`, rules in `advent/scale.ts`, picture in `advent/scale-view.ts`, cards in `advent/scale-explain.ts`). It is German only and not a route of its own. The three chapters are the door's three steps; the three levels are tabs inside each step; a step's "Weiter" appears once one level of the chapter is solved. The player's own best per level lives as long as the page.

**Feel (added later):** after every move one line says what it did ("9 g ist leichter: sie liegt obenauf.", "Gemischt: 4 Wägungen."); the coin just weighed against lights up, a placed coin pops, heavier coins are drawn a bit bigger, a solved stack shines coin by coin and the hint compares with the player's own earlier try ("Neuer Bestwert! Vorher: 11."). None of it with reduced motion except the text.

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

## Levels

Each chapter has the same three stacks, so counts can be compared across chapters:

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
- e2e on a phone viewport: solve 1.1 and 3.1; the counter goes up only on comparisons; "Nochmal" restores the stack.

## Decided

- No reference count next to the player's count; no budget; no failing.
- German only (the advent calendar is German only).
