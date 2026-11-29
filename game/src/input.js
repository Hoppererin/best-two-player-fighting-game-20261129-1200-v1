// Ashfall Duel — keyboard input.
// Tracks held keys and one-frame "just pressed" edges per player, plus the
// global confirm / pause / mute keys. The game polls this every fixed step;
// the autopilot drives fighter intents directly and never touches this.
import { CONTROLS, CONFIRM_KEYS, PAUSE_KEYS, MUTE_KEYS } from './config.js';

const ACTIONS = ['left', 'right', 'up', 'down', 'light', 'heavy', 'special', 'dash'];

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.anyKey = false;
    this.onKeyDown = (event) => {
      if (event.repeat) return;
      this.held.add(event.code);
      this.pressed.add(event.code);
      this.anyKey = true;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    };
    this.onKeyUp = (event) => {
      this.held.delete(event.code);
    };
    this.onBlur = () => {
      this.held.clear();
    };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  detach() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  // Called once per fixed step, after the world has read the edges.
  endStep() {
    this.pressed.clear();
    this.anyKey = false;
  }

  heldCode(code) {
    return this.held.has(code);
  }

  pressedCode(code) {
    return this.pressed.has(code);
  }

  confirmPressed() {
    return CONFIRM_KEYS.some((code) => this.pressed.has(code));
  }

  pausePressed() {
    return PAUSE_KEYS.some((code) => this.pressed.has(code));
  }

  mutePressed() {
    return MUTE_KEYS.some((code) => this.pressed.has(code));
  }

  // One player's intent for this step: held directions + pressed attacks.
  intent(player) {
    const map = CONTROLS[player];
    const out = {};
    for (const action of ACTIONS) {
      const code = map[action];
      out[action] = action === 'left' || action === 'right' || action === 'up' || action === 'down'
        ? this.held.has(code)
        : this.pressed.has(code);
    }
    return out;
  }

  // Select-screen cycling uses edges too: left/right to change fighter.
  cyclePressed(player) {
    const map = CONTROLS[player];
    if (this.pressed.has(map.left)) return -1;
    if (this.pressed.has(map.right)) return 1;
    return 0;
  }

  lockPressed(player) {
    return this.pressed.has(CONTROLS[player].light);
  }
}

// A plain intent object with every action false — what a passive fighter gets.
export function emptyIntent() {
  return { left: false, right: false, up: false, down: false, light: false, heavy: false, special: false, dash: false };
}
