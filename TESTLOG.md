# TESTLOG — Starlight Survey

## 2026-12-04 — build + local verification (seed 7)

- All 11 game sources + `serve.ts` pass `node --check` (copied to `.mjs` for the
  check; the modules use `import`/`export`). `main.ts` runs under Node 24's type
  stripping: with `screenshots/` empty it refuses with exactly one reason
  ("screenshots/ holds no image"), which is the expected gate behaviour.
- Playwright install (Chromium) started for real-browser screenshots; the VM's
  patched Chromium (`/opt/meta-chromium/chrome`) cannot screenshot from the shell:
  it needs the Hatch WebGL domain policy flags, and even with both flags plus the
  `hatch-chromium-sandbox` wrapper it exits without writing a file (also for
  `about:blank`, and `--dump-dom` prints nothing). Its CDP port is refused by
  design ("use --remote-debugging-pipe"). Playwright's own Chromium is the way
  screenshots get taken.

## 2026-12-04 — screenshots + playtest (seed 7, Playwright Chromium)

- Screenshots taken with `shot.mjs` (Playwright, viewport 1280x720, JPEG q85):
  `1-play.jpg` 51,653 B, `2-survey.jpg` 46,555 B, `3-start.jpg` 47,678 B,
  `4-end.jpg` 56,139 B — all under the 256 KiB cap, all 1280x720.
- Determinism: re-running `shot.mjs` reproduces all four files byte for byte
  (same sha256), so the staged scenes are stable.
- Bugs found by looking at the frames and fixed: `cam` was not passed into
  `drawHud`, so play/survey/end threw `ReferenceError: cam is not defined` and
  the HUD never painted (3-start was unaffected); planet labels from worlds just
  past the screen edge floated over the HUD (now drawn only when the planet is
  on screen); the survey progress arc crossed the planet's name (labels moved
  below the arc); the play scene flew 95 s and finished the whole expedition
  (now 32 s: 4/7 surveyed, "SURVEYING THE VEIL — 59%", fuel 77%).
- Real playtest (no `?shot=`): launched with Space, thrust with D/W, held E,
  paused/resumed with P — no page errors, ship moved, fuel burned 100% → 97%,
  HUD/log/minimap live. Screenshot saved to `/tmp/playtest.jpg`.
- `main.ts` run with `MAKEFUN_OUTPUT_DIR=/tmp/out-final`: exit 0, dossier.json
  340,834 B (cap 1.5 MiB), dossier text 68,975 B (cap 160 KiB), 12 source files
  listed, 0 vendored files, 0 assets. No `http(s)://` reference anywhere under
  `game/` (grep clean), so the references gate should pass.
- Game files total 77,782 B (game/ + main.ts + serve.ts); repo total well under
  the 1 MiB cap. The local server on port 8123 was stopped after the shots.
