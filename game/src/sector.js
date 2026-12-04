// The sector: every place worth reaching, the drifting rocks between them and the
// hidden caches the scanner can find. Generation is seeded, so a seed always builds
// the same map; only the jitter moves, never the shape of the expedition.
import { ASTEROIDS, CACHE_TYPES, DEPOTS, PLACES, SECTOR } from './config.js';
import { pick } from './random.js';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A place as the game plays it: anchor position, a survey state and drawn features. */
function makePlace(def, random) {
  const jx = (random() - 0.5) * 90;
  const jy = (random() - 0.5) * 90;
  return {
    ...def,
    x: def.x + jx,
    y: def.y + jy,
    surveyed: false,
    // Surface features the renderer draws: crater spots, storm bands, ring tilt.
    spots: Array.from({ length: 5 }, () => ({ a: random() * Math.PI * 2, r: random() * 0.62, s: 0.08 + random() * 0.16 })),
    band: random(),
    tilt: (random() - 0.5) * 0.5,
  };
}

export function createSector(random) {
  const places = PLACES.map((def) => makePlace(def, random));
  const depots = DEPOTS.map((def) => makePlace(def, random));
  const all = [...places, ...depots];

  const asteroids = [];
  let guard = 0;
  while (asteroids.length < ASTEROIDS.count && guard < 4000) {
    guard += 1;
    const x = 200 + random() * (SECTOR.width - 400);
    const y = 200 + random() * (SECTOR.height - 400);
    if (all.some((p) => distance(x, y, p.x, p.y) < p.radius + ASTEROIDS.clearOfPlanet)) continue;
    const angle = random() * Math.PI * 2;
    const speed = 4 + random() * ASTEROIDS.maxSpeed;
    asteroids.push({
      x,
      y,
      radius: ASTEROIDS.minRadius + random() * (ASTEROIDS.maxRadius - ASTEROIDS.minRadius),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (random() - 0.5) * 0.8,
      rot: random() * Math.PI * 2,
      crag: random(),
    });
  }

  const caches = [];
  for (let index = 0; index < 3; index += 1) {
    const type = CACHE_TYPES[index];
    let x = 0;
    let y = 0;
    let tries = 0;
    do {
      x = 300 + random() * (SECTOR.width - 600);
      y = 300 + random() * (SECTOR.height - 600);
      tries += 1;
    } while (tries < 200 && all.some((p) => distance(x, y, p.x, p.y) < p.radius + 260));
    caches.push({ ...type, x, y, found: false, revealed: false });
  }

  // Star layers for parallax: near stars are bigger and fewer, far stars many and dim.
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [170, 110, 60][layer];
    for (let index = 0; index < count; index += 1) {
      stars.push({
        x: random() * SECTOR.width,
        y: random() * SECTOR.height,
        layer,
        size: 0.6 + random() * (layer === 2 ? 1.8 : 1.1),
        twinkle: random() * Math.PI * 2,
      });
    }
  }

  // Nebula blobs: big soft colour washes that make one corner of the map feel different.
  const nebulae = Array.from({ length: 7 }, () => ({
    x: random() * SECTOR.width,
    y: random() * SECTOR.height,
    radius: 260 + random() * 420,
    hue: pick(random, ['#274b8f', '#5b2a6e', '#0f5b4a', '#7a3b1e']),
  }));

  return { places, depots, asteroids, caches, stars, nebulae };
}

/** The places the expedition can survey, in reach order (home first, the Veil last). */
export function surveyTargets(sector) {
  return sector.places.filter((p) => p.kind !== 'station');
}
