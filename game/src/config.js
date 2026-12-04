// Every tuning number, colour and place name in one place. The playfield is a fixed
// 1280x720 logical view into a 3600x2400 sector; the renderer scales the view to the
// window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const SECTOR = { width: 3600, height: 2400 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How long an expedition may run before the mission clock calls it, in seconds. */
export const MISSION_SECONDS = 600;

export const SHIP = {
  radius: 14,
  /** Acceleration while thrusting, px per second squared. */
  thrust: 260,
  /** Top speed; drift past it only decays, it is never clamped hard. */
  maxSpeed: 430,
  /** Space is nearly frictionless: velocity keeps 88% a second without thrust. */
  drag: 0.12,
  /** Hull damage when an asteroid is hit head-on. */
  asteroidDamage: 10,
  /** Fuel burned per second at full thrust. */
  fuelBurn: 1.6,
  /** Fuel burned per second while the scanner runs. */
  scanBurn: 1.0,
};

export const FUEL = { max: 100, start: 100 };
export const HULL = { max: 100, start: 100 };

/** Surveying: hold the scanner inside a planet's survey ring until the sweep finishes. */
export const SURVEY = {
  /** Extra reach beyond a planet's own radius, in px. */
  ring: 110,
  /** Seconds of scanning to complete a survey. */
  seconds: 2.2,
  /** How far a scan ping reaches when it looks for hidden caches, in px. */
  pingRange: 460,
};

/** A station refuels and repairs while the ship rests beside it, slowly and cheaply. */
export const STATION = {
  dockRange: 110,
  dockSpeed: 40,
  fuelPerSecond: 22,
  repairPerSecond: 8,
  /** Credits per unit of fuel or hull restored. */
  pricePerUnit: 0.5,
};

/** Drifting rocks: how many, how big, how fast, and how close to a planet they may spawn. */
export const ASTEROIDS = { count: 46, minRadius: 10, maxRadius: 30, maxSpeed: 26, clearOfPlanet: 220 };

/** The sector's places, in the order the expedition is meant to reach them: the further
 *  out, the richer the survey. Positions are anchors; the sector generator jitters them
 *  a little per seed so every seed's map is its own. */
export const PLACES = [
  { key: 'kestrel', name: 'Kestrel Gate', kind: 'station', x: 320, y: 360, radius: 34, yield: 0, blurb: 'Home station. Dock here to refuel and repair.' },
  { key: 'tessell', name: 'Tessell', kind: 'ice', x: 900, y: 520, radius: 46, yield: 45, blurb: 'A frozen ocean world. Cryo-vents glow under the ice.' },
  { key: 'ember', name: 'Ember', kind: 'lava', x: 1500, y: 900, radius: 52, yield: 60, blurb: 'A young lava world. Rivers of melt cut the dark side.' },
  { key: 'verdant', name: 'Verdant', kind: 'ocean', x: 2100, y: 420, radius: 58, yield: 70, blurb: 'Blue seas and storm swirls. Biosigns in the shallows.' },
  { key: 'pale', name: 'Pale', kind: 'barren', x: 900, y: 1520, radius: 40, yield: 50, blurb: 'A cratered rock. Old impact glass, rich in metals.' },
  { key: 'goliath', name: 'Goliath', kind: 'giant', x: 2700, y: 1200, radius: 96, yield: 90, blurb: 'A ringed gas giant. Its moons hide helium-3 pockets.' },
  { key: 'mirage', name: 'Mirage', kind: 'desert', x: 1800, y: 1820, radius: 50, yield: 65, blurb: 'Dune seas under a thin sky. Something glints below.' },
  { key: 'veil', name: 'The Veil', kind: 'artifact', x: 3200, y: 600, radius: 44, yield: 200, blurb: 'A silent structure older than the Reach. The prize.' },
];

export const DEPOTS = [
  { key: 'depot-a', name: 'Depot A', kind: 'station', x: 1250, y: 1250, radius: 30, yield: 0, blurb: 'Fuel depot. Dock to refuel and repair.' },
  { key: 'depot-b', name: 'Depot B', kind: 'station', x: 2600, y: 1920, radius: 30, yield: 0, blurb: 'Fuel depot. Dock to refuel and repair.' },
];

/** Hidden caches the scanner can find: a name, a hint the log shows when one pings, a reward. */
export const CACHE_TYPES = [
  { name: 'Derelict freighter', hint: 'a derelict freighter, cargo intact', fuel: 0, credits: 80 },
  { name: 'Ice cache', hint: 'a buried ice cache, ready to refine', fuel: 40, credits: 30 },
  { name: 'Signal buoy', hint: 'an old signal buoy, still transmitting', fuel: 0, credits: 60 },
];

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: 'rgba(120, 170, 255, 0.35)',
  text: '#e8eefc',
  muted: '#93a3c4',
  accent: '#7fd4ff',
  gold: '#ffd166',
  green: '#7dffa8',
  red: '#ff6b6b',
  fuel: '#ffb347',
  hull: '#7dffa8',
  ship: '#dfe9ff',
  shipTrim: '#ff9f43',
  scan: '#7dffa8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best expedition score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
