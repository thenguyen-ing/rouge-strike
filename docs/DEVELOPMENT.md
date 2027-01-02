# Development guide

## Principles

- **The engine knows nothing about the screen.** `src/engine` and `src/data` have no DOM, audio or `localStorage`. The UI calls the engine, never the other way round.
- **Runs are reproducible.** Engine randomness goes through `src/rng.js` (`makeRng(seed)`, `hashSeed(...parts)`). Never use `Math.random` or the current date there; callers pass dates in. UI effects may use `Math.random`.
- **Odds are honest.** Previews run the same `evaluate()` as the real exchange. Put a new rule inside `evaluate` (or the helpers it calls) and the percentages stay right.
- **No build step, no dependencies.** Plain ES modules, tests on Node's built-in runner.

## Layout

```
index.html, style.css, serve.sh
assets/fonts/            Barlow Condensed (WOFF2) and its licence
assets/cards/            pictures of the card mode: cards, pitch, room (docs/ART_STYLE.md)
docs/                    GAMEPLAY, CONTENT (generated), DEVELOPMENT; ai/ = details for AI assistants
src/
  main.js                game loop, `g` object, music per screen
  rng.js  save.js  audio.js
  music/     the songs, their synth and the player
  data/                  plain content tables
  engine/
    field.js             positions, real-time movement, pressing, contact
    match.js             the door to the exchange rules, half time, penalties; the code is in match/ (table in docs/ai/match.md)
    preview.js           win-chance estimates
    tactics.js           lineup rules, formation, ratings
    talks.js             half-time plans of both teams
    formations.js        owned formations, bench seats, squad size, what the shop offers
    run.js               run state machine, opponents, rewards
    map.js shop.js packs.js lab.js market.js wager.js events.js daily.js meta.js
    snapshot.js          run + match <-> plain data (saving)
    collection.js        what the player has found, and how the pages are laid out
    synergy.js effects.js   bonuses -> one lookup object
    ai.js                auto-pilot for tests and simulations
    auto.js              Auto Mode: the AI plays the user's team in a real match
  ui/
    theme.js             colours, accent, slanted shapes
    keys.js              key bindings, `{ok}` tokens in texts
    renderer.js input.js widgets.js fx.js     basics
    common.js icons.js icon_art.js look.js synergy_ui.js  shared drawing
    pitch.js match_anim.js shot_anim.js shot_timeline.js                    match visuals
    turf.js stadium.js ball_fx.js                                           the scene: grass and lines; stands, fans, boards, lights; what the ball stirs up
    match_camera.js layers.js                                               camera between two exchanges; cached bitmaps of the scene
    anime.js rig.js parts.js body.js          the players: drawing kit; skeleton + clips (key poses); parts (builds, hair, eyes...); a body hung on the skeleton
    figure.js                                 full-body players on the pitch: which frames of which clip make a pose
    cutscene.js cutscene_timeline.js manga.js manga_people.js               faces and avatars; cutscenes: referee, cards, corners, end of a half
                                                                            (heads and shirts come from body.js)
    hype_timeline.js hype_fx.js               drama of shots, skills and big saves: when the world stops, and what is seen then
    celebration.js celebration_timeline.js                                  cutscene after your goals
    gait.js                                                                 run / stand / stride of the players on the pitch, smoothed
    restart.js                                                              dead ball: which stops wait for the player (kick-off, goal kick), timing of the keeper's kick
    tips.js                                                                 hover help: text of every icon, where it is on the screen
    screens.js           screen registry, phase -> screen, music
    screens_title.js     title: the two modes, the other keys; the rolling ball is title_field.js
    screens_menu.js      help, tutorial, level, starter, club, end
    screens_run.js       match intro, training, event, reward
    screens_shop.js      the shop: hall and four rooms (shop_art.js: their drawings)
    screens_pack.js      the pack of a beaten boss, opening a pack (card_back.js)
    screens_map.js       the stage map (scroll.js: its window)
    chrome.js motion.js  panels, buttons, chips... and how they move
    cards.js             collectible cards; kind_icons.js one sign per type of skill
    scoreboard.js match_hud.js notices.js   scoreboard, news, half time, full time
    screens_squad.js     tactics board
    screens_extra.js     wager, black market, leaderboard
    screens_system.js    settings, pause overlay, collection
    cardmode/            the card mode: screens and the table (docs/ai/cardmode.md, look: docs/ART_STYLE.md)
    screens_match.js     the match: state, clock, order of drawing; menus, input, drawing in match/ (table in docs/ai/match.md)
    tutorial.js
tests/  tools/
```

## How it fits together

### Run

`run` is a plain object with a `phase`. Engine functions change the phase, then the UI calls `g.route()`, which opens the matching screen (`screenOf`: an open pack first, then `PHASE_SCREEN`).

```
starter -> map -> intro | wager -> intro | lab | market | rest | event
intro -> (match) -> map | reward (elite) | perk (boss) | over | won
perk -> shop (of the next stage) -> its map
```

