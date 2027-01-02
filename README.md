# Rogue Strikers

A turn-based football roguelike that runs in the browser, inspired by the feel of Captain Tsubasa 2 (NES). Run with the ball in real time, resolve every face-off with a command, spend **Guts** on special shots, and build a team on a branching map. Lose one match and the run is over.

Plain HTML, JavaScript and Canvas: no build step, no dependencies. All names and art are original.

## Play

```bash
./serve.sh
```

Then open <http://localhost:8000>. Another port: `./serve.sh 9000`. ES modules do not load from `file://`, so the folder has to be served; the script needs Python 3.

New here? Pick **Tutorial** on the title screen: 6 short lessons that pay 50 Fame the first time. If you still see an old version after an update, reload with Ctrl+Shift+R.

## Controls

Every letter below can be changed in **Settings**. Arrows, `Enter`, `Space` and `Esc` always work.

| Key | Menus | Match |
|---|---|---|
| Arrows | move | run, or move the pass cursor |
| `W` `A` `S` `D` | move | run, or move the pass cursor |
| `V` | - | open the action menu while you have the ball; again to close it and play on |
| `X` | confirm | confirm; switch defender while defending |
| `Enter` / `Space` | confirm | confirm |
| `Z` / `Esc` / right-click | back (squad on the map) | back |
| `Q` / `E` | change formation (Squad screen) | inspect players, or snap the pass cursor to a teammate |
| `F` (hold) | - | show every stat of the two players in the panel |
| `C` | - | use the coach while running |
| `P` | pause: settings, save and quit | the same |
| `M` | mute | mute |
| Hold `X`, the mouse button or Cross | - | skip an animation or a cutscene |
| Mouse | hover and click; in Squad, drag cards to swap and click one for info / tendency | click the pitch to run there; hover a player for his stats, also while aiming a pass |
| Digits, on the title screen | type a seed (`Backspace` deletes) | - |

### Controller (PS4)

| Button | Menus | Match |
|---|---|---|
| Left stick | move | run, or move the pass cursor |
| D-pad | move | move in the action menu |
| Cross | confirm | confirm, hold to skip; switch defender while defending |
| Circle | back (squad on the map) | back, close the action menu |
| Square | shop, on the map | open and close the action menu |
| Triangle (hold) | - | show every stat |
| L1 / R1 | change tab or formation | inspect players, or snap the pass cursor to a teammate |
| Options | pause | pause |

Press any button once so that the browser finds the controller. If it disconnects during a run, the game pauses.

### Touch

The first tap chooses and shows the details, a second tap on the same thing confirms. Outside a match, buttons for Pause, Back and so on stand beside the picture. A match has none:

- **Two fingers at once**: open the action menu while you have the ball, take the next defender while you do not, go one step back in a menu.
- **Pause**: tap the scoreboard. **Auto Mode**: tap *Auto* under it. **All stats**: rest a finger on the names under the pitch. **Skip** an animation or a cutscene: hold a finger down.

- **Running**: tap the pitch, or keep a finger down and the player follows it. While defending, tap a teammate to take him over.
- **Passing**: tap or drag to aim, then tap the cursor to kick.
- **Squad**: drag a card onto another, or tap it twice and then tap the other one.
- **Full screen**: tap *Tap to play* when the page opens on a phone, or add the page to the home screen.

## Features

- **5 stages**, each a branching map of matches, elites, Skill Coaches, training, events, wagers and black markets, five rounds and then a boss with his own rule, his own skill and a ground that changes every run (rain, earthquake, lava, ice, fog, tide, low gravity); opponents grow from 5 to 8 players
- **Matches** with real positions, aimed passes and honest odds: the percentages shown come from the same code that decides the result
- **Opponents that learn**: repeat yourself and they read you; at half time both teams choose a plan
- **Auto Mode**: `T` or the switch under the scoreboard lets the AI play your team while you watch, on and off at any moment of a match
- **Tactics board**: 18 formations for 5 to 8 players, bought in the shop and with editions of their own, up to 4 bench seats, drag and drop lineup, 5 tendencies per player, also at half time
- **Nine stats** per outfield player and five per goalkeeper, where Speed, Power and Technique multiply the others
- **Battles in the box**: high and low balls, skills and specialists for each, and a keeper who comes out or waits
- **Builds**: 443 players of 4 rarities in 4 editions, among them full squads of 20 for each of 20 nations, 196 skills in 7 ranks (144 of them signatures of one player, 86 with a sign of his country that comes with the ball) and 6 more that only bosses know, 4 skill slots per player, a shop that is always open with four rooms, packs of players in the shop and from every boss, 26 relics, 5 synergy tags, 19 perks, 4 coaches, 6 curses
- **Mini games** between the matches: a timing drill at Training, a duel of reading tells with the Skill Coach, events where you decide how far to go
- **8 difficulty levels** that add up, each with its own kit
- **Saved after every step**: close the game, even in the middle of a match, and choose Continue later
- **Collection** of all the players, relics, perks, skills, coaches and curses you have found
- **Settings**: match speed, volume of music and effects, graphics (the game goes down a level by itself on a slow phone), key bindings
- **Match cover look**: the front page of a football manga in ivory, white and red; your side always has the colour of the kit you play in
- **Daily run** and a local leaderboard
- **The Club**: earn Fame in every run and spend it on unlocks and upgrades

- **Card mode** (title screen): one Ace with skills, four mystery players, a deck of 20; every card is answered by a card. A run of three stages with a map, 59 Aces with a skill of their own, skills he learns, a shop that upgrades your cards, and nine bosses, three of them in each run.

## Documentation

| Document | For |
|---|---|
| [docs/GAMEPLAY.md](docs/GAMEPLAY.md) | Players: every rule of the run and the match |
| [docs/CONTENT.md](docs/CONTENT.md) | Tables of players, skills, relics, tactics and more (generated from the data) |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Developers: architecture, adding content, testing, balance |
| [AGENTS.md](AGENTS.md) | Compact context for AI assistants, with details in [docs/ai](docs/ai) |

## Development

```bash
node tools/test.js         # quick
node tools/test.js --all   # everything
```

Needs Node 18.15 or newer. More tools are described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md#tools).

## Known limits

- Saves and scores live in the browser's localStorage, so they do not move between browsers.
- A seed can only be typed on a keyboard, and only keyboard keys can be changed in Settings.
- iPhones have no full screen in the browser: add the page to the home screen instead.

## Font

Barlow Condensed (SIL Open Font License, see `assets/fonts/OFL.txt`), stored in the project, so the game works offline.
