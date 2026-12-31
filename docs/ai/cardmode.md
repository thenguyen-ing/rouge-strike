# Card mode

A mode of its own (title > Card mode), modelled by the user on the board game Tam Quoc Sat. Concept, his decisions and open points in Vietnamese: `docs/card-mode/CARD_MODE_V2.md`. It shares only looks, names and drawing code with the main game: no stats, no `run`, no Fame.

| File | What is in it |
|---|---|
| `src/data/cardmode.js` | Suits, types, gold cards (`RARES`), own cards (`OWN`), packs of eight (`PACKS`), skills, players, the three opponents |
| `src/engine/cardmode/rules.js` | `newMatch(seed, home, away)`, `play(M)` = a generator that yields events `{ ev }` and questions `{ ask, side }` |
| `src/engine/cardmode/ai.js` | `decide(M, question)` for the other side |
| `src/engine/cardmode/run.js` | Deck of the run, prizes, shop, signing, decks of the opponents |
| `src/engine/cardmode/replay.js` | A match on disk = seed + your answers as numbers; `catchUp` plays them again |
| `src/ui/cardmode/screens.js` | Screens `cards` (pick five, continue), `cards_match`, `cards_club`, `cards_over`; saving (`rogue-strikers-cards-v1`) |
| `src/ui/cardmode/table.js` | The match: events, sounds, texts. Mixed in: `table_input.js`, `table_draw.js`, `flights.js` (cards on the move, piles), `moments.js` (judgement, duel, cut-in) |
| `src/ui/cardmode/stage.js`, `art.js`, `club.js`, `help.js`, `people.js` | Pitch; cards; between two matches; rules pages; who is who and `tapScreen` |

- **User's wishes**: a cancelled move gives the ball to the man who stopped it; players stay where the play left them; no percentages, no face-down fights; a judgement or a duel must never look like a card to play; discarded cards fly to the pile and never lie on the table; the deck view is shuffled so that it tells nothing.
- The view of the deck shuffles with `Math.random`, never with `M.rng`: the match on disk would go another way.
- Changing the rules, the AI, packs or `rng` calls breaks matches in progress (the replay ends elsewhere): give the key in `save.js` a new number.
- Tests: `cardmode`, `structure`. Balance over whole runs: `node docs/concept/duel/run_check.mjs` checks the old demo's copy, not `src`.
