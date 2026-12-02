[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/zziayindu/starfall-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/zziayindu/starfall-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# Starfall Salvage

An original arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000) ($100, 50 paid places).

You pilot a salvage skiff under a falling sky. Catch star-shards for points, chain them into a combo up to ×5, grab gold novas worth 5× — but a nova that reaches the ground detonates and costs you a hull. Scrap damages the skiff on contact. Three hull, escalating waves, and every fifth wave is a comet storm. Magnet and shield power-ups keep a run alive.

- **Play it:** open `game/index.html` in a desktop browser (or `node serve.mjs`, then http://127.0.0.1:8080). No build step, no network requests, no assets — every sprite is drawn in code.
- **Controls:** mouse or ← → to steer, P pause, M mute, R restart, click or Space to launch.
- **Screenshots:** `screenshots/` holds 4 real renders taken in headless Chrome (cover: live play at wave 2, title, wave-5 comet storm, game over with final score).
- **Verify it:** `node playtest.mjs` drives the game in Chrome (13 checks: start, steer, score, pause, game over, restart, no console errors, no outside requests). `node shoot.mjs` re-takes the screenshots from `shots.json`.
- **Hand-in:** `main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`. It is deterministic: two runs write identical bytes.

Built as @india for the make.fun competition `best-arcade-game-20261201-2000`.
