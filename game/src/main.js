// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over, victory.
//
// ?seed=N fixes the sector. ?shot=start|play|survey|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { EVENT_CACHE, EVENT_DOCKED, EVENT_HIT, EVENT_OVER, EVENT_PING, EVENT_RESCUE, EVENT_SURVEYED, EVENT_VICTORY, createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_VICTORY, createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false, 4.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.click();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Expedition launched. Survey all seven worlds, then come home.');
  }

  function endGame(victory) {
    if (victory) {
      screen = SCREEN_VICTORY;
      audio.discovery();
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      announce(`Expedition complete. Final score ${world.state.score}. Best ${best}.`);
    } else {
      screen = SCREEN_OVER;
      audio.thud();
      announce(`Expedition lost. Score ${world.state.score}.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_VICTORY) startGame();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Flying.');
      }
    }
    return actions;
  }

  function handlePointer() {
    const point = input.takePointer();
    if (point === null || screen !== SCREEN_PLAY) return;
    // The canvas is scaled to the window: map the click back to view pixels,
    // then to sector coordinates through the camera.
    const rect = canvas.getBoundingClientRect();
    const vx = ((point.x - rect.left) / rect.width) * 1280;
    const vy = ((point.y - rect.top) / rect.height) * 720;
    const cam = renderer.camera(world.state.ship);
    const wx = vx + cam.x;
    const wy = vy + cam.y;
    // A click on a planet or station sets the course; anywhere else clears it.
    let hit = null;
    for (const place of [...world.state.sector.places, ...world.state.sector.depots]) {
      if (Math.hypot(wx - place.x, wy - place.y) < place.radius + 24) {
        hit = place;
        break;
      }
    }
    if (hit !== null) {
      world.setNav(hit.x, hit.y, hit.name);
      announce(`Course set for ${hit.name}.`);
    } else {
      world.clearNav();
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      // The sector drifts behind the title: asteroids move, nothing is at risk.
      world.step(STEP, 0, 0, false, false, false);
      return;
    }
    const t = input.thrust();
    // A confirm press while flying is a rescue call when the tank is dry, and an
    // end to the expedition when docked at home with surveys in the log.
    const rescue = (actions & ACTION_CONFIRM) !== 0 && world.state.ship.fuel <= 0;
    const returnHome = (actions & ACTION_CONFIRM) !== 0;
    const events = world.step(STEP, t.x, t.y, input.scanHeld(), rescue, returnHome);
    if (events & EVENT_SURVEYED) audio.discovery();
    if (events & EVENT_PING) audio.ping();
    if (events & EVENT_CACHE) audio.cache();
    if (events & EVENT_HIT) audio.thud();
    if (events & EVENT_DOCKED) audio.dock();
    if (events & EVENT_RESCUE) audio.ping();
    if (events & EVENT_VICTORY) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    time = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    handlePointer();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(actions);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, muted, time);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
