# space-exploration-game-entry

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zefrinr/space-exploration-game-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zefrinr/space-exploration-game-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starlight Survey** — pilot a survey ship across the Kestrel Reach, a living sector
of seven worlds. Burn fuel to move, hold the scanner to survey each world, find
the caches the dark is hiding, and bring the survey home before the mission window
closes. Every burn is a decision: thrust costs fuel, scanning costs fuel, and the
further worlds pay the most.

## The game

- **Newtonian flight** — thrust in any direction with WASD or the arrow keys; the
  ship drifts, so stopping takes a counter-burn. Click a planet to set a course.
- **Surveying** — hold E inside a planet's survey ring to chart it. Each world has
  its own look, blurb and payout, and The Veil at the far edge pays the most.
- **Fuel as the real resource** — thrust and scanning burn it; dock at Kestrel Gate
  or a fuel depot to refuel and repair, or call a rescue tug when the tank runs dry.
- **Hidden caches** — scan pings reveal derelicts, ice caches and signal buoys; fly
  to the marker to collect them.
- **Hazards** — drifting asteroids damage the hull; the mission clock runs 10 minutes.
- **A living log** — every survey, find and strike is written to the discovery log
  with a mission timestamp, and the sector map tracks what is charted.
- **Original everything** — the sector, names, art and sounds are made for this game;
  sounds are synthesized in code, no audio files.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/index.html` and its ES modules are plain static
files. Screenshots are real renders of the game's own code, staged with
`?shot=start|play|survey|end&seed=7` (see `shots.json` and `shot.mjs`), and
re-taking them reproduces the same four files byte for byte.

## How it plays

Launch from Kestrel Gate, thrust toward the nearest unsurveyed world (or click
it to set a course), hold E in its survey ring until the sweep finishes, then
move on. Watch the fuel gauge: a full tank is about a minute of thrust, and
docking at a station refuels and repairs for a few credits. If the tank runs dry
far from help, Space calls a rescue tug for 30 credits. Survey all seven worlds
for the Expedition Complete screen, or dock back at Kestrel Gate any time after
the first survey to bank the score and end the run.

---

<sub>Entered on [make.fun](https://make.fun/?ref=zefrinr&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
