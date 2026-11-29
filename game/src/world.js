// Ashfall Duel — the match itself: rounds, timer, collisions, projectiles,
// hit-stop, screen shake, particles, and the autopilot that fights the
// screenshot bouts. A Duel is built with `new Duel(...)` and handed around
// as the object itself — never spread-copied, so its methods always see
// the live state.
import {
  STEP, GROUND_Y, ROUND_SECONDS, ROUNDS_TO_WIN, MAX_HP, SPECIAL_COST,
  VIEW_W, fighterDef, moveDef,
} from './config.js';
import { Fighter } from './fighter.js';
import { makeRng, range, chance, pick } from './random.js';
import { emptyIntent } from './input.js';

const INTRO_TIME = 0.9;
const FIGHT_BANNER_TIME = 0.55;
const ROUND_END_TIME = 1.7;
const MATCH_END_TIME = 3.2;

export class Duel {
  constructor(sound, seed = 7) {
    this.sound = sound;
    this.rng = makeRng(seed);
    this.p1 = null;
    this.p2 = null;
    this.round = 1;
    this.phase = 'intro'; // intro | fight | roundEnd | matchEnd
    this.phaseTime = 0;
    this.timer = ROUND_SECONDS;
    this.announce = '';
    this.announceSub = '';
    this.announceTime = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.time = 0;
    this.projectiles = [];
    this.particles = [];
    this.floaters = [];
    this.embers = [];
    this.roundWinner = null;
    this.matchWinner = null;
    this.drawn = false;
    this.hitsLanded = 0;
    this.firstHitAt = -1;
    this.firstHitGrounded = false;
    this.autopilot = { p1: false, p2: false };
    this.passive = { p1: false, p2: false };
    this.fightStartedAt = -1;
    for (let i = 0; i < 20; i += 1) {
      this.embers.push({
        x: range(this.rng, 0, VIEW_W),
        y: range(this.rng, 60, 640),
        size: range(this.rng, 1.5, 4.5),
        speed: range(this.rng, 8, 30),
        drift: range(this.rng, -14, 14),
        phase: range(this.rng, 0, Math.PI * 2),
      });
    }
  }

  startMatch(p1Id, p2Id) {
    this.p1 = new Fighter(p1Id, 'p1', 420);
    this.p2 = new Fighter(p2Id, 'p2', 860);
    this.round = 1;
    this.hitsLanded = 0;
    this.firstHitAt = -1;
    this.firstHitGrounded = false;
    this.matchWinner = null;
    this.drawn = false;
    this.beginRound();
  }

  beginRound() {
    this.p1.resetRound(420, 1);
    this.p2.resetRound(860, -1);
    this.projectiles = [];
    this.floaters = [];
    this.timer = ROUND_SECONDS;
    this.phase = 'intro';
    this.phaseTime = 0;
    this.roundWinner = null;
    this.drawn = false;
    this.announce = `ROUND ${this.round}`;
    this.announceSub = `${this.p1.def.name}  vs  ${this.p2.def.name}`;
    this.announceTime = INTRO_TIME;
    this.sound.bell(1);
  }

  get fighting() {
    return this.phase === 'fight';
  }

  // ---- effects ----------------------------------------------------------

  addShake(amount) {
    this.shake = Math.min(14, this.shake + amount);
  }

