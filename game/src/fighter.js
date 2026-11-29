// Ashfall Duel — one fighter: physics, state machine, and attacks.
// The world owns the match (rounds, timer, collisions); a fighter owns only
// itself: where it stands, what it is doing, and how much it hurts.
import {
  GRAVITY, GROUND_Y, WALL_LEFT, WALL_RIGHT, MAX_HP, METER_MAX, SPECIAL_COST,
  BLOCKSTUN, HITSTUN_PER_DAMAGE, METER_GAIN_DEALT, METER_GAIN_TAKEN,
  METER_GAIN_BLOCKED, CHIP_DAMAGE, fighterDef, moveDef,
} from './config.js';

export class Fighter {
  constructor(id, side, x) {
    this.id = id;
    this.def = fighterDef(id);
    this.side = side; // 'p1' | 'p2'
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = side === 'p1' ? 1 : -1;
    this.hp = MAX_HP;
    this.meter = 0;
    this.roundsWon = 0;
    this.state = 'idle';
    this.stateTime = 0;
    this.attackKind = null;
    this.attackTime = 0;
    this.attackConnected = false;
    this.projectileSpawned = false;
    this.stunTime = 0;
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.crouching = false;
    this.koAngle = 0;
    this.winTime = 0;
    this.walkCycle = 0;
  }

  get height() {
    return this.crouching ? this.def.crouchHeight : this.def.height;
  }

  get onGround() {
    return this.y >= GROUND_Y - 0.001;
  }

  get busy() {
    return this.state === 'attack' || this.state === 'hit' || this.state === 'blockstun' || this.state === 'ko' || this.state === 'win';
  }

  get isBlocking() {
    return this.state === 'block';
  }

  // Body box in world coordinates: { x0, y0, x1, y1 }, y0 is the top.
  bodyBox() {
    const half = this.def.width / 2;
    return { x0: this.x - half, y0: this.y - this.height, x1: this.x + half, y1: this.y };
  }

  // Melee reach box while an attack is in its active window, else null.
  attackBox() {
    if (this.state !== 'attack' || !this.attackKind) return null;
    const move = moveDef(this.id, this.attackKind);
    if (this.attackKind === 'special') return null; // specials throw a projectile
    if (this.attackTime < move.startup || this.attackTime > move.startup + move.active) return null;
    const front = this.x + (this.facing * this.def.width) / 2;
    const reach = move.range;
    const top = this.y - this.height + 18;
    return {
      x0: Math.min(front, front + this.facing * reach),
      x1: Math.max(front, front + this.facing * reach),
      y0: top,
      y1: this.y - 6,
    };
  }

  resetRound(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = MAX_HP;
    this.meter = 0;
    this.state = 'idle';
    this.stateTime = 0;
    this.attackKind = null;
    this.attackTime = 0;
    this.attackConnected = false;
    this.projectileSpawned = false;
    this.stunTime = 0;
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.crouching = false;
    this.koAngle = 0;
    this.winTime = 0;
  }

  gainMeter(amount) {
    this.meter = Math.max(0, Math.min(METER_MAX, this.meter + amount));
  }

  canAct() {
    return !this.busy && this.onGround !== false;
  }

  startAttack(kind) {
    if (this.state === 'ko' || this.state === 'win') return false;
    if (kind === 'special' && this.meter < SPECIAL_COST) return false;
    if (this.state === 'attack' || this.state === 'hit' || this.state === 'blockstun') return false;
    if (!this.onGround && kind === 'special') return false;
    if (kind === 'special') this.meter -= SPECIAL_COST;
    this.state = 'attack';
    this.stateTime = 0;
    this.attackKind = kind;
    this.attackTime = 0;
    this.attackConnected = false;
    this.projectileSpawned = false;
    this.crouching = false;
    this.vx = 0;
    return true;
  }

  startDash() {
    if (this.state === 'ko' || this.state === 'win' || this.state === 'hit' || this.state === 'blockstun') return false;
    if (this.dashCooldown > 0 || !this.onGround) return false;
    this.state = 'dash';
    this.stateTime = 0;
    this.dashTime = this.def.dashTime;
    this.dashCooldown = this.def.dashCooldown + this.def.dashTime;
    this.vx = this.facing * this.def.dashSpeed;
    return true;
  }

