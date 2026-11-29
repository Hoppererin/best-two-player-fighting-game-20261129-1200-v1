// Ashfall Duel — tuning and constants.
// One source of truth for the arena, the clock, and both fighters' numbers.
// Kira is fast and light; Bram is slow and heavy. Same numbers for every build.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 620;
export const WALL_LEFT = 70;
export const WALL_RIGHT = 1210;
export const STEP = 1 / 60;
export const ROUND_SECONDS = 60;
export const ROUNDS_TO_WIN = 2;
export const MAX_HP = 100;
export const METER_MAX = 100;
export const SPECIAL_COST = 25;
export const GRAVITY = 2600;
export const CHIP_DAMAGE = 1;
export const BLOCKSTUN = 0.22;
export const HITSTUN_PER_DAMAGE = 0.016;

// Meter: the attacker banks all the damage it deals, the defender half of what it takes.
export const METER_GAIN_DEALT = 1.0;
export const METER_GAIN_TAKEN = 0.5;
export const METER_GAIN_BLOCKED = 0.25;

// A move is one table row: damage, reach, and the three beat windows (seconds).
// Startup is the wind-up before the hitbox turns on, active is how long it can
// connect, recovery is the punishable tail after it whiffs or lands.
export const MOVES = {
  light: { damage: 0, range: 0, startup: 0, active: 0, recovery: 0, knockback: 0, hitstop: 0 },
  heavy: { damage: 0, range: 0, startup: 0, active: 0, recovery: 0, knockback: 0, hitstop: 0 },
  special: { damage: 0, range: 0, startup: 0, active: 0, recovery: 0, knockback: 0, hitstop: 0 },
};

export const FIGHTERS = {
  kira: {
    id: 'kira',
    name: 'KIRA',
    title: 'the Ember Blade',
    tagline: 'Fast blade, burning bolt',
    height: 128,
    width: 54,
    crouchHeight: 82,
    speed: 350,
    jumpVel: 920,
    dashSpeed: 980,
    dashTime: 0.13,
    dashCooldown: 0.45,
    color: '#e8442e',
    dark: '#8f1d12',
    trim: '#ffb347',
    skin: '#f2c19b',
    hair: '#2b1210',
    moves: {
      light: { damage: 5, range: 84, startup: 0.10, active: 0.07, recovery: 0.13, knockback: 120, hitstop: 0.05 },
      heavy: { damage: 11, range: 108, startup: 0.20, active: 0.08, recovery: 0.27, knockback: 260, hitstop: 0.09 },
      special: { damage: 8, range: 0, startup: 0.16, active: 0.05, recovery: 0.30, knockback: 200, hitstop: 0.08 },
    },
    // Ember bolt: a chest-high fireball. Crouch under it.
    projectile: { kind: 'bolt', speed: 460, height: 20, yOff: 95, radius: 11, color: '#ff7a2a' },
  },
  bram: {
    id: 'bram',
    name: 'BRAM',
    title: 'the Stone Bulwark',
    tagline: 'Slow fists, shaking ground',
    height: 142,
    width: 66,
    crouchHeight: 92,
    speed: 265,
    jumpVel: 820,
    dashSpeed: 760,
    dashTime: 0.14,
    dashCooldown: 0.55,
    color: '#1f8a7a',
    dark: '#0d4a40',
    trim: '#9fd8c9',
    skin: '#d9a06f',
    hair: '#241a12',
    moves: {
      light: { damage: 7, range: 92, startup: 0.12, active: 0.08, recovery: 0.17, knockback: 150, hitstop: 0.06 },
      heavy: { damage: 15, range: 124, startup: 0.28, active: 0.10, recovery: 0.38, knockback: 340, hitstop: 0.11 },
      special: { damage: 10, range: 0, startup: 0.22, active: 0.05, recovery: 0.34, knockback: 300, hitstop: 0.10 },
    },
    // Ground shockwave: rides the floor. Jump it or block it.
    projectile: { kind: 'wave', speed: 330, height: 26, yOff: 13, radius: 13, color: '#7fe0c8' },
  },
};

// Keyboard map. P1 on the left hand, P2 on arrows + punctuation.
export const CONTROLS = {
  p1: {
    left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
    light: 'KeyF', heavy: 'KeyG', special: 'KeyH', dash: 'ShiftLeft',
  },
  p2: {
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
    light: 'Comma', heavy: 'Period', special: 'Slash', dash: 'ShiftRight',
  },
};

export const CONFIRM_KEYS = ['Enter', 'Space'];
export const PAUSE_KEYS = ['KeyP', 'Escape'];
export const MUTE_KEYS = ['KeyM'];

export function fighterDef(id) {
  return FIGHTERS[id] ?? FIGHTERS.kira;
}

export function moveDef(fighterId, kind) {
  return fighterDef(fighterId).moves[kind];
}