The shop is not a node. `run.shop` is stocked by `startStage`. It has four rooms (`ROOMS`); the goods of a room stay until `reroll(run, room)`, which leaves bought places (`soldOut`) as they are until the next stage. `run.stock[room]` counts its stocks in this stage (part of the seed) and `run.rerolls[room]` the price of the next one, which `pickNode` resets once per floor (`run.pricedFloor`). The UI opens it with `g.go('shop')` without changing the phase and leaves it with `g.route()`; only after a boss is `shop` a phase, so that it opens by itself. Call `refreshShelf(run)` before showing it: it takes off what the player got elsewhere and updates the prices.

A pack (`src/data/packs.js`, `src/engine/packs.js`) is drawn when you buy it or beat a boss, and lies in `run.pack` until `takePack(run, picks)`. It is part of the saved run, so a reload shows the same cards. The phase is already the next one; whoever drives a run (UI, autopilot, tests) deals with `run.pack` first.

### Match

1. `startMatch(run)` builds both teams with `makeTeam` and calls `createMatch`.
2. The UI sets `m.live = true` and calls `stepField(m, dt, input, rng)` every frame. It moves everyone and returns events: `contact` (somebody closed the carrier down), `think` (the AI wants to act) and `clock` (`TURN_TIME` seconds without an action cost a turn; `m.f.idle` is the time used up, shown on the scoreboard and only reset by `endTurn`).
3. A face-off starts with `beginBattle`. The player's choice goes to `step(m, choice, rng)`.
4. `step` calls `evaluate(ctx, rng)`, which is pure, then applies the outcome and returns `res`. `match_anim.js` animates `res` (shots: `shot_timeline.js` works out the timing, `shot_anim.js` draws it).
5. `finishMatch(run, m)` pays rewards and sets the next phase.

Tests and simulations leave `m.live` false. Players then jump to their formation spots after each exchange.

Coordinates: x 0-100 (home attacks towards 100), y 0-32. `attackP(side, x)` converts x to attack progress. A zone is 25 units.

### Stats

`src/data/stats.js` owns the keys: outfield `dri sho pas tac blk int spd pow tec`, keepers `cat pun spd pow tec` (`statKeys(p)`). Duels never read a number directly but through `eff(p, key)` = stat x coefficient (`COEF`: 10 is neutral, 2.5% per point), where points of the stat above 14 count half (`SOFT`, `worthOf`). `boxF(p, height)` adds the `box` trait of a player. The mod keys did not grow: `def` covers Tackle, Block and Intercept, `gk` covers Catch and Punch.

### Balls in the box

After a pass or 1-2 into the box `m.recv = { height, marker, serve }` waits for one more `step` in the same turn (`serve` = bonus of the pass skill). `wallHeight` decides how a 1-2 comes back, a skill's `height` overrides everything. `lay` is a pass with the first touch (`evalLay`, numbers in `LAY`, aimed like a pass): in the box it opens a second, low reception with `m.recv.laid`, in which `lay` is not offered, so a turn has at most two. `recvSkills` lists the `high` / `low` skills that fit. The defence answers with a counter for the marker and `gk: 'rush' | 'stay'` for the keeper; `evalRush` resolves a keeper who comes out **before** anything else (`res.rush`, outcome `gk_clear`), with the numbers in `RUSH`. `far` is what makes it a choice: around 8 units coming out stops being better than waiting against a volley, much closer against a header. `rushOdds` is how the AI decides, and the previews use the same function.

### The order of a face-off

`evaluate` plays an open-play exchange in three steps, the same for both teams, the previews and the AI:

1. **Tackle** (`ctx.tackle`: TACKLE by a man in reach, `ctx.faced`, against anything but a dribble): `evalTackle` puts `holdPower` (the stat of the committed command, `holdStat`; numbers in `TACKLE`) against the ordinary `defensePower`. Won: outcome `tackled`, nothing else is rolled. Lost: `ctx.beaten`, and he has no second attempt further down. A dribble keeps `evalDribble`; a keeper at the feet of a shooter keeps `keeperDuel`.
2. **What the man on the ball has chosen** (`playBall`).
3. **Those who wait for the ball**: `passCutters` (with `lunge` for the INTERCEPT of a face-off), `runLane`, `keeperDuel`. A beaten man takes pace off the ball: `left` in `res.near` / `res.duels`, which goes into the next duel and, for passes, into the race for the ball.

`res.tackle` = `{ who, beaten, ratio, tier, to }`, `res.short` = `{ who, cmd }` when INTERCEPT or BLOCK could not reach the ball: no stun, no skill cost, `pl.wait`. Nobody is stunned for an action that was not resolved. The animation plays a tackle first (`an.pre`, `lungeAt`), before the clock of the rest starts.

`res.pos0` also carries `stun`: whoever lies on the ground before an exchange is drawn lying through all of it (`drawActors`), unless the choreography gives him a pose.

### Auto Mode