  // A clean hit: damage, hitstun scaled by damage, knockback away from the attacker.
  takeHit(damage, knockback, fromX) {
    if (this.state === 'ko') return;
    this.hp = Math.max(0, this.hp - damage);
    const dir = this.x >= fromX ? 1 : -1;
    this.vx = dir * knockback;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateTime = 0;
      this.attackKind = null;
      this.koAngle = dir * 1.35;
      this.vy = -260;
    } else {
      this.state = 'hit';
      this.stateTime = 0;
      this.stunTime = damage * HITSTUN_PER_DAMAGE;
      this.attackKind = null;
    }
    this.crouching = false;
  }

  // Blocked: 1 chip damage, fixed blockstun, small pushback.
  takeBlock(damage, knockback, fromX) {
    if (this.state === 'ko') return;
    this.hp = Math.max(0, this.hp - CHIP_DAMAGE);
    const dir = this.x >= fromX ? 1 : -1;
    this.vx = dir * knockback * 0.35;
    this.state = 'blockstun';
    this.stateTime = 0;
    this.stunTime = BLOCKSTUN;
    this.attackKind = null;
    this.crouching = false;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.stateTime = 0;
      this.koAngle = dir * 1.35;
      this.vy = -260;
    }
  }

  // Called by the world when one of this fighter's attacks lands.
  onAttackLanded(move, wasBlocked) {
    if (wasBlocked) {
      this.gainMeter(move.damage * METER_GAIN_BLOCKED);
    } else {
      this.gainMeter(move.damage * METER_GAIN_DEALT);
    }
  }

  // Called by the world when this fighter is hit or blocks a hit.
  onDamaged(move, wasBlocked) {
    if (wasBlocked) {
      this.gainMeter(move.damage * METER_GAIN_BLOCKED);
    } else {
      this.gainMeter(move.damage * METER_GAIN_TAKEN);
    }
  }

  update(dt, intent, opponent, world) {
    this.stateTime += dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;

    if (this.state === 'ko') {
      // The loser crumples: a short hop, then lying on the ground.
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y > GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
      }
      this.x += this.vx * dt;
      this.vx *= 0.86;
      return;
    }
    if (this.state === 'win') {
      this.winTime += dt;
      this.vx = 0;
      return;
    }

    if (this.state === 'hit' || this.state === 'blockstun') {
      this.stunTime -= dt;
      this.x += this.vx * dt;
      this.vx *= 0.82;
      if (this.stunTime <= 0 && this.onGround) {
        this.state = 'idle';
        this.stateTime = 0;
        this.vx = 0;
      }
      this.applyVertical(dt);
      return;
    }

    if (this.state === 'attack') {
      this.attackTime += dt;
      const move = moveDef(this.id, this.attackKind);
      // Specials throw their projectile the moment the wind-up ends.
      if (this.attackKind === 'special' && !this.projectileSpawned && this.attackTime >= move.startup) {
        this.projectileSpawned = true;
        world.spawnProjectile(this);
      }
      if (this.attackTime >= move.startup + move.active + move.recovery) {
        this.state = 'idle';
        this.stateTime = 0;
        this.attackKind = null;
      }
      this.applyVertical(dt);
      return;
    }

    if (this.state === 'dash') {
      this.dashTime -= dt;
      this.x += this.vx * dt;
      if (this.dashTime <= 0) {
        this.state = 'idle';
        this.stateTime = 0;
        this.vx = 0;
      }
      this.clampToWalls();
      return;
    }

    // Free states: idle / walk / crouch / jump / block.
    const awayHeld = (this.facing === 1 && intent.left) || (this.facing === -1 && intent.right);
    const towardHeld = (this.facing === 1 && intent.right) || (this.facing === -1 && intent.left);
    const wantCrouch = intent.down && this.onGround;

    if (intent.special) {
      if (this.startAttack('special')) {
        world.sound.swing('special');
        return;
      }
    }
    if (intent.heavy) {
      if (this.startAttack('heavy')) {
        world.sound.swing('heavy');
        return;
      }
    }
    if (intent.light) {
      if (this.startAttack('light')) {
        world.sound.swing('light');
        return;
      }
    }
    if (intent.dash) {
      if (this.startDash()) {
        world.sound.dash();
        world.spawnDust(this.x, this.y);
        return;
      }
    }

    let justJumped = false;
    if (this.onGround && intent.up) {
      this.vy = -this.def.jumpVel;
      this.state = 'jump';
      this.stateTime = 0;
      this.crouching = false;
      justJumped = true;
      world.sound.jump();
    }

    if (!this.onGround || justJumped) {
      this.state = 'jump';
      // Air drift: half speed, keeps jumps honest.
      if (intent.left) this.vx = -this.def.speed * 0.55;
      else if (intent.right) this.vx = this.def.speed * 0.55;
      else this.vx *= 0.9;
    } else if (awayHeld && !towardHeld) {
      // Holding away from the opponent is a block (crouch-block if down too).
      this.state = 'block';
      this.crouching = wantCrouch;
      this.vx = 0;
    } else if (wantCrouch) {
      this.state = 'crouch';
      this.crouching = true;
      this.vx = 0;
    } else if (intent.left || intent.right) {
      this.state = 'walk';
      this.crouching = false;
      const dir = intent.left ? -1 : 1;
      this.vx = dir * this.def.speed;
      this.walkCycle += dt * 11;
    } else {
      this.state = 'idle';
      this.crouching = false;
      this.vx = 0;
      this.walkCycle = 0;
    }

    // Face the opponent whenever free to act.
    if (opponent) this.facing = opponent.x >= this.x ? 1 : -1;

    this.x += this.vx * dt;
    this.applyVertical(dt);
    this.clampToWalls();
  }

  applyVertical(dt) {
    if (!this.onGround || this.vy !== 0) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        if (this.state === 'jump') {
          this.state = 'idle';
          this.stateTime = 0;
        }
      }
    }
  }

  clampToWalls() {
    const half = this.def.width / 2;
    if (this.x < WALL_LEFT + half) this.x = WALL_LEFT + half;
    if (this.x > WALL_RIGHT - half) this.x = WALL_RIGHT - half;
  }
}
