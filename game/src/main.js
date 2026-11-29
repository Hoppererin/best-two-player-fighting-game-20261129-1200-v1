// Ashfall Duel — bootstrap and game loop.
// Screens: title -> fighter select -> fight (pause, match end).
// Fixed-step simulation (1/60 s) with an accumulator; rendering every frame.
// Shot mode (?shot=title|fight|clash|ko&seed=7) stages one frozen frame and
// sets window.__shotReady instead of running the live loop.
import { STEP, VIEW_W, VIEW_H, fighterDef } from './config.js';
import { Keyboard, emptyIntent } from './input.js';
import { SoundBank } from './audio.js';
import { Duel } from './world.js';
import { Renderer } from './render.js';
import { runShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '7', 10) || 7;

const sound = new SoundBank();
const keyboard = new Keyboard();
keyboard.attach();
const duel = new Duel(sound, seed);
const renderer = new Renderer(canvas);

let screen = 'title'; // title | select | fight
let paused = false;
let muted = false;
let time = 0;
let lastStatus = '';

const selection = {
  p1: { id: 'kira', locked: false },
  p2: { id: 'bram', locked: false },
};

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

function toTitle() {
  screen = 'title';
  paused = false;
  selection.p1 = { id: 'kira', locked: false };
  selection.p2 = { id: 'bram', locked: false };
  duel.startMatch('kira', 'bram');
  duel.phase = 'title';
  duel.announce = '';
  duel.announceTime = 0;
  setStatus('Ashfall Duel — press Enter to fight');
}

function toSelect() {
  screen = 'select';
  selection.p1 = { id: 'kira', locked: false };
  selection.p2 = { id: 'bram', locked: false };
  duel.phase = 'title';
  setStatus('Choose your fighter');
}

function cycleSelection(sel, dir) {
  const order = ['kira', 'bram'];
  const idx = order.indexOf(sel.id);
  sel.id = order[(idx + dir + order.length) % order.length];
  sound.ui();
}

function maybeStartFight() {
  if (!selection.p1.locked || !selection.p2.locked) return;
  duel.startMatch(selection.p1.id, selection.p2.id);
  screen = 'fight';
  paused = false;
  setStatus(`Round 1 — ${duel.p1.def.name} vs ${duel.p2.def.name}`);
}

function confirmPressed() {
  if (screen === 'title') {
    sound.ensure();
    sound.startTheme();
    sound.select();
    toSelect();
  } else if (screen === 'select') {
    sound.ensure();
    if (!selection.p1.locked) {
      selection.p1.locked = true;
      sound.select();
    } else if (!selection.p2.locked) {
      selection.p2.locked = true;
      sound.select();
    }
    maybeStartFight();
  } else if (screen === 'fight' && duel.phase === 'matchEnd') {
    sound.ensure();
    sound.select();
    duel.startMatch(selection.p1.id, selection.p2.id);
    setStatus(`Round 1 — ${duel.p1.def.name} vs ${duel.p2.def.name}`);
  }
}

function toggleMute() {
  muted = !muted;
  sound.setMuted(muted);
}

canvas.addEventListener('click', () => {
  sound.ensure();
  sound.startTheme();
  confirmPressed();
});

// ---- live loop -----------------------------------------------------------

let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  time += dt;

  if (keyboard.mutePressed()) toggleMute();

  if (screen === 'title') {
    if (keyboard.confirmPressed()) confirmPressed();
    acc += dt;
    while (acc >= STEP) {
      duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
      acc -= STEP;
    }
    setStatus('Ashfall Duel — press Enter to fight');
  } else if (screen === 'select') {
    if (keyboard.confirmPressed()) confirmPressed();
    const d1 = keyboard.cyclePressed('p1');
    if (d1 !== 0 && !selection.p1.locked) cycleSelection(selection.p1, d1);
    const d2 = keyboard.cyclePressed('p2');
    if (d2 !== 0 && !selection.p2.locked) cycleSelection(selection.p2, d2);
    if (keyboard.lockPressed('p1') && !selection.p1.locked) {
      selection.p1.locked = true;
      sound.select();
    }
    if (keyboard.lockPressed('p2') && !selection.p2.locked) {
      selection.p2.locked = true;
      sound.select();
    }
    maybeStartFight();
    acc += dt;
    while (acc >= STEP) {
      duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
      acc -= STEP;
    }
    setStatus(selection.p1.locked && selection.p2.locked ? 'Fight!' : 'Choose your fighter');
  } else {
    if (keyboard.pausePressed()) {
      if (duel.phase === 'matchEnd') {
        toTitle();
      } else {
        paused = !paused;
        sound.ui();
      }
    }
    if (!paused) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 5) {
        duel.step(STEP, { p1: keyboard.intent('p1'), p2: keyboard.intent('p2') });
        acc -= STEP;
        guard += 1;
      }
      if (guard === 5) acc = 0;
    }
    if (duel.phase === 'matchEnd') {
      if (keyboard.confirmPressed()) confirmPressed();
      const w = duel.matchWinner;
      setStatus(`${w.def.name} wins the match — Enter for rematch, Esc for title`);
    } else if (paused) {
      setStatus('Paused');
    } else if (duel.phase === 'intro') {
      setStatus(`Round ${duel.round} — ${duel.p1.def.name} vs ${duel.p2.def.name}`);
    } else if (duel.phase === 'fight') {
      setStatus(`Round ${duel.round} — Fight!`);
    } else if (duel.phase === 'roundEnd') {
      setStatus(duel.drawn ? 'Draw — round replayed' : `${duel.roundWinner.def.name} takes round ${duel.round}`);
    }
  }

  renderer.draw({ duel, screen, selection: { p1: { def: fighterDef(selection.p1.id), locked: selection.p1.locked }, p2: { def: fighterDef(selection.p2.id), locked: selection.p2.locked } }, paused, time });
  keyboard.endStep();
  requestAnimationFrame(frame);
}

// ---- boot ----------------------------------------------------------------

if (shotName) {
  // Screenshot mode: stage one frozen frame, render it, signal readiness.
  // No audio, no live loop, no input.
  screen = shotName === 'title' ? 'title' : 'fight';
  runShot(duel, shotName);
  if (shotName === 'title') duel.phase = 'title';
  time = duel.time;
  renderer.draw({
    duel,
    screen,
    selection: {
      p1: { def: fighterDef('kira'), locked: false },
      p2: { def: fighterDef('bram'), locked: false },
    },
    paused: false,
    time,
  });
  window.__shotReady = true;
} else {
  toTitle();
  requestAnimationFrame(frame);
}
