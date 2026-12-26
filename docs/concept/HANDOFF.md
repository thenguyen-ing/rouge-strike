# Character art and animation: handoff (state on 2026-12-26)

Status: **approved by the user ("t đã ok rồi, apply vào game giúp t") and applied to the game.** This folder only keeps the demo page.

## What the user asked for
Characters with the feel of the Inazuma Eleven anime (original designs), one shared skeleton where only parts and faces differ, and decisive, weighty motion. The sprite sheet they gave is a motion reference only (watermarked stock art, never to be put in the game).

## Where things are
| File | Role |
|---|---|
| `src/ui/anime.js`, `rig.js`, `parts.js`, `body.js`, `look.js` | The art, shared by the game and the demo (see AGENTS.md) |
| `src/ui/figure.js`, `manga_people.js` | How the game uses it: figures on the pitch, portraits |
| `src/ui/hype_timeline.js`, `hype_fx.js` | The drama in the game: holds, impact frames, shock waves for shots, skills and big saves (user's choice; ordinary exchanges stay short) |
| `cast.js`, `hype.js` | Demo only: ten players with names; the long dramatic timing (holds, camera, shake, impact frames) |
| `demo.src.html`, `build.py` | Page source; `python3 build.py` rebuilds `skeleton-demo.html` (do not edit that by hand) |
| `chars.js`, `anime-style.png` | First front-view concept and the old / new comparison |

## Not in the game yet
- Own clips for passing, trapping, dribbling and the bicycle kick: the game uses the nearest existing pose.
