// Ashfall Duel — screenshot staging (?shot=title|fight|clash|ko&seed=7).
// Each shot drives the duel forward in fixed steps until the framed moment,
// then freezes it. Seeded, so the same seed always stages the same frame.
// The page sets window.__shotReady when the frame is ready to capture.
import { STEP } from './config.js';
import { emptyIntent } from './input.js';

const MAX_STEPS = 60 * 240;

function runSteps(duel, count) {
  for (let i = 0; i < count; i += 1) {
    duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
  }
}

// Title: two seconds of idle — embers drifting, torches flickering,
// both fighters breathing under the title.
function stageTitle(duel) {
  duel.phase = 'title';
  runSteps(duel, 120);
}

// Fight: autopilot vs autopilot until the first clean GROUNDED blow lands
// (a jump-in hit would leave the fighters far apart in the frame),
// plus 0.08 s so the attacker is still extended, the defender still
// recoiling, and the hit sparks at their brightest — and the FIGHT!
// banner has cleared the frame. The wait is capped at 20 s of round 1:
// a grounded hit lands within seconds, and the shot must never drift
// into a later round.
function stageFight(duel) {
  duel.autopilot = { p1: true, p2: true };
  let steps = 0;
  while (duel.phase !== 'fight' && steps < MAX_STEPS) {
    duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
    steps += 1;
  }
  const waitCap = steps + 60 * 20;
  while (!duel.firstHitGrounded && steps < waitCap) {
    duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
    steps += 1;
  }
  runSteps(duel, 5);
}

// Clash: four seconds of open fighting, then a reset — both fighters apart
// at full health and full meter — both specials fired at once, plus 0.45 s
// so the ember bolt and the ground shockwave are mid-flight, closing in.
function stageClash(duel) {
  duel.autopilot = { p1: true, p2: true };
  let steps = 0;
  while (duel.phase !== 'fight' && steps < MAX_STEPS) {
    duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
    steps += 1;
  }
  const fightStart = duel.time;
  while (duel.time - fightStart < 4 && steps < MAX_STEPS) {
    duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
    steps += 1;
  }
  duel.p1.resetRound(460, 1);
  duel.p2.resetRound(820, -1);
  duel.p1.meter = 100;
  duel.p2.meter = 100;
  duel.projectiles = [];
  duel.floaters = [];
  duel.particles = [];
  duel.phase = 'fight';
  duel.phaseTime = 0;
  duel.timer = 60;
  duel.announce = '';
  duel.announceTime = 0;
  duel.p1.startAttack('special');
  duel.p2.startAttack('special');
  runSteps(duel, 27);
}

// K.O.: autopilot vs a passive fighter until the knockout lands,
// plus 0.35 s — the K.O.! banner stays, the loser is down, stars circling.
function stageKo(duel) {
  duel.autopilot = { p1: true, p2: false };
  duel.passive = { p1: false, p2: true };
  let steps = 0;
  while (duel.phase !== 'roundEnd' && steps < MAX_STEPS) {
    duel.step(STEP, { p1: emptyIntent(), p2: emptyIntent() });
    steps += 1;
  }
  runSteps(duel, 21);
}

export function runShot(duel, name) {
  duel.startMatch('kira', 'bram');
  if (name === 'title') stageTitle(duel);
  else if (name === 'fight') stageFight(duel);
  else if (name === 'clash') stageClash(duel);
  else if (name === 'ko') stageKo(duel);
  else stageTitle(duel);
}
