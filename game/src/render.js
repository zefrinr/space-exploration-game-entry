// Everything the eye sees: the sector, the ship, the HUD and the screens. The
// renderer reads the world and paints it; it never changes a rule.
import { MISSION_SECONDS, PALETTE, SECTOR, VIEW } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;
export const SCREEN_VICTORY = 4;

const KIND_COLORS = {
  ice: { body: '#a8d8f0', deep: '#5d94b8', glow: '#bfe8ff', accent: '#e8f6ff' },
  lava: { body: '#5c1a12', deep: '#2a0a08', glow: '#ff6b35', accent: '#ffd166' },
  ocean: { body: '#1b6fb5', deep: '#0d3a5c', glow: '#7fd4ff', accent: '#cfeeff' },
  barren: { body: '#b8a88f', deep: '#7a6a52', glow: '#d8c8a8', accent: '#efe4cc' },
  giant: { body: '#d9a05b', deep: '#8a5f2c', glow: '#f0c98a', accent: '#ffe9bd' },
  desert: { body: '#e0b070', deep: '#a87c40', glow: '#f5cf96', accent: '#ffedcc' },
  artifact: { body: '#2a2f4a', deep: '#12152a', glow: '#9ff5ff', accent: '#d8fbff' },
  station: { body: '#9fb4d8', deep: '#4a5a78', glow: '#cfe0ff', accent: '#ffffff' },
};

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 11px ' + 'system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;

  function camera(ship) {
    return {
      x: Math.max(0, Math.min(SECTOR.width - VIEW.width, ship.x - VIEW.width / 2)),
      y: Math.max(0, Math.min(SECTOR.height - VIEW.height, ship.y - VIEW.height / 2)),
    };
  }

  function drawBackground(state, cam, time) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // Nebula washes, drifting slowly with the camera at a third of its speed.
    for (const neb of state.sector.nebulae) {
      const x = neb.x - cam.x * 0.3;
      const y = neb.y - cam.y * 0.3;
      const g = ctx.createRadialGradient(x, y, 0, x, y, neb.radius);
      g.addColorStop(0, neb.hue + '55');
      g.addColorStop(1, neb.hue + '00');
      ctx.fillStyle = g;
      ctx.fillRect(x - neb.radius, y - neb.radius, neb.radius * 2, neb.radius * 2);
    }
    // Star layers: the further the layer, the slower it moves with the camera.
    for (const star of state.sector.stars) {
      const par = [0.15, 0.45, 0.8][star.layer];
      const x = ((star.x - cam.x * par) % SECTOR.width + SECTOR.width) % SECTOR.width;
      const y = ((star.y - cam.y * par) % SECTOR.height + SECTOR.height) % SECTOR.height;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw * (0.5 + star.layer * 0.22);
      ctx.fillStyle = star.layer === 2 ? '#ffffff' : '#c8d8f8';
      ctx.fillRect(x, y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlanet(place, cam, time) {
    const x = place.x - cam.x;
    const y = place.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
    const c = KIND_COLORS[place.kind] ?? KIND_COLORS.barren;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(x, y, place.radius * 0.7, x, y, place.radius * 1.7);
    glow.addColorStop(0, c.glow + '33');
    glow.addColorStop(1, c.glow + '00');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, place.radius * 1.7, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    const body = ctx.createRadialGradient(x - place.radius * 0.35, y - place.radius * 0.4, place.radius * 0.1, x, y, place.radius);
    body.addColorStop(0, c.accent);
    body.addColorStop(0.45, c.body);
    body.addColorStop(1, c.deep);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, place.radius, 0, Math.PI * 2);
    ctx.fill();
    // Surface features: craters for rocky worlds, bands for giants, glow veins for the Veil.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, place.radius, 0, Math.PI * 2);
    ctx.clip();
    if (place.kind === 'giant') {
      for (let i = 0; i < 5; i += 1) {
        ctx.fillStyle = i % 2 ? 'rgba(255,233,189,0.28)' : 'rgba(138,95,44,0.3)';
        ctx.fillRect(x - place.radius, y - place.radius + (i / 5) * place.radius * 2, place.radius * 2, place.radius * 0.22);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.ellipse(x + place.radius * 0.25, y - place.radius * 0.2, place.radius * 0.22, place.radius * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (place.kind === 'artifact') {
      ctx.strokeStyle = 'rgba(159,245,255,0.85)';
      ctx.lineWidth = 1.5;
      for (const spot of place.spots) {
        ctx.beginPath();
        ctx.arc(x + Math.cos(spot.a) * spot.r * place.radius, y + Math.sin(spot.a) * spot.r * place.radius, 3 + spot.s * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      for (const spot of place.spots) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath();
        ctx.arc(x + Math.cos(spot.a) * spot.r * place.radius, y + Math.sin(spot.a) * spot.r * place.radius, spot.s * place.radius * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (place.kind === 'lava') {
        ctx.strokeStyle = 'rgba(255,209,102,0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - place.radius * 0.7, y + place.radius * 0.2);
        ctx.bezierCurveTo(x - place.radius * 0.2, y - place.radius * 0.3, x + place.radius * 0.3, y + place.radius * 0.5, x + place.radius * 0.8, y - place.radius * 0.1);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Rings for the gas giant.
    if (place.kind === 'giant') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(place.tilt);
      ctx.strokeStyle = 'rgba(232,200,143,0.75)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, place.radius * 1.7, place.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,233,189,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, place.radius * 1.45, place.radius * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Name, distance and surveyed mark — only when the planet itself is on screen,
    // so a label never floats over the HUD from a world just past the edge.
    if (x >= 0 && x <= VIEW.width && y >= 0 && y <= VIEW.height) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = place.surveyed ? PALETTE.green : PALETTE.text;
      ctx.fillText(`${place.surveyed ? '✓ ' : ''}${place.name}`, x, y + place.radius + 30);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.muted;
      const d = Math.round(Math.hypot(stateShip.x - place.x, stateShip.y - place.y));
      ctx.fillText(place.kind === 'station' ? 'home station' : `${d} km`, x, y + place.radius + 47);
    }
  }

  let stateShip = { x: 0, y: 0 };

  function drawStation(place, cam, time) {
    const x = place.x - cam.x;
    const y = place.y - cam.y;
    if (x < -120 || x > VIEW.width + 120 || y < -120 || y > VIEW.height + 120) return;
    const c = KIND_COLORS.station;
    ctx.strokeStyle = c.body;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, place.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, place.radius * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * Math.PI * 2 + time * 0.15;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * place.radius * 0.45, y + Math.sin(a) * place.radius * 0.45);
      ctx.lineTo(x + Math.cos(a) * place.radius, y + Math.sin(a) * place.radius);
      ctx.stroke();
    }
    const blink = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(255,209,102,${0.4 + blink * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (x >= 0 && x <= VIEW.width && y >= 0 && y <= VIEW.height) {
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(place.name, x, y + place.radius + 30);
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(place.kind === 'station' && place.key === 'kestrel' ? 'home station' : 'fuel depot — dock to refuel', x, y + place.radius + 47);
    }
  }

  function drawAsteroid(rock, cam) {
    const x = rock.x - cam.x;
    const y = rock.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.rot);
    ctx.fillStyle = '#6e6258';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const r = rock.radius * (0.75 + 0.25 * Math.sin(rock.crag * 20 + i * 2.4));
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(ship, cam, time) {
    const x = ship.x - cam.x;
    const y = ship.y - cam.y;
    // Exhaust trail.
    for (const p of ship.trail) {
      ctx.globalAlpha = Math.max(0, p.life * 1.6);
      ctx.fillStyle = '#ffb347';
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, 2.5 + p.life * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ship.angle);
    // Thrust flame, flickering.
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 40) * 5 + Math.random() * 4;
      const g = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      g.addColorStop(0, '#ffe08a');
      g.addColorStop(0.5, '#ff9f43');
      g.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a swept dart with twin tail fins, nose to the right (angle 0).
    ctx.globalAlpha = ship.grace > 0 && Math.floor(time * 12) % 2 === 0 ? 0.45 : 1;
    ctx.fillStyle = PALETTE.ship;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-14, -16);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-10, 4);
    ctx.lineTo(-14, 16);
    ctx.lineTo(-8, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shipTrim;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(4, -4);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath();
    ctx.arc(6, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function drawScan(state, cam) {
    const { survey, ship } = state;
    if (survey.ping > 0) {
      ctx.strokeStyle = `rgba(125,255,168,${Math.max(0, 0.7 - survey.ping / 700)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ship.x - cam.x, ship.y - cam.y, survey.ping, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (survey.target !== null && survey.progress > 0) {
      const t = survey.target;
      const x = t.x - cam.x;
      const y = t.y - cam.y;
      ctx.strokeStyle = PALETTE.scan;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, t.radius + 18, -Math.PI / 2, -Math.PI / 2 + survey.progress * Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125,255,168,0.35)';
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(x, y, t.radius + SURVEY_RING, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  const SURVEY_RING = 110;

  function drawNav(state, cam) {
    if (state.nav === null) return;
    const { ship } = state;
    const tx = state.nav.x - cam.x;
    const ty = state.nav.y - cam.y;
    ctx.strokeStyle = 'rgba(127,212,255,0.6)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ship.x - cam.x, ship.y - cam.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(tx, ty, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(state.nav.label, tx + 10, ty - 6);
  }

  function drawHud(state, screen, best, muted, time, cam) {
    const { ship } = state;
    const surveyed = state.sector.places.filter((p) => p.kind !== 'station' && p.surveyed).length;
    const targets = state.sector.places.filter((p) => p.kind !== 'station').length;
    // Top-left: expedition and objective.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 12, 12, 330, 64, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('STARLIGHT SURVEY', 24, 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Survey worlds: ${surveyed}/${targets}  ·  T+${formatClock(state.elapsed)}`, 24, 44);
    const left = Math.max(0, 600 - Math.floor(state.elapsed));
    ctx.fillText(`Mission window: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`, 24, 60);
    // Top-right: resources.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, VIEW.width - 262, 12, 250, 64, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`◈ ${Math.floor(state.credits)} cr`, VIEW.width - 250, 20);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`best ${best}`, VIEW.width - 150, 24);
    bar(ctx, VIEW.width - 250, 42, 226, 12, ship.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(ship.fuel)}%`);
    bar(ctx, VIEW.width - 250, 58, 226, 12, ship.hull / 100, PALETTE.hull, `HULL ${Math.round(ship.hull)}%`);
    // Right: the discovery log.
    const log = state.log.entries;
    const logH = 30 + log.length * 20;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, VIEW.width - 262, 88, 250, Math.max(52, logH), 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('DISCOVERY LOG', VIEW.width - 250, 96);
    ctx.font = '11px system-ui, sans-serif';
    log.forEach((entry, i) => {
      ctx.fillStyle = entry.kind === 'find' ? PALETTE.gold : entry.kind === 'warn' ? PALETTE.red : entry.kind === 'survey' ? PALETTE.green : PALETTE.muted;
      ctx.fillText(fitText(`${entry.stamp}  ${entry.text}`, 226), VIEW.width - 250, 116 + i * 20);
    });
    // Bottom-left: controls.
    ctx.fillStyle = 'rgba(10,16,32,0.7)';
    roundRect(ctx, 12, VIEW.height - 40, 470, 28, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('WASD / arrows thrust  ·  E scan  ·  click a planet to set course  ·  P pause  ·  M mute', 24, VIEW.height - 31);
    if (muted) {
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('MUTED', VIEW.width - 320, VIEW.height - 31);
    }
    drawMinimap(state, cam);
    // Centre messages.
    if (screen === SCREEN_PLAY) {
      if (state.docked !== null) {
        centreNote(`DOCKED AT ${state.docked.name.toUpperCase()} — refuelling & repairs…`, PALETTE.green);
      } else if (ship.fuel <= 0) {
        centreNote('OUT OF FUEL — press SPACE for a rescue tug (30 cr)', PALETTE.red);
      } else if (state.survey.target !== null && state.survey.progress > 0) {
        centreNote(`SURVEYING ${state.survey.target.name.toUpperCase()} — ${Math.round(state.survey.progress * 100)}%`, PALETTE.scan);
      } else if (state.survey.target !== null) {
        centreNote(`In range of ${state.survey.target.name} — hold E to survey`, PALETTE.accent);
      }
    }
  }

  function centreNote(text, color) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 28;
    ctx.fillStyle = 'rgba(5,8,18,0.8)';
    roundRect(ctx, (VIEW.width - w) / 2, 92, w, 30, 8);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, VIEW.width / 2, 108);
  }

  function drawMinimap(state, cam) {
    const mw = 200;
    const mh = 134;
    const x0 = VIEW.width - mw - 12;
    const y0 = VIEW.height - mh - 12;
    const sx = mw / SECTOR.width;
    const sy = mh / SECTOR.height;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x0, y0, mw, mh, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SECTOR MAP', x0 + 8, y0 + 6);
    for (const place of [...state.sector.places, ...state.sector.depots]) {
      ctx.fillStyle = place.kind === 'station' ? '#7fd4ff' : place.surveyed ? PALETTE.green : PALETTE.gold;
      ctx.beginPath();
      ctx.arc(x0 + place.x * sx, y0 + 18 + place.y * (sy - 18 / SECTOR.height), place.kind === 'station' ? 3 : 4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const cache of state.sector.caches) {
      if (!cache.revealed || cache.found) continue;
      ctx.fillStyle = '#ff9f43';
      ctx.fillRect(x0 + cache.x * sx - 2, y0 + 18 + cache.y * (sy - 18 / SECTOR.height) - 2, 4, 4);
    }
    const ship = state.ship;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0 + ship.x * sx, y0 + 18 + ship.y * (sy - 18 / SECTOR.height), 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.strokeRect(x0 + cam.x * sx, y0 + 18 + cam.y * (sy - 18 / SECTOR.height), VIEW.width * sx, VIEW.height * (sy - 18 / SECTOR.height));
  }

  function formatClock(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /** Shorten text with an ellipsis so it fits `maxWidth` at the current font. */
  function fitText(text, maxWidth) {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let lo = 0;
    let hi = text.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (ctx.measureText(text.slice(0, mid) + '…').width <= maxWidth) lo = mid + 1;
      else hi = mid;
    }
    return text.slice(0, Math.max(0, lo - 1)) + '…';
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(3,5,12,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = accent ?? PALETTE.accent;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.fillText(title, VIEW.width / 2, 190);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = PALETTE.text;
    let y = 280;
    for (const line of lines) {
      ctx.fillText(line, VIEW.width / 2, y);
      y += 28;
    }
    return y;
  }

  function draw(state, screen, best, muted, time) {
    stateShip = state.ship;
    const cam = camera(state.ship);
    drawBackground(state, cam, time);
    for (const cache of state.sector.caches) {
      if (!cache.revealed || cache.found) continue;
      const pulse = 0.6 + 0.4 * Math.sin(time * 4);
      ctx.fillStyle = `rgba(255,159,67,${pulse})`;
      ctx.save();
      ctx.translate(cache.x - cam.x, cache.y - cam.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.restore();
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff9f43';
      ctx.fillText('?', cache.x - cam.x, cache.y - cam.y - 24);
    }
    for (const rock of state.sector.asteroids) drawAsteroid(rock, cam);
    for (const place of state.sector.places) {
      if (place.kind === 'station') drawStation(place, cam, time);
      else drawPlanet(place, cam, time);
    }
    for (const depot of state.sector.depots) drawStation(depot, cam, time);
    drawNav(state, cam);
    drawScan(state, cam);
    drawShip(state.ship, cam, time);
    if (screen !== SCREEN_TITLE) drawHud(state, screen, best, muted, time, cam);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3,5,12,0.55)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = PALETTE.accent;
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText('STARLIGHT SURVEY', VIEW.width / 2, 150);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('An expedition to the Kestrel Reach', VIEW.width / 2, 230);
      ctx.fillStyle = PALETTE.text;
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText('Pilot a survey ship across a living sector. Burn fuel to move,', VIEW.width / 2, 300);
      ctx.fillText('scan seven worlds, find what the dark is hiding — and get home.', VIEW.width / 2, 326);
      ctx.fillStyle = PALETTE.green;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.fillText('Press SPACE or click to launch', VIEW.width / 2, 400);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '14px system-ui, sans-serif';
      ctx.fillText('WASD / arrows thrust  ·  E scan  ·  click a planet to set course  ·  P pause  ·  M mute', VIEW.width / 2, 450);
      if (best > 0) {
        ctx.fillStyle = PALETTE.gold;
        ctx.fillText(`Best expedition: ${best}`, VIEW.width / 2, 486);
      }
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The sector waits. Press P or SPACE to keep flying.'], PALETTE.muted);
    } else if (screen === SCREEN_OVER) {
      const reason = state.overReason === 'wrecked'
        ? 'The hull gave out among the rocks.'
        : state.overReason === 'stranded'
          ? 'Out of fuel, out of credits, out of luck.'
          : 'The mission window closed with worlds still uncharted.';
      overlay('EXPEDITION LOST', [
        reason,
        `Worlds surveyed: ${state.surveys}  ·  Caches found: ${state.caches}`,
        `Final score: ${state.score}`,
        'Press SPACE or click to fly again.',
      ], PALETTE.red);
    } else if (screen === SCREEN_VICTORY) {
      const lines = state.victoryReason === 'complete'
        ? ['Every world in the Reach is charted. The Veil gave up its secret.']
        : ['You brought the survey home. The Reach is on the charts now.'];
      overlay('EXPEDITION COMPLETE', [
        ...lines,
        `Credits banked: ${Math.floor(state.credits)}  ·  Surveys: ${state.surveys}  ·  Caches: ${state.caches}`,
        `Time bonus: +${Math.max(0, Math.floor((MISSION_SECONDS - state.elapsed) / 10))}  ·  Final score: ${state.score}`,
        'Press SPACE or click to fly another expedition.',
      ], PALETTE.green);
    }
  }

  return { draw, camera };
}