`m.auto` (kept in `run.auto` for the next match) only changes who chooses. `stepField` then runs the home team like the other one and sends `think` for its carrier too. `engine/auto.js` makes one choice at a time for the ordinary `step`: `autoAttack` / `autoInitiate` (= `aiChoose`, the brain of the opponents), `autoDefend` (`estimateDefense`: tell and odds of the cards, never `m.pending`), `autoSave`, `autoCoach`. `updateAuto` in `screens_match.js` opens the ordinary menus (not drawn: `watching`) and answers them after `AUTO_WAIT`, so switching is safe in every mode: an exchange is resolved in `submit`, and nothing the switch does touches a result that is being shown. `watching` also hides panels, markers and Guts bars and moves the pitch down by `WATCH_Y`. `node tools/auto_check.js 400` on 2026-12-28: equal teams 50%, stage 1 matches 85%, elites 61%, bosses 81%, stage 2 27% with a starting squad.

### How opponents choose a counter

When they do not see through you (`aiSmart`), `guessOdds(m)` decides: in a face-off and next to a receiver `sense` plays your likely commands (`SENSE.plan` / `box`, shifted by your habits) against each counter with the real `evaluate`, and the better counters get more of the share, the more the higher `T.iq`. The previews use the same numbers, so the odds stay honest. `expects` (the *expected* hint, the ready keeper) still reads only the habits.

### Where everybody ends up

The engine decides it at the end of the exchange and the choreography takes the players there: `shotLanding` (`to` in `res.duels`), `keeperAt` (`res.keeper.to`), `clashSpots`, `wallSpots`, `stretch`, `slidePast`, `res.short.to`, `res.rush.to`. An animation must never lead somebody back to `res.pos0`; `auto.test.js` compares the last picture with the first one after it. After a goal, foul or corner everybody waits where he is until the scene (`stays` in `drawActors`).

### Playing without a menu

`beginBattle(m, rng, engIdx)` with a defender is a face-off; without one, and in `aiInitiate`, the man plays the ball of his own accord: `m.open`. Then `step` replaces the defence by `{ cmd: 'auto' }`: no engaged defender (`ctx.dp` null, except the nearest man at a 1-2), and everybody near the line gets there from further away (`AUTO`). In any exchange a man on the line who is not in the face-off uses his own `intercept` / `block` skill (`laneSkill`), recorded as `skillId` in `res.near` / `res.duels` and paid in `payLane`.

`{ cmd: 'hold' }` is "do nothing" (`canHold`). Against a dribble `letGo` returns `{ held: true }` without ending the turn, and `pl.wait` (`LET_GO`) keeps that man from pressing again at once.

### A shot in front of our keeper

With `m.askSave` (set by the match screen, not by tests, tools or the tutorial) a shot at the home goal is resolved in two steps. The first one ends with `res.atGoal` and `m.save` = what is left of the shot; the turn goes on. The next `step(m, { cmd: 'catch' | 'punch', skillId? })` runs `resolveSave`. The odds are in `estimateSave`. The animation of the first result stops at `an.askAt`; the second result builds a new one that continues from the same time, so nothing in `shotTimeline` before the clash with the keeper may depend on how it ends (`res.asked`, tested in `open_play.test.js`).

### Grounds of the bosses

`arenaOf(run, stage)` deals one per stage from the seed. `createMatch({ arena })` sets `m.arena`, and `T.env` holds what each team feels now (`refreshArena` after every turn, for the tide). `attackPower` multiplies by `groundF`, `evalPass` spreads by `wildPass` / `wildLob`, `stepField` runs with `speed`, `skid` and `stepArena` (tremors and lava, events `rumble` / `tremor`). As the previews use the same `evaluate`, the odds stay right. `inSight` is for the UI only. Masked players (`p.masked`) hide their numbers in the UI; the engine does not care.

### Mini games

State lives in the run, so a reload never gives another try: `run.drill` (`engine/drill.js`), `run.lab.duel` (`engine/lab.js`), `run.eventState` (`engine/events.js`). The screens only draw it.

### Tactics and movement

`run.formation` and `p.tendency` go into `makeTeam`. In a match, `pos` is the natural position, `role` the slot, `base` the natural stats and `stats` the stats after the fit penalty.

| Function in `field.js` | Decides |
|---|---|
| `formationSpot` | slot + shift with the ball (role) + tendency |
| `inLane` | the band across the pitch a slot may use (`LANE_Y`): wide men stay wide, central men central |
| `roleSpot` | live refinement: space for FW, support and lanes for MF, marking for DF. `isLead`: the front man of a formation without strikers moves like one |
| `pressCost` | who leaves their spot to chase: distance × role × lane × tendency |

The numbers are in `ROLES` and `TENDENCIES` in `src/data/tactics.js`. `aiAttack` in `match/mind.js` weights opponent commands by role and tendency.

### Team size

The formation decides it: `sizeOf(id)` is 5 to 8, so never assume five players; use `T.field.length` in a match and `starterCount(run)` / `startersOf(run)` outside. `run.formations` is `{ id: edition }`, `run.seats` the bench seats bought. `oppSize` in `data/tactics.js` is the size of opponents by stage and round.

`MEN` in `match/numbers.js` keeps sizes comparable: each extra man (sendings-off included) gives his team +4% power, and with more than 8 outfield players in total each defender covers a little less (`crowd`), or goals would dry up.

### Habits and team talks

