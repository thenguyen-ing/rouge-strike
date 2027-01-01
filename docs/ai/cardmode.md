# Card mode

A mode of its own (title > Card mode), modelled by the user on the board game Tam Quoc Sat: a roguelike run of three stages, a map in each. Concept and first decisions in Vietnamese: `docs/card-mode/CARD_MODE_V2.md`. It shares looks, names, drawing code and the map sheet with the main game: no stats, no `g.run`, no Fame.

| File | What is in it |
|---|---|
| `src/data/cardmode.js` | Suits, types, gold cards (`RARES`), own cards (`OWN`), packs of eight (`PACKS`), players (`GENERALS`: 8 for each position), `FORMATIONS`, `SHAPES`, `EXTRA_HP`, `STAGES` (difficulty: HP, gold cards, taught skills; bosses), `CAP` |
| `src/data/cardskills.js` | `SKILLS`: every skill as data; the list of keys is at its top. `BOSS_RULES`: the same for a boss's whole team |
| `src/data/cardevents.js` | Events and the training ground (`WORKSHOP`), choices as data |
| `src/engine/cardmode/skills.js` | Reads the keys: `trait`, `sum`, `judges`, `turnsInto`, `holder`, `whyNotLearn` |
| `src/engine/cardmode/rules.js` | `newMatch(seed, home, away)`, `play(M)` = a generator that yields events `{ ev }` and questions `{ ask, side }` |
| `src/engine/cardmode/hand.js`, `acts.js` | Cards of a side (take, draw, drop, rob, show) and stun; skills he uses himself (key `act`) and the swap |
| `src/engine/cardmode/ai.js` | `decide(M, question)` for the other side |
| `src/engine/cardmode/run.js`, `cards.js`, `rivals.js` | The run: map, `todo` queue, prizes, events, teaching, shop, signing, saving; cards of a player; teams you meet and both sides for `newMatch` |
| `src/engine/cardmode/draft.js` | The start: `newDraft(seed)`, 3 of 6 formations, then 5 players for each position; `stepOf` says what is being chosen |
| `src/engine/cardmode/replay.js` | A match on disk = seed + your answers as numbers; `catchUp` plays them again |
| `src/ui/cardmode/screens.js` | All screens (`cards`, `cards_map`, `cards_match`, `cards_club`, `cards_learn`, `cards_event`, `cards_over`), `route` (which one is next), save (`rogue-strikers-cards-v2`) |
| `src/ui/cardmode/map.js` | Map, built on `screens_map.js` (methods `runOf`, `label`, `ground`, `toShop`, `manOf`, `drawSheet` are there for it) |
| `src/ui/cardmode/draft.js`, `deck.js` | Screen of the draft; a deck in order (`sorted`) and counted (`tally`, `drawCounts`) |
| `src/ui/cardmode/club.js`, `learn.js`, `event.js` | Deck and shop (pages Deck and Players), picking a card, free improvements; teaching; events |
| `src/ui/cardmode/table.js` | The match: events, sounds, texts, what waits for you. Mixed in: `table_input.js`, `table_draw.js`, `flights.js` (cards on the move, piles), `moments.js` (judgement, duel, cards shown, cut-in), `drag.js` (pulling a card onto the table), `flare.js` (who did it: seat and pitch light up; own card acted out, `ACT`; goal scene) |
| `src/ui/cardmode/stage.js`, `art.js`, `help.js`, `people.js` | Pitch; cards; rules pages; who is who and `tapScreen` |

- **User's wishes**: a cancelled move gives the ball to the man who stopped it; players stay where the play left them; no percentages, no face-down fights; a judgement or a duel must never look like a card to play; discarded cards fly to the pile and never lie on the table; the deck view is shuffled so that it tells nothing.
- **User's decisions 2027-01-01**: after a turn (passed on or ball lost) a side keeps as many cards as its goal has HP, at least 2, elite 3 and boss 4 at most, and chooses what to put down; who loses a challenge is stunned for the next turn (no ball, no defending, no skill; never a keeper; over when both sides line up). Judgements, duels, own cards and skills of the others stay on the screen until "Go on" (`STOPS` in `table.js`; the button "Stops" at the top: key, all, off). A skill can be taught to any player; three places, the first is his own and locked. Three stages. Goal HP full before every match.
- **User's decisions for the update of 2027-01**: a card is played by dragging it (no tap twice; the same for a duel, a discard, showing); tapping only reads. The side that must show cards picks them itself, for Foreseer the one who looks picks. "No card can block" (`M.clear`) never stops skills. Showdown: before the first card only; win = the usual stun, lose = no cards this turn (the pass may be stolen), level = nothing. Exhausted waits on the man until he has the ball, one at a time. Your goal = the full scene of the main game, theirs about a second.
- **User's design for the start and the shop (2027-01)**: pick one of three random formations, then keeper, defenders, midfielders, forwards, five random players for each position, as many as the formation needs. The deck in the shop is one deck, never split by player, can be sorted (type, suit, number) and shows how many cards of every type and suit there are. My own calls, not confirmed: 8 players a position, a new skill for each of the 20 new ones, six formations, 0-2-2 has 1 HP more (without it the weakest by far), tapping a count picks those cards out.
- A formation may have nobody in an area: never expect a DF, MF or FW (`?? men[1]`).
- **Seen cards** lie in `T.open` of the side that holds them, until they leave the hand. Every skill must tell who used it: an event of its own or `skills: [[man, id]]` on the event it changed; the screen does the rest (`mark`).
- **Nothing stands out before you choose it** (user's wish): a card rises only when it is chosen; the mark of the keys (`focus`) shows only while `keyed` (last input was a key or gamepad). On the map (both modes) a finger has no hover to take away: the main button is `playKey` in `screens_map.js`, and it always leads on.
- **A new skill** = one line in `SKILLS` with an icon that exists. Never ask for a skill by name in the rules, only for a key; a new key goes into `skills.js` / `rules.js` once and into the comment at the top of `cardskills.js`. A keeper cannot learn skills for the man with the ball (he never has it).
- **A run**: `run.todo` holds what waits before the map (`card`, `skill`, `free`, `event`), its first entry decides the screen. The shop is open all the time, like in the main game. A rival belongs to his place on the map (`rivalAt`), so the map can show him.
- The view of the deck shuffles with `Math.random`, never with `M.rng`: the match on disk would go another way.
- Changing the rules, the AI, packs, skills or `rng` calls breaks matches in progress (the replay ends elsewhere): raise `RULES` in `replay.js`. The run is kept, only the match begins anew.
- Tests: `cardmode`, `structure`, `interface` (map). Balance: `node tools/card_sim.js 500` (random draft, AI on both sides, a simple way to grow; it clears about 5%), `all` goes on after defeats to see every stage, `skills` adds matches won by formation and starting skill (2027-01: skills 57 to 74%, formations 60 to 79%), `fixed` = always the team `YOU`.
- `docs/concept/duel*`, `docs/concept/stun*` are old demos with rules of their own; their build scripts no longer fit `src`.
