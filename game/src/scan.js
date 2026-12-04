// Scanning and surveying: what the pilot learns, what it pays, and the log of what
// was found. A scan is a decision: it burns fuel and takes time, and it is the only
// way a planet counts or a hidden cache shows itself.
import { STATION, SURVEY } from './config.js';

/** The expedition's log: newest first, capped so the panel never grows past the screen. */
export function createLog() {
  return { entries: [] };
}

export function logEntry(log, clock, text, kind) {
  const minutes = Math.floor(clock / 60);
  const seconds = Math.floor(clock % 60);
  const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  log.entries.unshift({ stamp, text, kind: kind ?? 'info' });
  if (log.entries.length > 7) log.entries.length = 7;
}

/** Is the ship close enough, and slow enough, to dock at this station? */
export function canDock(ship, station) {
  const d = Math.hypot(ship.x - station.x, ship.y - station.y);
  const speed = Math.hypot(ship.vx, ship.vy);
  return d < station.radius + STATION.dockRange && speed < STATION.dockSpeed;
}

/** Docked servicing: fuel and hull creep back, each unit charged to the expedition. */
export function serviceAtStation(ship, dt, credits) {
  let spent = 0;
  let served = false;
  if (ship.fuel < 100) {
    const want = Math.min(STATION.fuelPerSecond * dt, 100 - ship.fuel);
    const afford = Math.min(want, credits / STATION.pricePerUnit);
    ship.fuel += afford;
    spent += afford * STATION.pricePerUnit;
    served = served || afford > 0;
  }
  if (ship.hull < 100) {
    const want = Math.min(STATION.repairPerSecond * dt, 100 - ship.hull);
    const afford = Math.min(want, (credits - spent) / STATION.pricePerUnit);
    ship.hull += afford;
    spent += afford * STATION.pricePerUnit;
    served = served || afford > 0;
  }
  return { spent, served };
}

/**
 * One step of surveying. `target` is the nearest unsurveyed planet in range (or null),
 * `scanning` is whether the pilot holds the scanner. Returns events as bit flags and
 * fills `progress` (0..1) for the renderer.
 */
export const SCAN_SURVEYED = 1;
export const SCAN_PING = 2;

export function createSurvey() {
  return { target: null, progress: 0, ping: 0, pingX: 0, pingY: 0 };
}

export function stepSurvey(survey, ship, sector, dt, scanning, onFound) {
  let events = 0;
  // Nearest unsurveyed planet inside its survey ring.
  let best = null;
  let bestD = Infinity;
  for (const place of sector.places) {
    if (place.kind === 'station' || place.surveyed) continue;
    const d = Math.hypot(ship.x - place.x, ship.y - place.y) - place.radius;
    if (d < SURVEY.ring && d < bestD) {
      best = place;
      bestD = d;
    }
  }
  survey.target = best;
  if (best !== null && scanning && ship.fuel > 0) {
    survey.progress += dt / SURVEY.seconds;
    ship.fuel = Math.max(0, ship.fuel - 1.0 * dt);
    if (survey.progress >= 1) {
      survey.progress = 0;
      best.surveyed = true;
      events |= SCAN_SURVEYED;
      onFound({ type: 'survey', place: best });
    }
  } else if (survey.progress > 0) {
    // Let go of the scanner and the sweep decays: a survey takes one steady pass.
    survey.progress = Math.max(0, survey.progress - dt * 0.5);
  }
  // A scan ping: while the scanner runs it sweeps outward and reveals hidden caches.
  if (scanning && ship.fuel > 0) {
    survey.ping += dt * 340;
    if (survey.ping > SURVEY.pingRange) survey.ping = 0;
    for (const cache of sector.caches) {
      if (cache.found || cache.revealed) continue;
      if (Math.hypot(ship.x - cache.x, ship.y - cache.y) < SURVEY.pingRange) {
        cache.revealed = true;
        survey.pingX = cache.x;
        survey.pingY = cache.y;
        events |= SCAN_PING;
        onFound({ type: 'ping', cache });
      }
    }
  } else {
    survey.ping = 0;
  }
  return events;
}

/** Flying into a revealed cache collects it. */
export function collectCache(ship, cache) {
  if (cache.found) return null;
  if (Math.hypot(ship.x - cache.x, ship.y - cache.y) > 70) return null;
  cache.found = true;
  ship.fuel = Math.min(100, ship.fuel + cache.fuel);
  return { credits: cache.credits, fuel: cache.fuel };
}
