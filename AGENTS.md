# AGENTS.md — Rogue Strikers (context for AI assistants)

Turn-based football **roguelike**, inspired by the feel of Captain Tsubasa 2 (NES). Pure HTML/JS + Canvas, **no build step, no dependencies** (Node 18.15+ for tests, Python only to serve).

This file is loaded in every session: **keep it short** (under about 12,000 characters). Details go into `docs/ai/`, one place per fact.

## Read only what the task needs

| Before you change | Read |
|---|---|
| a file you do not know | its row in `docs/ai/files.md` (grep the file name, do not read it all) |
| the match: `src/engine/match/`, `src/ui/match/`, `field.js`, `auto.js`, `preview.js`, set pieces, fouls, tactics | the tables at the top of `docs/ai/match.md` (which file, which tests), then grep it for the topic |
| run, map, shop, packs, players, skills, relics, `src/data` | `docs/ai/run.md` |
| the card mode: `src/data/card*.js`, `cardmode/` | `docs/ai/cardmode.md` |
| how the card mode looks: a screen, key, card or picture of it | `docs/ART_STYLE.md` (ink and brush, not the look of `ui.md`) |
| anything else in `src/ui` | `docs/ai/ui.md` |
| new content, balance numbers, saves, performance | that section of `docs/DEVELOPMENT.md` (grep `^##` first) |

**Never read or search** `docs/concept/` (old demos, pages over 1 MB) and `music_demo/` (mp3 files, listening pages) unless the task is about them. `.ignore` keeps them out of ripgrep; exclude them yourself from `grep -r` and `find`. `docs/CONTENT.md` is generated and long: grep it, or look in `src/data`.

**Save context**
- Find first, then read: `grep -rnE "(function|const) name\b" src/engine` or `grep -rnE "^  (get )?name\(" src/ui` gives file and line; read that function, not the file. Files under 300 lines may be read whole.
- Do not read files "to be sure": the first lines of a file say what it does, the import lines what it needs.
- Never print whole test output, `git diff` of everything, or generated files; use `git diff --stat`, then one file.
- Do not read a file again after editing it, and do not run a test again when nothing changed since.
- One check per change: the test files named for that part, once green, then the final run below.

## Commands

```
node tools/test.js packs shop   # while working: only these test files, without the slow tests
node tools/test.js              # when the change is done: all files, without the slow tests (about 30 s)
node tools/test.js --all        # everything (about 340 tests, 1-2.5 min): give the command a limit of 5 min
node tools/sim.js 500 [level]   # auto-pilot balance sim over full runs (100 runs: about 12 s)
node tools/gen_content_doc.js   # rewrite docs/CONTENT.md after changing src/data
./serve.sh                      # http://localhost:8000
```

- Which run at the end: `--all`, once, only if you changed rules in `src/engine` or `src/data`, or `match_anim.js` / `shot_anim.js`. The match screen (`src/ui/screens_match.js`, `src/ui/match/`): the quick run. Texts, colours, drawings and other screens: `structure`, `icons` or the file of that screen, then a look in the browser. Docs only: nothing.
- Run sims only for changes that move the balance: 100 runs while tuning, 500 or more once at the end. Other tools (`live_sim`, `content_check`, `formation_check`, `auto_check`): "Tools" in `docs/DEVELOPMENT.md`.
- A new test that takes more than 2 seconds gets `slow` from `tests/slow.js`: `test('name', slow, () => …)`.
- What each test file covers: "Tests" in `docs/DEVELOPMENT.md`.
- Browser checks: `window.__game` (`g.run`, `g.screen`, `g.go(name)`); remove test saves with `localStorage.removeItem('rogue-strikers-v1')`.

## Rules

- Do not commit or `git init` unless asked. Stop only servers you started.
- The user writes Vietnamese; the game UI is English. The spelling `rougelike` / `rouge` in folder names is the user's: keep it.
- All names and art are **original**: never use Tsubasa characters, names or sprites, never copy an existing character.
- Docs: update them **once, at the end**, and only where a rule changed: `docs/GAMEPLAY.md` (rules the player sees), the matching file in `docs/ai/` (how it works, what the user decided), `docs/DEVELOPMENT.md` (architecture, how to add content, balance). `README.md` only for a new feature. This file only for a new hard rule or folder.
- Notes marked "user's choice / wish / design" in `docs/ai/` are decisions: do not undo them without asking.

## Hard rules of the code

**Files**
- One topic per file, about 300 lines, never more than 450 in `src/engine/match/` and `src/ui/match/` (`tests/structure.test.js`). A file that grows past it is split by topic in the same change, and gets its row in `docs/ai/`.
- `src/engine/match.js` holds no code, only exports. No circles between the files of `match/`; what two of them need goes into the one further up in the table.