  spawnSparks(x, y, color, count, speed = 320) {
    for (let i = 0; i < count; i += 1) {
      const angle = this.rng() * Math.PI * 2;
      const vel = range(this.rng, speed * 0.4, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * vel,
        vy: Math.sin(angle) * vel - 60,
        life: range(this.rng, 0.18, 0.4),
        maxLife: 0.4,
        color,
        size: range(this.rng, 2, 4.5),
        gravity: 500,
      });
    }
  }

  spawnDust(x, y) {
    for (let i = 0; i < 8; i += 1) {
      this.particles.push({
        x: x + range(this.rng, -18, 18),
        y: y - range(this.rng, 0, 6),
        vx: range(this.rng, -90, 90),
        vy: range(this.rng, -70, -10),
        life: range(this.rng, 0.25, 0.5),
        maxLife: 0.5,
        color: '#b09a7a',
        size: range(this.rng, 3, 6),
        gravity: 160,
      });
    }
  }

  spawnBurst(x, y) {
    this.spawnSparks(x, y, '#ffd76a', 22, 420);
    this.spawnSparks(x, y, '#ff7a2a', 14, 300);
    this.spawnSparks(x, y, '#7fe0c8', 10, 260);
  }

  addFloater(x, y, text, color) {
    this.floaters.push({ x, y, text, color, life: 0.8, maxLife: 0.8 });
  }

  spawnProjectile(fighter) {
    const proj = fighter.def.projectile;
    const dir = fighter.facing;
    const startX = fighter.x + dir * (fighter.def.width / 2 + 14);
    const startY = GROUND_Y - proj.yOff;
    this.projectiles.push({
      owner: fighter.side,
      kind: proj.kind,
      x: startX,
      y: startY,
      vx: dir * proj.speed,
      damage: moveDef(fighter.id, 'special').damage,
      radius: proj.radius,
      height: proj.height,
      color: proj.color,
      alive: true,
    });
    this.addShake(2);
  }

  // ---- autopilot --------------------------------------------------------

  // A readable, beatable brain: walk in, strike in range, block sometimes,
  // duck a bolt, jump a wave, spend meter when it has it.
  autopilotIntent(fighter, opponent) {
    if (this.passive[fighter.side]) return emptyIntent();
    const intent = emptyIntent();
    if (fighter.state === 'hit' || fighter.state === 'blockstun' || fighter.state === 'ko') return intent;
    const dx = opponent.x - fighter.x;
    const adx = Math.abs(dx);
    const dir = dx > 0 ? 1 : -1;
    const toward = dir === 1 ? 'right' : 'left';
    const away = dir === 1 ? 'left' : 'right';

    // Incoming projectile: duck the bolt, jump the wave.
    for (const p of this.projectiles) {
      if (p.owner === fighter.side || !p.alive) continue;
      const incoming = (p.vx > 0 && p.x < fighter.x) || (p.vx < 0 && p.x > fighter.x);
      const dist = Math.abs(p.x - fighter.x);
      if (incoming && dist < 240) {
        if (p.kind === 'bolt' && chance(this.rng, 0.7)) {
          intent.down = true;
          return intent;
        }
        if (p.kind === 'wave' && fighter.onGround && chance(this.rng, 0.65)) {
          intent.up = true;
          return intent;
        }
      }
    }

    // Opponent winding up close: block sometimes, dash away rarely.
    if (opponent.state === 'attack' && adx < 170 && chance(this.rng, 0.35)) {
      intent[away] = true;
      return intent;
    }

    if (adx > 150) {
      intent[toward] = true;
      if (adx > 420 && fighter.dashCooldown <= 0 && chance(this.rng, 0.03)) intent.dash = true;
      if (adx > 220 && adx < 360 && fighter.onGround && chance(this.rng, 0.012)) intent.up = true;
      return intent;
    }

    // In range: strike. Heavies are slower, so they come out less often.
    const roll = this.rng();
    if (fighter.meter >= SPECIAL_COST && chance(this.rng, 0.3)) intent.special = true;
    else if (roll < 0.55) intent.light = true;
    else if (roll < 0.75) intent.heavy = true;
    else if (chance(this.rng, 0.3)) intent[away] = true; // breathe, bait, reset
    return intent;
  }

  // ---- combat -----------------------------------------------------------

  boxesOverlap(a, b) {
    return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  }

  resolveMelee(attacker, defender) {
    const box = attacker.attackBox();
    if (!box || attacker.attackConnected) return;
    if (!this.boxesOverlap(box, defender.bodyBox())) return;
    attacker.attackConnected = true;
    const move = moveDef(attacker.id, attacker.attackKind);
    this.applyHit(attacker, defender, move, attacker.attackKind);
  }

  applyHit(attacker, defender, move, kind) {
    const blocked = defender.isBlocking && defender.onGround;
    const fromX = attacker.x;
    if (blocked) {
      defender.takeBlock(move.damage, move.knockback, fromX);
      defender.onDamaged(move, true);
      attacker.onAttackLanded(move, true);
      this.spawnSparks(defender.x - defender.facing * defender.def.width / 2, defender.y - defender.height * 0.6, '#9fd8ff', 10, 260);
      this.addFloater(defender.x, defender.y - defender.height - 14, 'BLOCK', '#9fd8ff');
      this.sound.block();
      this.hitstop = Math.max(this.hitstop, 0.03);
      this.addShake(2);
    } else {
      defender.takeHit(move.damage, move.knockback, fromX);
      defender.onDamaged(move, false);
      attacker.onAttackLanded(move, false);
      this.hitsLanded += 1;
      if (this.firstHitAt < 0) this.firstHitAt = this.time;
      if (attacker.onGround && defender.onGround) this.firstHitGrounded = true;
      const hx = defender.x - defender.facing * defender.def.width / 2;
      const hy = defender.y - defender.height * 0.62;
      this.spawnSparks(hx, hy, '#ffd76a', 12, 380);
      this.spawnSparks(hx, hy, '#ff5a2a', 6, 260);
      this.addFloater(defender.x, defender.y - defender.height - 14, `-${move.damage}`, '#ffd76a');
      this.sound.hit(kind);
      this.hitstop = Math.max(this.hitstop, move.hitstop);
      this.addShake(kind === 'heavy' ? 7 : 4);
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.x += p.vx * dt;
      // A spark trail so the bolt and the wave read at a glance.
      if (chance(this.rng, 0.6)) {
        this.particles.push({
          x: p.x - Math.sign(p.vx) * p.radius,
          y: p.y + range(this.rng, -p.height / 2, p.height / 2),
          vx: range(this.rng, -30, 30),
          vy: range(this.rng, -40, 10),
          life: 0.25,
          maxLife: 0.25,
          color: p.color,
          size: range(this.rng, 2, 3.5),
          gravity: 0,
        });
      }
      if (p.x < 60 || p.x > 1220) {
        p.alive = false;
        this.spawnSparks(p.x, p.y, p.color, 6, 180);
      }
    }
    // Projectiles cancel each other on contact.
    for (let i = 0; i < this.projectiles.length; i += 1) {
      const a = this.projectiles[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.projectiles.length; j += 1) {
        const b = this.projectiles[j];
        if (!b.alive || b.owner === a.owner) continue;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        if (dx * dx + dy * dy < (a.radius + b.radius) * (a.radius + b.radius)) {
          a.alive = false;
          b.alive = false;
          this.spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2);
          this.sound.block();
        }
      }
    }
    // Projectiles vs fighters.
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      const target = p.owner === 'p1' ? this.p2 : this.p1;
      const box = target.bodyBox();
      const withinX = p.x + p.radius > box.x0 && p.x - p.radius < box.x1;
      const withinY = p.y + p.radius > box.y0 && p.y - p.radius < box.y1;
      if (withinX && withinY) {
        p.alive = false;
        const move = moveDef(p.owner === 'p1' ? this.p1.id : this.p2.id, 'special');
        const attacker = p.owner === 'p1' ? this.p1 : this.p2;
        this.applyHit(attacker, target, move, 'special');
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  updateParticles(dt) {
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 42 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
    for (const e of this.embers) {
      e.y -= e.speed * dt;
      e.x += e.drift * dt + Math.sin(this.time * 0.8 + e.phase) * 12 * dt;
      if (e.y < 40) {
        e.y = 640;
        e.x = range(this.rng, 0, VIEW_W);
      }
      if (e.x < -10) e.x = VIEW_W + 10;
      if (e.x > VIEW_W + 10) e.x = -10;
    }
  }

  // Keep the fighters from walking through each other.
  separateFighters() {
    const a = this.p1;
    const b = this.p2;
    const minGap = (a.def.width + b.def.width) / 2 + 4;
    const gap = b.x - a.x;
    if (Math.abs(gap) < minGap) {
      const push = (minGap - Math.abs(gap)) / 2;
      const dir = gap >= 0 ? 1 : -1;
      a.x -= dir * push;
      b.x += dir * push;
      a.clampToWalls();
      b.clampToWalls();
    }
  }

  checkRoundEnd() {
    const p1Dead = this.p1.hp <= 0;
    const p2Dead = this.p2.hp <= 0;
    if (p1Dead && p2Dead) {
      this.endRound(null, true);
      return true;
    }
    if (p1Dead) {
      this.endRound(this.p2, false);
      return true;
    }
    if (p2Dead) {
      this.endRound(this.p1, false);
      return true;
    }
    return false;
  }

  endRound(winner, drawn) {
    this.phase = 'roundEnd';
    this.phaseTime = 0;
    this.drawn = drawn;
    this.roundWinner = winner;
    if (drawn) {
      this.announce = 'DRAW';
      this.announceSub = 'Round replayed — no point scored';
      this.announceTime = ROUND_END_TIME;
    } else {
      winner.roundsWon += 1;
      const loser = winner === this.p1 ? this.p2 : this.p1;
      loser.state = 'ko';
      winner.state = 'win';
      winner.winTime = 0;
      this.announce = this.timer <= 0 ? 'TIME!' : 'K.O.!';
      this.announceSub = `${winner.def.name} takes round ${this.round}`;
      this.announceTime = ROUND_END_TIME;
      this.sound.ko();
      this.addShake(10);
      if (winner.roundsWon >= ROUNDS_TO_WIN) {
        this.matchWinner = winner;
      }
    }
  }

  // One fixed step. `intents` carries { p1, p2 } keyboard intents; autopilot
  // overrides whichever side asked for it. Returns nothing.
  step(dt, intents) {
    this.time += dt;
    if (this.announceTime > 0) this.announceTime -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 34);
    this.updateParticles(dt);

    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return;
    }

    if (this.phase === 'intro') {
      this.phaseTime += dt;
      if (this.phaseTime >= INTRO_TIME + FIGHT_BANNER_TIME) {
        this.phase = 'fight';
        this.phaseTime = 0;
        this.announce = 'FIGHT!';
        this.announceTime = 0.6;
        this.fightStartedAt = this.time;
      } else if (this.phaseTime >= INTRO_TIME && this.announce !== 'FIGHT!') {
        this.announce = 'FIGHT!';
        this.announceTime = FIGHT_BANNER_TIME;
      }
      // Idle bounce on the spot while the banner shows.
      this.p1.update(dt, emptyIntent(), this.p2, this);
      this.p2.update(dt, emptyIntent(), this.p1, this);
      return;
    }

    if (this.phase === 'fight') {
      this.phaseTime += dt;
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer = 0;
        if (this.p1.hp === this.p2.hp) {
          this.endRound(null, true);
        } else {
          this.endRound(this.p1.hp > this.p2.hp ? this.p1 : this.p2, false);
        }
        return;
      }
      const i1 = this.autopilot.p1 ? this.autopilotIntent(this.p1, this.p2) : intents.p1;
      const i2 = this.autopilot.p2 ? this.autopilotIntent(this.p2, this.p1) : intents.p2;
      this.p1.update(dt, i1, this.p2, this);
      this.p2.update(dt, i2, this.p1, this);
      this.separateFighters();
      this.p1.clampToWalls();
      this.p2.clampToWalls();
      this.resolveMelee(this.p1, this.p2);
      this.resolveMelee(this.p2, this.p1);
      this.updateProjectiles(dt);
      this.checkRoundEnd();
      return;
    }

    if (this.phase === 'roundEnd') {
      this.phaseTime += dt;
      // Loser stays down, winner celebrates.
      this.p1.update(dt, emptyIntent(), this.p2, this);
      this.p2.update(dt, emptyIntent(), this.p1, this);
      if (this.phaseTime >= ROUND_END_TIME) {
        if (this.matchWinner) {
          this.phase = 'matchEnd';
          this.phaseTime = 0;
          this.announce = `${this.matchWinner.def.name} WINS!`;
          this.announceSub = this.matchWinner.roundsWon === 2
            ? `${this.matchWinner.def.name} takes the match ${this.matchWinner.roundsWon}–${this.matchWinner === this.p1 ? this.p2.roundsWon : this.p1.roundsWon}`
            : '';
          this.announceTime = MATCH_END_TIME;
          this.sound.bell(3);
        } else {
          if (!this.drawn) this.round += 1;
          this.beginRound();
        }
      }
      return;
    }

    if (this.phase === 'matchEnd') {
      this.phaseTime += dt;
      this.p1.update(dt, emptyIntent(), this.p2, this);
      this.p2.update(dt, emptyIntent(), this.p1, this);
    }
  }
}
