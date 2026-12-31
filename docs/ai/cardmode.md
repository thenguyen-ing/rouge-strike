# Card mode

A mode of its own (title > Card mode), modelled by the user on the board game Tam Quoc Sat: a roguelike run of three stages, a map in each. Concept and first decisions in Vietnamese: `docs/card-mode/CARD_MODE_V2.md`. It shares looks, names, drawing code and the map sheet with the main game: no stats, no `g.run`, no Fame.

| File | What is in it |
|---|---|
| `src/data/cardmode.js` | Suits, types, gold cards (`RARES`), own cards (`OWN`), packs of eight (`PACKS`), players (`GENERALS`), `STAGES` (difficulty: HP, gold cards, taught skills; bosses), `CAP` |
| `src/data/cardskills.js` | `SKILLS`: every skill as data; the list of keys is at its top. `BOSS_RULES`: the same for a boss's whole team |
| `src/data/cardevents.js` | Events and the training ground (`WORKSHOP`), choices as data |
| `src/engine/cardmode/skills.js` | Reads the keys: `trait`, `sum`, `judges`, `turnsInto`, `holder`, `whyNotLearn` |
| `src/engine/cardmode/rules.js` | `newMatch(seed, home, away)`, `play(M)` = a generator that yields events `{ ev }` and questions `{ ask, side }` |
| `src/engine/cardmode/ai.js` | `decide(M, question)` for the other side |
| `src/engine/cardmode/run.js`, `cards.js`, `rivals.js` | The run: map, `todo` queue, prizes, events, teaching, shop, signing, saving; cards of a player; teams you meet and both sides for `newMatch` |
| `src/engine/cardmode/replay.js` | A match on disk = seed + your answers as numbers; `catchUp` plays them again |
| `src/ui/cardmode/screens.js` | All screens (`cards`, `cards_map`, `cards_match`, `cards_club`, `cards_learn`, `cards_event`, `cards_over`), `route` (which one is next), save (`rogue-strikers-cards-v2`) |
| `src/ui/cardmode/map.js` | Map, built on `screens_map.js` (methods `runOf`, `label`, `ground`, `toShop`, `manOf`, `drawSheet` are there for it) |
| `src/ui/cardmode/club.js`, `learn.js`, `event.js` | Deck and shop, picking a card, free improvements; teaching; events |
| `src/ui/cardmode/table.js` | The match: events, sounds, texts, what waits for you. Mixed in: `table_input.js`, `table_draw.js`, `flights.js` (cards on the move, piles), `moments.js` (judgement, duel, cut-in) |
| `src/ui/cardmode/stage.js`, `art.js`, `help.js`, `people.js` | Pitch; cards; rules pages; who is who and `tapScreen` |

- **User's wishes**: a cancelled move gives the ball to the man who stopped it; players stay where the play left them; no percentages, no face-down fights; a judgement or a duel must never look like a card to play; discarded cards fly to the pile and never lie on the table; the deck view is shuffled so that it tells nothing.
- **User's decisions 2027-01-01**: after a turn (passed on or ball lost) a side keeps as many cards as its goal has HP, at least 2, elite 3 and boss 4 at most, and chooses what to put down; who loses a challenge is stunned for the next turn (no ball, no defending, no skill; never a keeper; over when both sides line up). Judgements, duels, own cards and skills of the others stay on the screen until "Go on" (`STOPS` in `table.js`; the button "Stops" at the top: key, all, off). A skill can be taught to any player; three places, the first is his own and locked. Three stages. Goal HP full before every match.
- **A new skill** = one line in `SKILLS` with an icon that exists. Never ask for a skill by name in the rules, only for a key; a new key goes into `skills.js` / `rules.js` once and into the comment at the top of `cardskills.js`. A keeper cannot learn skills for the man with the ball (he never has it).
- **A run**: `run.todo` holds what waits before the map (`card`, `skill`, `free`, `event`), its first entry decides the screen. The shop is open all the time, like in the main game. A rival belongs to his place on the map (`rivalAt`), so the map can show him.
- The view of the deck shuffles with `Math.random`, never with `M.rng`: the match on disk would go another way.
- Changing the rules, the AI, packs, skills or `rng` calls breaks matches in progress (the replay ends elsewhere): give the key in `save.js` a new number.
- Tests: `cardmode`, `structure`, `interface` (map). Balance: `node tools/card_sim.js 500` (AI on both sides, a simple way to grow; it clears about 7%), `... all` goes on after defeats to see every stage.
- `docs/concept/duel*`, `docs/concept/stun*` are old demos with rules of their own; their build scripts no longer fit `src`.