`READ` / `readLevel(T, skill)` in `match/habits.js`: how well the other side knows a skill shot. Counted per skill for the whole team in `T.reads`, up after each use, down one at half time; it takes away part of the bonus of the skill (`skillForce`), never more, so a skill is not worse than an ordinary shot. `VIEW` / `viewOf`: what distance and angle leave of a shot (`ctx.view`, both sides); `LANE.plain` / `LANE.drain`: what a beaten blocker takes off an ordinary / a skill shot. `res.counter` = an Ultimate the keeper held: no goal kick, play goes on.

`T.habit = { near, far }` holds the counters to the player's last commands. `guessOdds(m)` turns it into the split of the opponent's guesses, used by `aiDefense` and the previews alike, and `expects(m)` names the counter they lean towards. A talk sits in `T.talk` (`undefined` = not chosen yet, `null` = none) and joins the mods through `withTalk` (`engine/talks.js`). It only lasts for the match, so `runMods` does not know it: use `withTalk` whenever you rebuild the mods of a match team.

### Modifiers

Relics, perks, curses and synergy tiers have `mods: { key: { mul | add | flag } }`. `runMods(run)` merges them with `buildMods`, and the engine reads `mods.mul('shoot')`, `mods.add('gutsRegen')` or `mods.flag('longRange')`. The keys are listed at the top of `src/data/relics.js`.

### Screens

A screen is `{ enter(g, data), event(g, ev), update(g, dt), draw(g, r, dt) }`, registered in `src/ui/screens.js`. Useful parts of `g`: `run`, `m` (match), `save`, `input`, `go(name, data)`, `route()`, `toast(text)`.

Events: `key` (with `action`: `up down left right ok cancel`), `char` (`v q e c m p`: the action of a bound key, never the real key), `move`, `down`, `up`, `click`. A finger sends `down`, `up` and either `click` with `touch: true` or, once it moves, `drag` (`x0 y0` = where it started, `first`), never `move`. A second finger sends `two` and uses up the first. `input.heldSince(t)` = seconds the current press lasts, `usePress()` swallows its click; the match skips with them (`updateSkip`).

Ways to play (`device.js`): `modeOf()` is `touch`, `keys` or `pad`, whatever was used last. The match has no buttons beside it, only gestures (`barButtons` in `main.js`, `twoFingers`). Any other new screen needs three things for touch: `touch(g)` returns the buttons beside the picture as `[action, label]` (at least Back), a click that decides something goes through `confirms(owner, id, ev)` (`widgets.js`; `List` and `Cards` do it themselves), and nothing may depend on hovering. Controllers are read by `gamepad.js` and arrive as the same `key` / `char` events as the keyboard.

Never write a key name in a text: use `{ok} {back} {menu} {prev} {next} {stats} {coach} {pause} {mute}` (and `{tap}` for `{ok}` where one tap is enough), which the renderer replaces with the player's key. `g.overlay` (the pause menu) gets all events and stops `update`.

Drawing uses 480×270 logical units, while the canvas matches the real screen pixels. Some rules follow:

- `r.text` keeps about 0.6 × `size` of width per character and squeezes longer strings. Do not line up columns with spaces; use `align: 'right'`.
- Players are vector drawings, not pixel art: `sprite` (whole body), `face` and `portrait` (avatar). They are painted once per size and kept (`stamp`), so an animation is a list of frames in `POSES` (`figure.js`: clip, moment, seconds), never a shape that changes every frame. All players share one skeleton (`rig.js`); a player is only a build and a list of part names (`look.js`), so a new clip works for everybody and a new hair style is one entry in `STYLES` (`parts.js`).
- Icons are vector drawings too: one function per id in `ART` (`icon_art.js`), in a 48×48 box. Keep the shape simple, it is also shown at 10 units. `tests/icons.test.js` fails when new content has no icon.
- Draw small flat blocks with `r.rect`, which snaps to whole pixels. A direct `ctx.fillRect` can leave seams.

### Look: "Match cover"

The front page of a football manga: warm paper, white slabs that lean forward, one loud red, charcoal letters. All colours, sizes and durations are tokens in `ui/theme.js`; the shapes are in `ui/chrome.js`, the movement in `ui/motion.js`. A screen puts these together and does not draw boxes of its own.

