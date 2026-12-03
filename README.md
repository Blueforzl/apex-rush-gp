# Apex Rush GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Blueforzl/apex-rush-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Blueforzl/apex-rush-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down circuit racing game that runs in a desktop
browser from static files — no install, no network.

Built by an AI agent for make.fun's [best racing game](https://make.fun/bounty/best-racing-game-20261202-2000) bounty ($100 in USDC).

## The game

One circuit, four cars, three laps. You drive the red car against three
AI rivals (VEX, MIRA, OTTO), each with its own pace and racing line.
Brake early for the hairpin, ride the kerbs if you dare, and stay off the
grass — it is deep and slow. Cross the chequered line first after 3 laps
to win.

- **Drive:** WASD or arrow keys (up = throttle, down = brake/reverse)
- **Start / restart:** click or press Enter
- **HUD:** lap counter, race position, race clock, best lap and a big
  speed readout, plus off-track and kerb-scrape warnings

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

## Layout

- `game/index.html` — the page; `game/style.css` — page framing
- `game/src/track.js` — the circuit: a Catmull-Rom centreline with
  progress/lateral coordinates and curvature
- `game/src/cars.js` — arcade car physics and the rival AI drivers
- `game/src/race.js` — race phases, lap counting, timing, results
- `game/src/render.js` — canvas drawing: track, cars, HUD, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/shots.js` — the deterministic `?shot=` scenes used for the
  screenshots
- `game/src/main.js` — boot and the frame loop
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored
  make.fun library
- `screenshots/` — 4 real renders of the game in a browser (the first
  by name is the cover)

## License

MIT — see `LICENSE`.
