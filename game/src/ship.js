// The survey ship: Newtonian thrust with a whisper of drag, so a burn keeps carrying
// the ship and stopping takes a counter-burn. Fuel is the cost of every decision.
import { FUEL, HULL, SHIP } from './config.js';

export function createShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    /** Heading in radians; the nose follows the velocity when the ship is moving. */
    angle: -Math.PI / 2,
    fuel: FUEL.start,
    hull: HULL.start,
    /** Seconds of invulnerability left after a hit, so one rock cannot eat the hull. */
    grace: 0,
    /** True while the pilot holds thrust this step (the renderer draws the flame). */
    thrusting: false,
    /** Exhaust particles, newest last. */
    trail: [],
  };
}

/** Steer with a thrust vector (tx, ty) of length 0..1. Returns fuel burned this step. */
export function thrust(ship, dt, tx, ty) {
  const mag = Math.hypot(tx, ty);
  ship.thrusting = mag > 0.1 && ship.fuel > 0;
  if (!ship.thrusting) return 0;
  const nx = tx / (mag || 1);
  const ny = ty / (mag || 1);
  ship.vx += nx * SHIP.thrust * mag * dt;
  ship.vy += ny * SHIP.thrust * mag * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed * 1.25) {
    ship.vx *= (SHIP.maxSpeed * 1.25) / speed;
    ship.vy *= (SHIP.maxSpeed * 1.25) / speed;
  }
  if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
  const burned = SHIP.fuelBurn * mag * dt;
  ship.fuel = Math.max(0, ship.fuel - burned);
  // Exhaust: a few bright motes that fall behind the ship and fade.
  for (let i = 0; i < 2; i += 1) {
    ship.trail.push({
      x: ship.x - Math.cos(ship.angle) * SHIP.radius - (Math.random() - 0.5) * 6,
      y: ship.y - Math.sin(ship.angle) * SHIP.radius - (Math.random() - 0.5) * 6,
      vx: -ship.vx * 0.15 + (Math.random() - 0.5) * 30,
      vy: -ship.vy * 0.15 + (Math.random() - 0.5) * 30,
      life: 0.5,
    });
  }
  return burned;
}

/** Coast: drag bleeds speed slowly, the trail fades, grace ticks down. */
export function coast(ship, dt) {
  const keep = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= keep;
  ship.vy *= keep;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  if (ship.grace > 0) ship.grace = Math.max(0, ship.grace - dt);
  for (let i = ship.trail.length - 1; i >= 0; i -= 1) {
    const p = ship.trail[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) ship.trail.splice(i, 1);
  }
  if (ship.trail.length > 90) ship.trail.splice(0, ship.trail.length - 90);
}

/** An asteroid strike: hull damage, a bounce away from the rock, brief grace. */
export function hitAsteroid(ship, rock) {
  if (ship.grace > 0) return 0;
  const dx = ship.x - rock.x;
  const dy = ship.y - rock.y;
  const d = Math.hypot(dx, dy) || 1;
  ship.vx = (dx / d) * 260 + rock.vx;
  ship.vy = (dy / d) * 260 + rock.vy;
  ship.hull = Math.max(0, ship.hull - SHIP.asteroidDamage);
  ship.grace = 1.2;
  return SHIP.asteroidDamage;
}

/** Out of fuel the ship still drifts, but it cannot thrust or scan. */
export function isStranded(ship) {
  return ship.fuel <= 0;
}