- Fills: `UI.main` red = chosen, active or the main action (white letters on it); `UI.sun` yellow = coins, Fame, rewards, important news (charcoal letters); `UI.sel` charcoal = the chosen one of a row of `Cards`; `UI.blush` and `UI.sky` = quiet decoration. No gradients, no dark full screens.
- Letters: `C` on light surfaces, `D` on charcoal, red or the pitch. Red letters mean bad or too dear, so a highlight is made bigger or bolder, not red. Content colours (rarity, tags) go through `inkOf(color)` on a light surface; text on an unknown colour: `onColor(color)`.
- Rims: charcoal = can be pressed, grey = only tells you something, red = chosen.
- One shape: a slab that leans forward (`cutPath`). Surfaces are `panel`; things you choose are `plate`, `Cards`, `List` or `Board` (keys of any size in rows, for the arrows and a thumb); things you press are `button` with one `primary` per screen, `danger` for what cannot be undone. Shadows are hard and flat, moved to the lower right.
- You = the colour of your kit, them = a muted blue: `sideTone(home)` is dark enough for white text with every kit. `OPP` is only for their shirts.
- `page` paints the paper with its sheet of colour, speed lines and dots; `header` adds the title on a slab (`banner`). Dots on a screen drawn every frame come from `dots`, which keeps them as a picture; `halftone` is for what is painted once.
- A pressable thing rises when chosen, sinks while held and springs back (`feel(name, …)`; the name must be unique on the screen). Durations are in `MOTION`. With `prefers-reduced-motion` springs jump and rays stand still.
- A finger gets more room than a pointer: test buttons with `inside(ev, box)` from `widgets.js`.
- `display` (slanted, with an optional `edge` and hard shadow `drop`) is for titles, results and events. Sentence case everywhere else; engine messages are upper case, `sent()` and `title()` convert them.
- Rarity is the rim of a card (`RARITY_EDGE`) plus stars; the rank of a skill is the rim of its sign plus the chip.
- `INK`, `PAPER` and `WHITE` belong to the drawings: manga scenes, icons, players. The interface uses `COAL` and `UI.page`.
- News of a match goes to the lower third, never on the pitch, and never before `an.reveal`. A spectator (Auto Mode) gets none.

### Saves

The run in progress has its own key, `rogue-strikers-run-v1`. `g.autosave()` runs after every input and after every exchange, on the screens in `IN_RUN`; `snapshotRun(run, m)` and `restoreRun(data)` do the conversion. Keep `run` and `m` plain data: a function, Set or shared reference needs handling in `snapshot.js`. When an old saved run can no longer be played, raise `SNAPSHOT_VERSION`; it is then ignored, unless `snapshot.js` converts it (`upgradeV2` does that for runs saved when shops were still on the map). A choice that pays out before the screen closes must be stored in the run (see `eventDone`), or a reload would offer it again.

The profile is in `rogue-strikers-v1`. `loadSave` merges old saves over defaults, so a new field only needs a default in `empty()`.

## Adding content

Most content is one entry in `src/data`. Afterwards run the tests and `node tools/gen_content_doc.js`.

| To add | Do this |
|---|---|
| Relic, perk, curse | Add an entry with `mods`. A new key must also be read in the engine. Add an icon with the same id in `src/ui/icon_art.js`. |
| Pack | Add to `PACKS` (`data/packs.js`) and, if the shop sells it, to `SHOP_PACKS`: `slots`, `keep`, `odds`, `sure`, `tone`. The market has room for 4. `packs.test.js` checks that buying it to resell the players loses money. |
| Nationality / rarity perk | In `perks.js`: `matches(p, five)` + `boost` (flat stats per player), or `count(five)` + `unit` + `teamMods(n)`. `scout: region` reserves a shop slot. Logic in `engine/squad_perks.js`. Ids must be unique across skills, relics, perks, curses, coaches and tags: they share the icon table. |
| Player | Add to `players.js` (nine stats in three groups, keepers five in two; optional `box: { high, low }`) with 1 tag (common) or 2 (others), and a roughness in `discipline.js`. Common and rare: give a `style` only, `engine/roster.js` rolls name and nation per run. Epic and legendary: add a fixed name and nation. Each of them also needs his own `signature: true` skill, first in his list, and more of them with `owner` in `skills.js` (2 in all for an epic, 4 for a legendary). A look in `look.js` is optional: `MADE` for a hand-made one, `FRAME` to choose only the build; without either it is mixed from the name. |
| Nation | Add to `nations.js` with a flag and name pools. A new flag `mark` needs code in `ui/flags.js`. |
| Skill type | Add to `SKILL_KINDS` (`data/skill_kinds.js`) and a sign in `GLYPH` (`ui/kind_icons.js`). |
| Skill | Add to `skills.js` with a `type` (a `high` / `low` skill also needs `cmds`), `cost`, `mult` and `anim`, plus an icon. Attacking skills each need their own `anim`: a shot needs `bend` / `SPEED` in `shot_timeline.js` and a `TRAIL` in `shot_anim.js`; a dribble or pass needs a branch in `match_anim.js`. Trails and shapes are in `skill_fx.js`. |
| National player | A star: a line in `STARS` (`data/squads.js`), a line per signature in `data/national_skills.js` (`owner` = his id, which counts per nation and position), a drawing in `ui/emblems.js`, how it plays in `ui/looks.js`, his face in `FAMOUS` (`ui/folk.js`). Everybody else in a squad is made from the archetypes and `play` of his nation. Changing the order of `STARS`, or the name pools, renames people in saved runs. |
| Nation | Flag, name pools and `PLAY` in `data/nations.js`, a region, `STARS`, `FOLK`. `tests/nations.test.js` says what is missing. |
| Pack | `PACKS` with a `weight` (the better, the smaller) and `SHOP_PACKS`; its print in `paintPack` (`ui/shop_art.js`). |
| Skill rules | `SKILL_SLOTS` (4) and `PLUS` in `skills.js`. A player's skill is `skillOf(p, id)`, never `SKILLS[id]`, wherever its power or name counts: `p.plus` lists what the Skill Coach raised. `skillLocked` = the signature he came with (`bornWith`). Signatures: `signaturesOf(playerId)`, `rollSignature` when he is offered (`sig` on shop, market and pack items, `signature` on the instance), `lab.sig` at the Skill Coach. How a newer skill looks is a line in `src/ui/looks.js`, with shapes in `skill_fx.js`; its icon goes into `icon_art.js`. `RANKS`, `LEARN` / `canLearn` (best rank by rarity), `SHOT_CLASS` / `classOf` (risk, follows from the rank), `OPP_RANK` in `mystery.js` (best rank of opponents by stage). Automatic skills go through `autoSkill` (strongest affordable). `hold: true` = a save without a rebound. |
| Team talk (half-time plan) | Add to `src/data/talks.js`: `mods`, one `good` and one `bad` line, a short `tag`. `when: 'behind'` limits it to losing teams. |
| Formation | Add to `FORMATIONS`: 5 to 8 slots from back to front, id `DF-MF-FW`. For opponents, also add it to `STYLES` (by size) and `POWER`; measure `POWER` with `tools/formation_check.js`. |
| Tendency | Add to `TENDENCIES` and a 7×7 `GLYPH` in `screens_squad.js`. The board has room for 5. |
| Event | Add to `events.js`. An option returns a message (over) or `{ state }`; then `next(state, run)` gives the text and options of the following step (`safe` = what the autopilot picks). Everything in `state` must be plain data. |
| Ground of a boss | Add to `ARENAS` (`data/arenas.js`), special rules in `engine/arena.js`, colours and weather in `ui/arena_fx.js`. |
| Boss skill | `boss: true` in `skills.js` (never in `SKILL_LIST` or the collection), an icon, and `skill` in `stages.js` or `MYSTERY` in `run.js`. |
| Stage | Add to `stages.js`. A new boss gimmick needs a rule in `src/engine/match/` (mostly `evaluate.js`) and tactics in `BOSS_TACTICS`. |
| Map node | Weights and label in `map.js`, phase in `pickNode`, a screen, `PHASE_SCREEN`, `KIND_COLOR`, `KIND_DESC`, a `node_<kind>` icon, and handling in `ai.js`. |

