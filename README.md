# Pinehollow — 松谷求生

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/wayne-chen-makefun/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/wayne-chen-makefun/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete single-player survival game that runs offline in a desktop browser
from static files. You are Rowan, a lone ranger in a pine valley: gather by
day, survive the wolves by night, and see how many days you can last.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no files outside `game/`.

| Action | Key |
|---|---|
| Move | WASD / arrow keys |
| Chop wood / pick berries / attack | Space |
| Eat a berry (+26 food, +3 HP) | E |
| Build a campfire (8 wood) | 1 |
| Build a spike trap (4 wood) | 2 |
| Start / restart | Enter (R restarts any time) |
| Mute | M |

Clicking **START** works too.

## Surviving the valley

- **Day (45 s):** chop pines for wood (2 per swing, a tree falls after 3 hits)
  and pick berries from bushes. Berries regrow after a while.
- **Dusk / night (35 s):** a wave of wolves comes out of the dark — 2 on
  night 1, +2 each night after. They hunt you and bite for 8 damage.
- **Hunger** drains steadily; at 0 you starve for 3 HP per second. Eat
  berries to stay fed.
- **Campfires** light the dark, burn wolves that come close (12 damage per
  second) and slowly heal you nearby. **Spike traps** wound the first wolf
  that steps on one (26 damage).
- **Score:** 100 points per day survived, 15 per wolf slain. There is no
  final day — the valley always wins eventually; the question is when.

## Sound

All sound effects are synthesized live with WebAudio (axe chops, pickups,
wolf howls and growls, fire crackle, day chimes, night drones). No audio files.

## Files

- `game/index.html`, `game/style.css` — page and chrome
- `game/src/config.js` — tuning numbers and the day/night schedule
- `game/src/input.js` — keyboard state
- `game/src/audio.js` — synthesized sound effects
- `game/src/world.js` — seeded valley generation, campfires and traps
- `game/src/entities.js` — the ranger and the wolves
- `game/src/game.js` — rules: day/night cycle, waves, gathering, building, score
- `game/src/render.js` — valley, characters, night lighting and HUD (all drawn in code)
- `game/src/main.js` — boot and staged screenshot scenes (`?shot=`)
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output` and
  writes `dossier.json` with the kit's `vendor/makefun-game.ts`

## License

MIT — see `LICENSE`. All characters, art, names and sounds are original.