**Engine**
- `src/engine` and `src/data` are pure: no DOM, audio or `localStorage`, and nothing there depends on the UI. The UI plays the sounds.
- Randomness goes through the seeded RNG (`src/rng.js`), never `Math.random` or the current date there. Same seed, same run.
- Previews and AI use the same pure `evaluate(ctx, rng)` as the match. A new rule goes inside it, so that the percentages shown stay the real odds.
- Never assume five players: `T.field.length`, `starterCount(run)`. Pick players through `isOff` / `isAble` / `outfield`.
- Stats in a duel: `eff(p, key)`, never `p.stats[key]`. Skills of a player: `skillOf` / `skillsOf`, never `SKILLS[id]`. Guts: `actionCost`, never `BASE_COST`. Names: `run.roster[id]` or the instance, never the template.
- The engine decides where everybody ends up (`to` in the results); animations never lead anyone back to `pos0`.
- Never stun or charge a skill for an action that was not resolved.
- `run` and `m` stay plain data, because they are saved after every step. An incompatible change raises `SNAPSHOT_VERSION` or converts old runs in `snapshot.js`.

**UI**
- Everything is drawn in 480×270 units; the canvas has the real screen pixels. Long phones see more at both sides: backgrounds and bands go from `view.x0` to `view.x1`, never 0 to 480 (`docs/ai/ui.md`).
- Card mode has a look of its own (`ink.js`, `docs/ART_STYLE.md`); never mix the two. The rest, look "Match cover" (light): colours, sizes and durations are tokens in `theme.js`, shapes come from `chrome.js`. Red fill = chosen or main action, red letters = bad, green = good, yellow = coins and rewards, kit colour = you, blue = them. Letters: `C` on light, `D` on charcoal or colour.
- Nothing before `an.reveal` may tell how an exchange ends (score, log, music, fans).
- No text on the pitch, and nothing of the scene over or on the players.
- Closing down is hidden: never show the reach or the clock of a defender.
- Never write a key name in a text: `{ok}`, `{menu}`… Every screen works with mouse, keyboard, controller and touch; nothing may depend on hovering.
- Home players use `homeKit()` / `keeperKit()`, never a fixed colour.
- Cheap phones matter: detailed drawings are stamps, `still: true` where nothing moves by itself.
- New content needs an icon in `icon_art.js` with the same id; ids are unique across all kinds of content.

## Map

| Path | Role |
|---|---|
| `src/main.js` | Game loop, the `g` object (`go`, `route`, `toast`, `autosave`) |
| `src/data/` | Content tables: players, squads, nations, skills, relics, perks, curses, coaches, stages, packs, arenas, levels, tactics, mystery opponents, talks, lessons, Club (`meta`) |
| `src/engine/match.js`, `match/`, `field.js` | Rules of an exchange (`match.js` = its exports); real-time positions and pressing |
| `src/engine/preview.js`, `auto.js`, `ai.js` | Odds shown; Auto Mode; auto-pilot of tests and sims |
| `src/engine/rules.js`, `setpiece.js`, `arena.js`, `talks.js` | Fouls and cards; set pieces; grounds of the bosses; half-time plans |
| `src/engine/tactics.js`, `formations.js` | Lineup rules; owned formations, bench, squad size |
| `src/engine/run.js`, `map.js`, `roster.js`, `squad_perks.js`, `mystery.js` | Run state machine, opponents, rewards; stage map; players on offer; perks; opponents |
| `src/engine/shop.js`, `packs.js`, `lab.js`, `market.js`, `wager.js`, `events.js`, `drill.js`, `daily.js` | What happens between matches |
| `src/engine/effects.js`, `synergy.js`, `meta.js`, `collection.js`, `snapshot.js` | Modifiers; tags; Fame and Club; collection; saved runs |
| `src/save.js`, `src/audio.js`, `src/music/` | Profile in localStorage; sound effects; songs, synth, player |
| `src/ui/screens.js`, `screens_*.js` | Screen registry (phase → screen) and the screens; `screens_match.js` + `match/` is the match |
| `src/ui/theme.js`, `chrome.js`, `motion.js`, `cards.js`, `widgets.js`, `common.js` | Look, building blocks, movement, cards, lists, helpers |
| `src/ui/match_anim.js`, `shot_*.js`, `duel_timeline.js`, `hype_*.js`, `skill_fx.js`, `looks.js`, `emblems.js` | Choreography of an exchange, shots, drama, skill effects |
| `src/ui/pitch.js`, `turf.js`, `stadium.js`, `ball_fx.js`, `match_camera.js`, `arena_fx.js` | Pitch, scene and camera |
| `src/ui/anime.js`, `rig.js`, `parts.js`, `body.js`, `figure.js`, `look.js`, `folk.js`, `gait.js` | The players: drawing, skeleton, parts, poses, looks |
| `src/ui/cutscene*.js`, `manga*.js`, `celebration*.js` | Cutscenes |
| `src/ui/input.js`, `keys.js`, `device.js`, `gamepad.js`, `touch_bar.js` | Controls |
| `src/ui/icons.js`, `icon_art.js`, `kind_icons.js`, `tips.js`, `flags.js` | Icons, hover help, flags |
| `tests/`, `tools/` | Tests on Node's runner; simulations and generators |

Flow: `title → level → starter → map → node → … → boss → perk → next stage (its shop first) → … → end`. Lose one match and the run is over.