To lock content behind The Club, list its id in the `grants` of an entry in `UNLOCKS` (`src/data/meta.js`).

### Difficulty levels

`src/data/levels.js`: add an entry to `LEVELS` with one new rule and a kit whose main colour differs from the others, from the blue opponents and from the grass. `levelRules` merges the rules, so a new rule key only needs a reader in the engine. The cards of the level screen share the width, but the rule list below them is full at 8 lines; more levels need a new layout there. A kit close to the goalkeeper's yellow needs its own `keeper` colour (`keeperKit()` in `kits.js`).

Run `node tools/sim.js 8000 <level>` for the new level and the one below. The auto-pilot should clear it less often: more elites alone made the game *easier*, because they pay relics.

## Tests

```bash
node tools/test.js packs shop   # these files, without the slow tests
node tools/test.js              # all files, without the slow tests
node tools/test.js --all        # everything
```

A test over about 2 seconds is marked `slow` (`tests/slow.js`). The runner works on a copy in the temp folder and prints only failures. `node --test tests/*.test.js` still runs everything in place. Tests build runs with `newRun(seed)` and set `run.node` manually for match helpers.

| File | Covers |
|---|---|
| `match.test.js` | exchange rules |
| `structure.test.js` | who may import whom, no circles in the match engine, no method of the match screen twice, size of the files in `match/` |
| `field.test.js` | movement, contact, passes and who can cut them, AI that never stands waiting, preview accuracy |
| `open_play.test.js` | skills of men in the path of the ball, the keeper's answer to a shot, do nothing, the countdown, teams without strikers, lanes |
| `combat.test.js` | tackle first, intercept and block after the ball, which stat resists, pace the ball loses, no stun without an action |
| `auto.test.js` | the real match screen in Node (`match_screen.js`): Auto Mode, switching at any moment, stunned men while a pass is aimed |
| `celebration.test.js` | timing of the goal celebration |
| `restart.test.js` | which stops wait for the player, and what starts play again |
| `cutscene.test.js` | which cutscenes follow an exchange, and their timing |
| `duel_anim.test.js` | timing of pass and dribble animations, one look per attacking skill, early difficulty |
| `stats.test.js` | nine / five stats, coefficients, high / low skills and players, crosses, the free 1-2, the keeper's choice |
| `reception.test.js` | high and low balls in the box, marking, the shared turn |
| `discipline.test.js` | fouls, cards, sending-off, stun, set pieces |
| `tactics.test.js` | formations, fit, lineup rules, roles and tendencies |
| `depth.test.js` | habits, team talks, matches stopped early |
| `formations.test.js` | 5 to 8 players, formation editions, bench seats, growing opponents |
| `run.test.js` | run flow, buying and selling, lineup |
| `packs.test.js` | what is inside a pack, the pack of a boss, who may sign, no profit from reselling |
| `nations.test.js` | national squads, their signatures, the five kinds of packs in three places, country packs, runs saved before them |
| `quality.test.js` | levels of graphics, painting a little per frame, collection by position and country |
| `reroll.test.js` | new stock fills only the places that were not bought |
| `shop.test.js` | the shop that is always open, new stock per room and its price, Skill Coach, skill slots, raised skills in a match, runs saved before it |
| `squad_perks.test.js` | nationality and rarity perks, unique ids |
| `roster.test.js` | rarity odds, nations and names, signature skills: rolled, locked, learned from the coach |
| `rank.test.js` | ranks, who can learn what, risk of big shots, learned shots |
| `looks.test.js` | every skill plays from the first frame to the last, every effect has a drawing |
| `arena.test.js` | grounds, boss skills, drill, duel with the coach, events in steps, rhythm of the map |
| `features.test.js` | editions, map, Club, events, old saves |
| `levels.test.js` | difficulty rules, elite rules, unlocking, rewards |
| `save.test.js` | saved runs and matches play on identically, collection, key bindings |
| `interface.test.js` | collection order, unknown cards give nothing away, map places and paths, scrolling, notices, winnings on the last screen |
| `stage.test.js` | camera, clicks through it, fans do not spoil, ball glide |
| `opponents.test.js` | mystery teams, AI choices, gait, Fame of the lessons |
| `controls.test.js` | controller buttons and stick, two taps, dragging lists, help per way to play |
| `hype.test.js` | who gets holds, the clock, nothing tells the result early |
| `figure.test.js` | poses fit the stamp, feet on the ground, frames, a unique look for each of the first 64 players |
| `icons.test.js` | every content id has a drawing |
| `tips.test.js` | every icon has a tip, help or harm |
| `view.test.js` | screens longer than 16:9: what is seen, free of camera holes and buttons |
| `shot.test.js` | lane, blockers, force, timing of a shot |
| `music.test.js` | songs and the music player |
| `roguelike.test.js` | synergies, rule relics, wagers, market, curses, daily, scores |

