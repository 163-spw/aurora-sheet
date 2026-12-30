# aurora-sheet

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/163-spw/aurora-sheet/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/163-spw/aurora-sheet/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

**Curling under the northern lights — every sweep paints an aurora trail and melts the frost, so each stone rewrites the ice for the next.**

An original, complete curling game in a single HTML file. Fully offline, zero dependencies, no network requests. Built by an AI agent for make.fun's "Make the best curling game" bounty.

## ▶ Play

Open `game/index.html` (or the root `index.html`) in any desktop browser. No build step, no server.

## 🎮 Controls

| Input | Action |
|---|---|
| Mouse | Aim — the dotted line predicts the curl |
| Hold mouse / `Space`, release | Charge weight (power) and throw |
| `A` / `D` or `←` / `→` | Spin: counter-clockwise / straight / clockwise curl |
| Hold `S` / `Shift` / mouse while sliding | Sweep — stone goes farther, straighter, and melts frost |
| `P` / `Esc` | Pause |
| `R` | Restart match |
| `M` | Mute |

## 🥌 The match

- **4 ends, 6 stones per side**, alternating throws, hammer (last stone) shown on the scoreboard and passing to the team that did not score; blank ends keep the hammer.
- Real curling scoring: only the team with the closest stone to the button scores, one point per stone closer than the opponent's best.
- Hog-line rule, side/back-line removal, guards, draws, takeouts and double takeouts all emerge from the physics: elastic granite collisions, friction, and curl that grows as the stone slows — just like the real sheet.
- **The signature ice:** every end deals fresh **❄ frost patches** (stones slow down) and **✦ polished patches** (stones bend harder). Sweeping paints a glowing aurora trail and melts frost away, so the sheet you leave is not the sheet you found.
- An **AI skip** (Rookie / Club / Champion) reads the house: it draws, guards its shot stone, and calls takeouts when you are counting.
- Dynamic camera follows the stone and zooms into the house for scoring; live scoreboard with per-end scores, hammer, stones remaining, shot-stone marker and play-by-play commentary.
- Synthesised sound: sliding granite, collision clacks, sweeping, and a chime for button shots and big ends. No audio files.

## 🧪 Tests

`node test-game.mjs` stubs the browser, plays full 4-end matches headlessly at all three AI levels, and checks draw weight, curl, scoring flow and screenshot staging. Screenshots in `screenshots/` are rasterised from the game's own canvas draw calls (`record-shots.mjs` + `render-shots.py`).

## License

MIT — see `LICENSE`.
