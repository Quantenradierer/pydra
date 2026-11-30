# Handover: Router-Schalter prototype

You take over this work from a previous session, and you now talk to the user directly. The user writes short messages; answer them briefly.

## What this is
- A throwaway, playable prototype of a learning game for Pydra (a German learning PWA, repo /var/home/leto/projects/pythontrainer). It answers one question: is the core minute fun?
- The user has had 12 game ideas fail because they weren't understandable or weren't fun. The causes were chores without decisions, too much tapping, and abstract bookkeeping.
- Genre: desk inspection, like Papers, Please but original. Use none of its names, art or look, and no border or Soviet styling.
- Theme: you are the router of a house. Network packets arrive as cards, and you route them by address.
- **Do not touch the Pydra repo.** Only its `node_modules/playwright` is used, via `require('/var/home/leto/projects/pythontrainer/node_modules/playwright')`.

## Files
All in /tmp/claude-1000/-var-home-leto-projects-pythontrainer/cfc6d1d0-6d2e-4302-84c8-293dfc8163a7/scratchpad/router/
- `index.html`: current game. One self-contained file, inline CSS and JS, opened via file://.
- `index.orig.html`, `index.v2.html`, `index.v3.html`: earlier versions, saved as backups.
- `play4.cjs`: Playwright bot (env vars REACT, WRONG, SHOTS, SMOKE, RM, SCHEME). It plays Day 1 and smoke-checks Days 2 and 3.
- `v4-*.png`: latest screenshots.

## Design state
- **3 days**, each with a memo, the shift and a summary, then an end screen. Oma's 80th birthday surprise is the story thread.
- **Addresses:**
  - 192.168.1.x is the Wohnhaus: Oma .5, Lena .7, Fernseher .2, and Rosa .4 once she visits.
  - 192.168.2.x is the Büro: Papa .3, Kim .5, Drucker .8, and Kims Musikbox .7 once it moves in.
  - Everything else is the Internet.
- **Day 1** has been reworked in three rounds; the user said "looks much better" after each:
  - You tap the receiving device's window, one tap per card. The front of the address picks the house, the last number picks the window.
  - From card 3 on, the owner is hidden until after the tap.
  - Every card carries a trap: .5 and .7 exist in both houses, "Von" misleads, 192.0.x looks local but isn't, and devices move in mid-shift.
  - A party bar at the top (💡✉️🎵🍰🎈) turns colourful when party messages arrive right. Secrets that reach Oma raise her suspicion.
  - 18 cards with no time pressure. Story cards are fixed, fillers are random.
- **Days 2 and 3** are still the old card-and-stamp layout, not reworked. The user asked to focus on Day 1 only.
  - Day 2 adds a Verwerfen stamp and two rules: a "falsche Oma" (a house device that came through the Internet door) and a hacked fridge sending bursts to an unknown address.
  - Day 3 adds a bedtime rule: no Internet for Lena's phone after 20:00.

## Open weaknesses in Day 1
- A fast tapper finishes in about 45 s; the target is 60–90 s.
- Some empty space appears above short cards in the second half.
- A lost party item can't be won back.
- The summary verdict line is generic.
- Untested with real beginners. Only bots have played it.

## How the user wants work done
These come from the user's saved memory notes:
- **Delegate builds.** Builds go to one Opus subagent, not the main session.
- **Fresh agent per round.** Spawn a new agent with a full brief for each round; never resume a finished one.
- **Constraints only.** Open-ended briefs give constraints, never ideas.
- **Keep agents lean.** DPR-1 screenshots, few of them.
- **Judge before relaying.** Review each agent's result yourself (look at a screenshot) before you report it.
- **Constraints for every round:**
  - Phone portrait 390×844, tap only, one tap per decision.
  - Short plain German for absolute beginners.
  - Light and dark mode, reduced motion respected.
  - Every card a real decision, never a reading test.
  - Day 1 lasts 60–90 s.
  - Effort goes into play, not polish.
- **Tell the user where to play:** open `index.html` in a browser, in phone view.

## Next step
Wait for the user's instruction. The likely next step is another improvement round on Day 1, or a human playtest.