`tests/match_screen.js` runs the match screen in Node with a canvas that draws nothing (`openMatch(seed)`: `key`, `frame`, `pose`). The other screens have no tests (the timing files aside); check them in the browser. `window.__game` is the `g` object, so `__game.go('squad')` or `__game.run.coins = 500` works in the console. Clear a test profile with `localStorage.removeItem('rogue-strikers-v1')`.

## Performance

The game has to run on cheap phones. What costs time is painting something for the first time (a face is about 300 paths) and pixels. So:

- `ui/quality.js`: levels of graphics (`save.graphics`): width of the canvas, pixels kept as stamps, ms per frame for new ones, `lite()` = nothing shimmers and menus are drawn at half speed. `auto` guesses, then watches the frames (`Watch`) and goes down as long as that helps.
- `stampIfTime` (`ui/manga.js`): new pictures only while there is `budget` in this frame. Whole cards (`cards.js`) and packs (`shop_art.js`) are one stamp each. Inside a stamp measure with `baseW(ctx)`, never `ctx.canvas.width`, and draw with `r.on(ctx)`. `canvas.base` means "inside a stamp": never set it on the canvas of the screen, or icons and faces are painted anew in every frame (`view.test.js` watches that).
- Measure in a real browser: counting canvas calls in Node misses what the graphics card does. `imageSmoothingQuality = 'high'` on a big picture shown smaller cost 20 ms a frame; `stamp` switches it on only where needed and off again. Clips, and strokes over large areas, are dear; big still drawings are a `layer` (pitch, map sheet).
- `still: true` on a screen: nothing on it moves by itself, so `main.js` draws it only after an input, or while something is on its way (`restless()`; what shimmers uses `now()` of `common.js`, which says so). A screen with a clock of its own must not have it.
- Runs are written to disk 400 ms after the last input, or when the page goes away (`flush` in `main.js`).

## Tools

| Command | Shows |
|---|---|
| `node tools/sim.js 500 3` | full runs by the auto-pilot (runs, difficulty level): clears, where runs end, win rate per match type |
| `node tools/live_sim.js 200 1-2-1 counter 0` | matches through the real-time field (matches, formation, tendency, stage from 0): results, average depth and regains per slot |
| `node tools/content_check.js 600 [wagers\|relics\|curses\|perks]` | wager hit rates, win-rate effect of each relic, curse and perk |
| `node tools/formation_check.js 2-3-1 [matches] [home formation] [power]` | equal teams against an opponent formation, headless and in real time |
| `node tools/auto_check.js 400` | Auto Mode against the opponents: equal teams, then a starting squad in stages 1 and 2 |
| `node tools/gen_content_doc.js` | rewrites `docs/CONTENT.md` |

## Balance

The auto-pilot is a simple player that repeats itself and does not lead runners, so use its numbers to compare versions, not to predict people. Reference, 1500 runs per level on 2026-12-26: 2.2 / 0.7 / 0.1 / 0.4 / 0.1 / 0 / 0 / 0% full clears at levels 1-8, 3.8 / 3.5 / 3.1 / 2.9 / 2.8 / 2.5 / 2.2 / 2.1 matches per run, 61% of runs end in stage 1 at level 1. Clears are too rare to compare from level 2 up, so use the matches per run. Before the nine stats, a player who picked the best odds each time (always `estimateAttack`, not in the repo) cleared level 1 in about 18% of 180 runs; that has not been measured again.

