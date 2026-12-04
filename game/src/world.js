// The game's rules and state, with no drawing and no browser in it: the ship, the
// sector, surveying, docking, the mission clock and the score. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after createWorld
// returns, except the log's short entries.
import { MISSION_SECONDS, SECTOR, SHIP } from './config.js';
import { createSector, surveyTargets } from './sector.js';
import { coast, createShip, hitAsteroid, thrust } from './ship.js';
import { SCAN_PING, SCAN_SURVEYED, canDock, collectCache, createLog, createSurvey, logEntry, serviceAtStation, stepSurvey } from './scan.js';

export const EVENT_SURVEYED = 1;
export const EVENT_PING = 2;
export const EVENT_CACHE = 4;
export const EVENT_HIT = 8;
export const EVENT_OVER = 16;
export const EVENT_VICTORY = 32;
export const EVENT_DOCKED = 64;
export const EVENT_RESCUE = 128;

const RESCUE_COST = 30;
const RESCUE_FUEL = 50;

function clampShip(ship) {
  const m = SHIP.radius + 4;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > SECTOR.width - m) { ship.x = SECTOR.width - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > SECTOR.height - m) { ship.y = SECTOR.height - m; ship.vy = -Math.abs(ship.vy) * 0.5; }
}

export function createWorld(random) {
  const sector = createSector(random);
  const home = sector.places[0];
  const ship = createShip(home.x + home.radius + 170, home.y);
  const survey = createSurvey();
  const log = createLog();
  const state = {
    ship,
    sector,
    survey,
    log,
    credits: 40,
    elapsed: 0,
    surveys: 0,
    caches: 0,
    docked: null,
    dockedAnnounced: false,
    /** Click-to-navigate target: {x, y, label} or null. */
    nav: null,
    rescued: 0,
    overReason: null,
    victoryReason: null,
    score: 0,
  };

  function reset() {
    const fresh = createSector(random);
    // The sector is regenerated from the same generator, so reset keeps the map
    // the seed promised; only the ship and the expedition start over.
    state.sector.places = fresh.places;
    state.sector.depots = fresh.depots;
    state.sector.asteroids = fresh.asteroids;
    state.sector.caches = fresh.caches;
    state.sector.stars = fresh.stars;
    state.sector.nebulae = fresh.nebulae;
    const h = state.sector.places[0];
    ship.x = h.x + h.radius + 170;
    ship.y = h.y;
    ship.vx = 0;
    ship.vy = 0;
    ship.angle = -Math.PI / 2;
    ship.fuel = 100;
    ship.hull = 100;
    ship.grace = 0;
    ship.trail.length = 0;
    survey.target = null;
    survey.progress = 0;
    survey.ping = 0;
    log.entries.length = 0;
    state.credits = 40;
    state.elapsed = 0;
    state.surveys = 0;
    state.caches = 0;
    state.docked = null;
    state.dockedAnnounced = false;
    state.nav = null;
    state.rescued = 0;
    state.overReason = null;
    state.victoryReason = null;
    state.score = 0;
    logEntry(log, 0, 'Expedition launched from Kestrel Gate. Survey all seven worlds.', 'info');
  }

  function timeBonus() {
    return Math.max(0, Math.floor((MISSION_SECONDS - state.elapsed) / 10));
  }

  function computeScore() {
    return state.credits + 25 * state.surveys + 50 * state.caches + timeBonus();
  }

  function onFound(found) {
    if (found.type === 'survey') {
      const place = found.place;
      state.surveys += 1;
      state.credits += place.yield;
      logEntry(log, state.elapsed, `Surveyed ${place.name} — ${place.blurb} (+${place.yield} cr)`, 'survey');
      if (place.kind === 'artifact') {
        logEntry(log, state.elapsed, 'The Veil answers: a star chart to a cache, already marked.', 'find');
      }
    } else if (found.type === 'ping') {
      logEntry(log, state.elapsed, `Scan ping: ${found.cache.hint}. Fly to the marker to collect it.`, 'find');
    }
  }

  /**
   * One fixed step. `tx, ty` is the thrust vector, `scanning` holds the scanner,
   * `rescue` asks for the emergency tug, `returnHome` ends the expedition docked.
   */
  function step(dt, tx, ty, scanning, rescue, returnHome) {
    let events = 0;
    state.elapsed += dt;

    // Asteroids drift and turn, bouncing softly off the sector's edge.
    for (const rock of sector.asteroids) {
      rock.x += rock.vx * dt;
      rock.y += rock.vy * dt;
      rock.rot += rock.spin * dt;
      if (rock.x < rock.radius || rock.x > SECTOR.width - rock.radius) rock.vx *= -1;
      if (rock.y < rock.radius || rock.y > SECTOR.height - rock.radius) rock.vy *= -1;
    }

    thrust(ship, dt, tx, ty);
    coast(ship, dt);
    clampShip(ship);

    // Collisions with rocks: one hit per grace window, then a bounce clear.
    for (const rock of sector.asteroids) {
      const d = Math.hypot(ship.x - rock.x, ship.y - rock.y);
      if (d < rock.radius + SHIP.radius) {
        if (hitAsteroid(ship, rock) > 0) {
          events |= EVENT_HIT;
          logEntry(log, state.elapsed, `Hull strike — asteroid impact. Hull ${Math.round(ship.hull)}%.`, 'warn');
        }
      }
    }

    const surveyEvents = stepSurvey(survey, ship, sector, dt, scanning, onFound);
    if (surveyEvents & SCAN_SURVEYED) events |= EVENT_SURVEYED;
    if (surveyEvents & SCAN_PING) events |= EVENT_PING;

    for (const cache of sector.caches) {
      if (!cache.revealed || cache.found) continue;
      const got = collectCache(ship, cache);
      if (got !== null) {
        state.caches += 1;
        state.credits += got.credits;
        logEntry(log, state.elapsed, `Collected ${cache.name} (+${got.credits} cr${got.fuel ? `, +${got.fuel} fuel` : ''}).`, 'find');
        events |= EVENT_CACHE;
      }
    }

    // Docking: rest beside a station and the crew refuels and patches the hull.
    const stations = [...sector.places.filter((p) => p.kind === 'station'), ...sector.depots];
    let docked = null;
    for (const station of stations) {
      if (canDock(ship, station)) {
        docked = station;
        break;
      }
    }
    state.docked = docked;
    if (docked !== null) {
      const before = state.credits;
      const { spent, served } = serviceAtStation(ship, dt, state.credits);
      state.credits -= spent;
      if (served && !state.dockedAnnounced) {
        events |= EVENT_DOCKED;
        state.dockedAnnounced = true;
        logEntry(log, state.elapsed, `Docked at ${docked.name} — refuelling and repairs underway.`, 'info');
      }
      if (before - state.credits > 0 && state.credits <= 0) {
        // Broke and still docked: the crew works on credit, slowly.
      }
    } else {
      state.dockedAnnounced = false;
    }

    // The emergency tug: out of fuel, call for a tow to the nearest station's orbit.
    if (rescue && ship.fuel <= 0 && state.docked === null) {
      if (state.credits >= RESCUE_COST) {
        state.credits -= RESCUE_COST;
        ship.fuel = RESCUE_FUEL;
        state.rescued += 1;
        state.elapsed += 10;
        logEntry(log, state.elapsed, `Rescue tug answered (-${RESCUE_COST} cr, +${RESCUE_FUEL} fuel). Keep a reserve next time.`, 'warn');
        events |= EVENT_RESCUE;
      } else {
        state.overReason = 'stranded';
        events |= EVENT_OVER;
      }
    }

    // Ending the expedition: docked at home, the pilot calls it a day.
    if (returnHome && state.docked !== null && state.docked.key === 'kestrel' && state.surveys > 0) {
      state.victoryReason = 'returned';
      state.score = computeScore();
      events |= EVENT_VICTORY;
    }

    // Victory: every world surveyed. Defeat: hull gone, or the clock run out.
    if (surveyTargets(sector).every((p) => p.surveyed)) {
      state.victoryReason = 'complete';
      state.score = computeScore();
      events |= EVENT_VICTORY;
    } else if (ship.hull <= 0) {
      state.overReason = 'wrecked';
      events |= EVENT_OVER;
    } else if (state.elapsed >= MISSION_SECONDS) {
      state.overReason = 'time';
      state.score = computeScore();
      events |= EVENT_OVER;
    }
    return events;
  }

  /** Aim the nav marker at a world point (from a click on the map). */
  function setNav(x, y, label) {
    state.nav = { x, y, label };
  }

  function clearNav() {
    state.nav = null;
  }

  reset();
  return { state, reset, step, setNav, clearNav, computeScore, timeBonus };
}