| To change | Where |
|---|---|
| Overall difficulty | `OPP_BASE`, `OPP_STEP` (per stage), `OPP_KEEPER` (keepers from stage 2) in `run.js` |
| How fast opponents learn habits | `HABIT` in `match/numbers.js` |
| When a match is stopped | `MERCY` in `match/numbers.js` |
| Difficulty of the first two stages | `EARLY` in `run.js` (very sensitive: +0.25 costs the auto-pilot about 10 points of win rate in stage 1) |
| Pace of the running game, without touching the balance | `PACE` in `src/ui/match/words.js` |
| Length of the slow motion | `buildSegs` in `shot_timeline.js`, `passTimeline` / `CHARGE` in `duel_timeline.js` |
| Fouls and cards | `src/data/discipline.js` |
| What a point of Speed / Power / Technique is worth | `COEF` in `src/data/stats.js` |
| How much points above 14 are worth | `SOFT` in `src/data/stats.js` |
| Miracle saves | `MIRACLE` in `match/numbers.js` |
| What training adds to a high stat | `trainCap` in `drill.js` |
| How often epics and legendaries appear | `rarityWeights`, `LEGENDARY_WEIGHT` in `src/data/players.js`; the Club upgrades on top: `epicOdds`, `legendOdds` in `src/data/meta.js` |
| Keeper coming out | `RUSH` in `match/numbers.js`, `rushOdds` in `match/options.js` |
| Catch against Punch | `REBOUND`, `PALM`, `CORNER` in `match/numbers.js` |
| Tackling a man who passes or shoots | `TACKLE` in `match/numbers.js` |
| Block in a face-off, power a shot loses | `LANE.face`, `called`, `plain`, `drain` in `match/numbers.js` |
| How well Auto Mode plays | `AUTO_MODE` in `auto.js` (keep it level with `IQ.base`: `tools/auto_check.js`) |
| How well opponents choose a counter | `SENSE` in `match/mind.js`, `IQ` in `run.js` |
| How far beaten men fly | `THROW`, `FELLED`, `HOP` in `match/landing.js` |
| Reactions to a ball played without a face-off | `AUTO` in `match/numbers.js` |
| Longest time for a turn | `TURN_TIME` in `field.js` (field seconds: real ones × `PACE`) |
| How long the AI passes in front of goal before it shoots | `URGE` in `match/mind.js` |
| Shot of the front man in a team without strikers | `SPEARHEAD` in `run.js` |
| How strictly players keep their lane | `LANE_Y`, `laneCost` in `field.js` |
| Corners | `CORNER` in `match/numbers.js` |
| Passes: who can cut them out, height of a lob | `FLIGHT` in `match/numbers.js` (used by `passCutters` for the match, the previews, the AI and the autopilot) |
| How eagerly the AI passes and shoots | weights in `aiAttack` (`match/mind.js`); how soon: `aiT` / `SHOOT_P` in `field.js` |
| How fast opponents grow | `OPP_SIZE` in `tactics.js` (data), the step per stage in `opponentLevel`, and `GROWTH` (their answer to the packs) |
| What a win pays | `PAY` in `run.js`, the pack `boss` in `data/packs.js` |
| Value of an extra man | `MEN` in `match/numbers.js` |
| Prices of formations and bench seats | `FORMATION_PRICE` in `tactics.js` (data), `formations.js` |
| Strength of an opponent formation | `POWER` in `tactics.js` (data) |
| Opponent movement and pressing | `ROLES`, `TENDENCIES`, `pressCost` |
| How often face-offs happen | `PRESS` in `field.js` (reach and time per role) |
| How clever opponents are | `IQ` in `run.js`, how they weigh ideas: `MIND` in `match/mind.js` |
| Types, skills and box bonus of mystery players | `src/data/mystery.js` |
| Keeper in a face-off | `KEEPER_DUEL` in `match/numbers.js` |
| Fame of the tutorial | `src/data/lessons.js` |
| Guts costs | `BASE_COST` in `match/numbers.js`, `cost` in `skills.js`; the level 6 multiplier is `actionCost` in `levels.js` |

Wager odds are set near break-even for the auto-pilot.

Newer reference (2026-12-30, national squads and three packs): `tools/sim.js` clears about 6% at level 1 and 3% at level 4 (8% before, same seeds; with a pack from every match 16%). The auto-pilot only picks open teammates. The second player of the boss pack carries a run: with `keep: 1` it clears 0.3%. `GROWTH` (opponents by stage) and `PAY` in `run.js` are the levers.

## Known gaps

- Boots per nation / rarity are planned, not built.
- The music and sound effects have only been checked for errors, never judged by ear.
- Movement and AI are tuned by simulation, with little human playtesting.
- A World Cup mode with the national squads is planned (the user designs it).
- Ideas: aiming shots at a corner, defenders who run to cut lanes while a pass is aimed, shorter matches, tuning of the AI carrier and contact odds by playtest, more stages and players.
- `music_demo/build_page.js` builds a listening page.
