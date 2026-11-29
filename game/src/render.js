// Ashfall Duel — everything the eye sees: dusk arena, procedural fighters,
// projectiles, sparks, HUD, announcements, and every screen.
// Canvas 2D only, no images, no network. All fighters are drawn from code,
// so Kira and Bram keep distinct silhouettes and colours in every frame.
import { VIEW_W, VIEW_H, GROUND_Y, MAX_HP, METER_MAX, SPECIAL_COST, ROUND_SECONDS } from './config.js';
import { makeRng, range, wobble } from './random.js';

const FONT = "'Trebuchet MS', 'Segoe UI', sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.displayHp = { p1: MAX_HP, p2: MAX_HP };
    // Mountain ridges, fixed at build time from a seed, so every run agrees.
    const rng = makeRng(7);
    this.ridgeFar = [];
    this.ridgeNear = [];
    for (let x = -40; x <= VIEW_W + 40; x += 160) {
      this.ridgeFar.push([x, 470 + rng() * 90]);
      this.ridgeNear.push([x, 520 + rng() * 70]);
    }
    this.torchPhase = [rng() * 6, rng() * 6];
  }

  // ---- arena ------------------------------------------------------------

  drawBackground(ctx, duel, time) {
    // Dusk sky: deep violet above, ember orange at the horizon.
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#241031');
    sky.addColorStop(0.45, '#57204a');
    sky.addColorStop(0.75, '#a83a2c');
    sky.addColorStop(1, '#e8642a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, GROUND_Y + 4);

    // Ember sun, low and huge, with a soft halo.
    const sunX = 640;
    const sunY = 470;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    halo.addColorStop(0, 'rgba(255,190,90,0.85)');
    halo.addColorStop(0.4, 'rgba(255,120,40,0.35)');
    halo.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    disc(ctx, sunX, sunY, 74, '#ffb347');
    disc(ctx, sunX, sunY, 58, '#ff8a2a');

    // Two mountain ridges, far violet, near dark.
    ctx.fillStyle = '#3a1c4d';
    ctx.beginPath();
    ctx.moveTo(-40, GROUND_Y);
    for (const [x, y] of this.ridgeFar) ctx.lineTo(x, y);
    ctx.lineTo(VIEW_W + 40, GROUND_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1438';
    ctx.beginPath();
    ctx.moveTo(-40, GROUND_Y);
    for (const [x, y] of this.ridgeNear) ctx.lineTo(x, y);
    ctx.lineTo(VIEW_W + 40, GROUND_Y);
    ctx.closePath();
    ctx.fill();

    // Stone platform: dark slabs with a warm top edge and cracks.
    ctx.fillStyle = '#4a4038';
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    ctx.fillStyle = '#6b5a48';
    ctx.fillRect(0, GROUND_Y, VIEW_W, 10);
    ctx.fillStyle = '#3a322b';
    for (let x = 90; x < VIEW_W; x += 150) {
      ctx.fillRect(x, GROUND_Y + 12, 3, 88);
    }
    ctx.fillStyle = 'rgba(255,140,60,0.16)';
    ctx.fillRect(0, GROUND_Y + 10, VIEW_W, 3);

    // Torches at both ends of the platform, flames flickering.
    this.drawTorch(ctx, 108, GROUND_Y, time, this.torchPhase[0]);
    this.drawTorch(ctx, VIEW_W - 108, GROUND_Y, time, this.torchPhase[1]);

    // Drifting embers: one soft disc each.
    for (const e of duel.embers) {
      const flicker = 0.45 + 0.55 * Math.abs(Math.sin(time * 2 + e.phase));
      ctx.globalAlpha = flicker;
      disc(ctx, e.x, e.y, e.size, '#ffb347');
    }
    ctx.globalAlpha = 1;
  }

  drawTorch(ctx, x, baseY, time, phase) {
    const flame = 1 + 0.18 * wobble(time, phase);
    const glow = ctx.createRadialGradient(x, baseY - 58, 4, x, baseY - 58, 70);
    glow.addColorStop(0, 'rgba(255,170,60,0.5)');
    glow.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 70, baseY - 128, 140, 140);
    ctx.fillStyle = '#5a3a22';
    ctx.fillRect(x - 4, baseY - 46, 8, 46);
    ctx.fillStyle = '#7a4a28';
    ctx.fillRect(x - 7, baseY - 52, 14, 8);
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(x, baseY - 52 - 26 * flame);
    ctx.quadraticCurveTo(x + 11, baseY - 66, x + 3, baseY - 52);
    ctx.quadraticCurveTo(x - 9, baseY - 64, x, baseY - 52 - 26 * flame);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(x, baseY - 52 - 15 * flame);
    ctx.quadraticCurveTo(x + 6, baseY - 60, x + 2, baseY - 52);
    ctx.quadraticCurveTo(x - 5, baseY - 59, x, baseY - 52 - 15 * flame);
    ctx.fill();
  }

  // ---- fighters ---------------------------------------------------------

  // Draw one fighter in local space: origin at the feet, facing +x.
  // `t` is the wall-clock seconds used for idle bob and hair sway.
  drawFighter(ctx, f, t) {
    const d = f.def;
    const s = f.state;
    const crouch = f.crouching || s === 'crouch' || (s === 'block' && f.crouching);
    const squash = crouch ? 0.72 : 1;
    const bob = s === 'idle' ? Math.sin(t * 2.2 + (f.side === 'p1' ? 0 : 1.4)) * 2 : 0;
    const hipH = d.height * 0.52 * squash;
    const shoulderH = d.height * 0.86 * squash;
    const headR = d.id === 'kira' ? 15 : 17;

    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.facing, 1);
    if (s === 'ko') ctx.rotate(f.koAngle);

    // Ground shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, d.width * 0.75, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs.
    const stepSwing = s === 'walk' ? Math.sin(f.walkCycle) * 16 : 0;
    const legSpread = s === 'jump' ? 10 : 15;
    if (s === 'ko') {
      limb(ctx, 0, -hipH * 0.4, -26, -4, 11, d.dark);
      limb(ctx, 0, -hipH * 0.4, 24, -6, 11, d.dark);
    } else if (s === 'jump') {
      limb(ctx, 0, -hipH, -legSpread, -hipH * 0.35, 11, d.dark);
      limb(ctx, 0, -hipH, legSpread, -hipH * 0.3, 11, d.dark);
    } else {
      limb(ctx, 0, -hipH, -legSpread + stepSwing, -2, 11, d.dark);
      limb(ctx, 0, -hipH, legSpread - stepSwing, -2, 11, d.dark);
    }

    // Torso: a tapered gi / armor plate, leaning with the pose.
    let lean = 0;
    if (s === 'hit' || s === 'blockstun') lean = -0.22;
    if (s === 'block') lean = -0.1;
    if (s === 'attack') lean = 0.14;
    if (s === 'walk') lean = 0.08;
    ctx.save();
    ctx.translate(0, -hipH);
    ctx.rotate(lean);
    const torsoH = shoulderH - hipH;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.moveTo(-d.width * 0.42, 0);
    ctx.lineTo(d.width * 0.42, 0);
    ctx.lineTo(d.width * 0.34, -torsoH);
    ctx.lineTo(-d.width * 0.34, -torsoH);
    ctx.closePath();
    ctx.fill();
    // Belt / sash.
    ctx.fillStyle = d.trim;
    ctx.fillRect(-d.width * 0.44, -6, d.width * 0.88, 6);
    // Bram's pauldrons.
    if (d.id === 'bram') {
      disc(ctx, -d.width * 0.32, -torsoH + 6, 13, '#5a6a72');
      disc(ctx, d.width * 0.32, -torsoH + 6, 13, '#5a6a72');
      disc(ctx, -d.width * 0.32, -torsoH + 6, 8, '#8a9aa2');
      disc(ctx, d.width * 0.32, -torsoH + 6, 8, '#8a9aa2');
    }
    ctx.restore();

    // Head.
    const headY = -shoulderH - headR + 4 - bob;
    const headX = lean * 30;
    disc(ctx, headX, headY, headR, d.skin);
    // Hair.
    ctx.fillStyle = d.hair;
    if (d.id === 'kira') {
      // Headband + ponytail streaming behind.
      ctx.beginPath();
      ctx.arc(headX, headY - 3, headR + 1, Math.PI * 1.05, Math.PI * 1.95);
      ctx.fill();
      const sway = Math.sin(t * 3 + (f.side === 'p1' ? 0 : 2)) * 4;
      ctx.strokeStyle = d.hair;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - headR + 2, headY - 6);
      ctx.quadraticCurveTo(headX - headR - 16, headY + 6 + sway, headX - headR - 26, headY + 22 + sway * 1.4);
      ctx.stroke();
      ctx.fillStyle = d.trim;
      ctx.fillRect(headX - headR - 1, headY - headR - 1, headR * 2 + 2, 5);
      ctx.fillRect(headX - headR - 10, headY - headR + 2, 9, 3);
    } else {
      ctx.beginPath();
      ctx.arc(headX, headY - 4, headR + 1, Math.PI, Math.PI * 2);
      ctx.fill();
      disc(ctx, headX - 2, headY - headR - 6, 6, d.hair); // topknot
      ctx.strokeStyle = d.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(headX - 6, headY - headR - 6);
      ctx.lineTo(headX + 2, headY - headR - 6);
      ctx.stroke();
    }

    // Arms, posed by state.
    const shoulderX = 2;
    const shoulderY = -shoulderH + 4 - bob;
    this.drawArms(ctx, f, d, shoulderX, shoulderY, hipH, t);

    // Heavy-attack blade arc (Kira) and slam glow (Bram).
    if (s === 'attack' && f.attackKind === 'heavy') {
      const move = d.moves.heavy;
      const prog = f.attackTime / (move.startup + move.active + move.recovery);
      if (f.attackTime >= move.startup - 0.03 && f.attackTime <= move.startup + move.active + 0.05) {
        const arc = ctx.createLinearGradient(10, -shoulderH - 40, 120, -20);
        arc.addColorStop(0, 'rgba(255,220,120,0)');
        arc.addColorStop(0.6, 'rgba(255,200,90,0.9)');
        arc.addColorStop(1, 'rgba(255,120,40,0)');
        ctx.strokeStyle = arc;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(30, -shoulderH * 0.6, 62 + prog * 20, -1.2, 0.9);
        ctx.stroke();
      }
    }
    if (s === 'attack' && f.attackKind === 'special' && f.attackTime >= d.moves.special.startup - 0.05) {
      const glow = ctx.createRadialGradient(46, -shoulderH * 0.55, 2, 46, -shoulderH * 0.55, 26);
      glow.addColorStop(0, 'rgba(255,220,140,0.95)');
      glow.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(14, -shoulderH - 30, 64, 60);
    }

    ctx.restore();

    // K.O. stars circling low, just above the fallen fighter's head.
    if (s === 'ko') {
      for (let i = 0; i < 3; i += 1) {
        const a = t * 2.4 + (i * Math.PI * 2) / 3;
        const sx = f.x + f.facing * 96 + Math.cos(a) * 26;
        const sy = f.y - 34 + Math.sin(a) * 8;
        this.drawStar(ctx, sx, sy, 7, '#ffd76a');
      }
    }
    // Winner's glow.
    if (s === 'win') {
      const bounce = Math.abs(Math.sin(f.winTime * 4)) * 6;
      ctx.save();
      ctx.translate(f.x, f.y - d.height - 18 - bounce);
      ctx.font = `bold 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('★', 0, 0);
      ctx.restore();
    }
  }

  drawStar(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      ctx[i === 0 ? 'moveTo' : 'lineTo'](x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }

  drawArms(ctx, f, d, sx, sy, hipH, t) {
    const s = f.state;
    const guard = { fx: 16, fy: sy + 16, bx: -6, by: sy + 22 };
    let front = { ...guard };
    let back = { ...guard };
    if (s === 'walk') {
      const sw = Math.sin(f.walkCycle) * 8;
      front = { fx: 16 + sw, fy: sy + 18, bx: -6 - sw, by: sy + 20 };
    } else if (s === 'crouch' || f.crouching) {
      front = { fx: 18, fy: sy + 26, bx: -4, by: sy + 30 };
    } else if (s === 'jump') {
      front = { fx: 22, fy: sy - 6, bx: -14, by: sy - 2 };
    } else if (s === 'block') {
      front = { fx: 20, fy: sy + 4, bx: 16, by: sy + 26 };
      back = { fx: 20, fy: sy + 4, bx: 16, by: sy + 26 };
    } else if (s === 'hit' || s === 'blockstun') {
      front = { fx: -6, fy: sy - 14, bx: -18, by: sy - 8 };
    } else if (s === 'attack') {
      const move = d.moves[f.attackKind];
      const inActive = f.attackTime >= move.startup && f.attackTime <= move.startup + move.active;
      if (f.attackKind === 'light') {
        const ext = inActive ? 62 : 26;
        front = { fx: ext, fy: sy + 10, bx: -6, by: sy + 22 };
      } else if (f.attackKind === 'heavy') {
        if (d.id === 'kira') {
          const ext = inActive ? 72 : 34;
          front = { fx: ext, fy: sy - 2, bx: -10, by: sy + 24 };
        } else {
          const up = f.attackTime < move.startup;
          front = up
            ? { fx: 10, fy: sy - 42, bx: -8, by: sy - 30 }
            : { fx: 58, fy: sy + 30, bx: -6, by: sy + 22 };
        }
      } else if (f.attackKind === 'special') {
        if (d.id === 'kira') {
          front = { fx: inActive ? 44 : 30, fy: sy + 8, bx: -6, by: sy + 22 };
        } else {
          front = { fx: 26, fy: sy + 44, bx: -8, by: sy + 26 };
        }
      }
    } else if (s === 'win') {
      front = { fx: 12, fy: sy - 44, bx: -10, by: sy + 20 };
    }
    // Back arm first (darker), then front arm.
    limb(ctx, sx - 4, sy, back.bx, back.by, 10, d.dark);
    disc(ctx, back.bx, back.by, 6, d.skin);
    limb(ctx, sx + 4, sy, front.fx, front.fy, 10, d.color);
    disc(ctx, front.fx, front.fy, 7, d.skin);
    if (s === 'block') {
      limb(ctx, sx + 4, sy, front.fx, front.fy, 10, d.color);
      disc(ctx, front.fx, front.fy, 7, d.skin);
    }
  }

  // ---- projectiles & particles ------------------------------------------

  drawProjectiles(ctx, duel) {
    for (const p of duel.projectiles) {
      if (p.kind === 'bolt') {
        // Ember bolt: a fat fireball with a bright core and a long glow.
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.radius + 26);
        g.addColorStop(0, 'rgba(255,240,180,0.95)');
        g.addColorStop(0.45, 'rgba(255,140,40,0.85)');
        g.addColorStop(1, 'rgba(255,80,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius + 26, 0, Math.PI * 2);
        ctx.fill();
        disc(ctx, p.x, p.y, p.radius, '#ff8a2a');
        disc(ctx, p.x, p.y, p.radius * 0.55, '#fff2c0');
      } else {
        // Ground shockwave: a tall crescent hugging the floor, bright core.
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(p.x, GROUND_Y, p.radius + 26, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e8fff6';
        ctx.beginPath();
        ctx.arc(p.x, GROUND_Y, p.radius + 12, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    for (const pt of duel.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      disc(ctx, pt.x, pt.y, pt.size, pt.color);
    }
    ctx.globalAlpha = 1;
    for (const fl of duel.floaters) {
      ctx.globalAlpha = Math.max(0, fl.life / fl.maxLife);
      ctx.font = `bold 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD ----------------------------------------------------------------

  // Name above title, on separate lines: the two can never collide.
  drawHealthBar(ctx, fighter, x, y, w, alignLeft, displayHp) {
    const h = 20;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 5);
    ctx.fill();
    // Trailing yellow damage bar lags behind the real bar.
    const ghostW = (displayHp / MAX_HP) * w;
    const realW = (fighter.hp / MAX_HP) * w;
    ctx.fillStyle = '#ffd23e';
    if (alignLeft) ctx.fillRect(x, y, ghostW, h);
    else ctx.fillRect(x + w - ghostW, y, ghostW, h);
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    if (alignLeft) {
      grad.addColorStop(0, '#ff5a3c');
      grad.addColorStop(1, '#ff9a3c');
    } else {
      grad.addColorStop(0, '#2fd8c0');
      grad.addColorStop(1, '#1f8a7a');
    }
    ctx.fillStyle = grad;
    if (alignLeft) ctx.fillRect(x, y, realW, h);
    else ctx.fillRect(x + w - realW, y, realW, h);
    // Name and title on their own lines.
    ctx.textAlign = alignLeft ? 'left' : 'right';
    const nameX = alignLeft ? x : x + w;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(fighter.def.name, nameX, y + h + 28);
    ctx.font = `italic 15px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(fighter.def.title, nameX, y + h + 48);
    // Round pips under the title.
    for (let i = 0; i < 2; i += 1) {
      const px = alignLeft ? x + i * 22 : x + w - 14 - i * 22;
      const py = y + h + 62;
      ctx.beginPath();
      ctx.arc(px + 7, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < fighter.roundsWon ? '#ffd76a' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  drawMeter(ctx, fighter, x, y, w, alignLeft) {
    const h = 14;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    rr(ctx, x - 3, y - 3, w + 6, h + 6, 5);
    ctx.fill();
    const fillW = (fighter.meter / METER_MAX) * w;
    ctx.fillStyle = fighter.meter >= SPECIAL_COST ? fighter.def.trim : fighter.def.color;
    if (alignLeft) ctx.fillRect(x, y, fillW, h);
    else ctx.fillRect(x + w - fillW, y, fillW, h);
    // Tick at the 25-point special cost.
    const tickX = alignLeft ? x + (SPECIAL_COST / METER_MAX) * w : x + w - (SPECIAL_COST / METER_MAX) * w;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tickX - 1, y - 2, 2, h + 4);
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = alignLeft ? 'left' : 'right';
    ctx.fillStyle = fighter.meter >= SPECIAL_COST ? '#ffd76a' : 'rgba(255,255,255,0.7)';
    const labelX = alignLeft ? x : x + w;
    ctx.fillText(fighter.meter >= SPECIAL_COST ? 'SPECIAL READY' : 'SPECIAL', labelX, y - 8);
  }

  drawHUD(ctx, duel) {
    const dt = 1 / 60;
    for (const side of ['p1', 'p2']) {
      const f = duel[side];
      const target = f.hp;
      // A knocked-out fighter's bar snaps to empty at once: the K.O. frame
      // must read as a finished round, not a full bar with a ghost.
      if (f.state === 'ko') {
        this.displayHp[side] = target;
        continue;
      }
      const cur = this.displayHp[side];
      if (cur > target) this.displayHp[side] = Math.max(target, cur - 42 * dt);
      else this.displayHp[side] = target;
    }
    this.drawHealthBar(ctx, duel.p1, 36, 26, 480, true, this.displayHp.p1);
    this.drawHealthBar(ctx, duel.p2, VIEW_W - 36 - 480, 26, 480, false, this.displayHp.p2);
    // Centre timer.
    const remain = Math.max(0, Math.ceil(duel.timer));
    const urgent = duel.phase === 'fight' && remain <= 10;
    ctx.fillStyle = urgent ? '#ff5a3c' : 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, 52, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = urgent ? '#ffd76a' : 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(remain).padStart(2, '0'), VIEW_W / 2, 62);
    // Round indicator under the timer.
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(`ROUND ${duel.round}  ·  FIRST TO ${2}`, VIEW_W / 2, 104);
    // Special meters at the bottom. (No controls hint here: the meters own
    // the bottom corners, and the title screen already teaches the keys.)
    this.drawMeter(ctx, duel.p1, 36, VIEW_H - 34, 320, true);
    this.drawMeter(ctx, duel.p2, VIEW_W - 36 - 320, VIEW_H - 34, 320, false);
  }

  drawAnnouncement(ctx, duel) {
    if (!duel.announce || duel.announceTime <= 0) return;
    const total = duel.phase === 'intro' ? 0.9 : duel.phase === 'roundEnd' ? 1.7 : 3.2;
    const age = total - duel.announceTime;
    const pop = age < 0.18 ? 0.7 + (age / 0.18) * 0.3 : 1;
    ctx.save();
    ctx.translate(VIEW_W / 2, 300);
    ctx.scale(pop, pop);
    ctx.font = `bold 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(255,120,40,0.8)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = duel.announce.includes('K.O.') || duel.announce.includes('WINS') ? '#ffd76a' : '#ffffff';
    ctx.fillText(duel.announce, 0, 0);
    ctx.shadowBlur = 0;
    if (duel.announceSub) {
      ctx.font = `bold 24px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.fillText(duel.announceSub, 0, 44);
    }
    ctx.restore();
  }

  // ---- screens ------------------------------------------------------------

  drawTitle(ctx, duel, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,28,0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = `bold 84px ${FONT}`;
    ctx.shadowColor = 'rgba(255,120,40,0.9)';
    ctx.shadowBlur = 8;
    const grad = ctx.createLinearGradient(0, 120, 0, 220);
    grad.addColorStop(0, '#fff3d6');
    grad.addColorStop(0.55, '#ffb347');
    grad.addColorStop(1, '#ff5a2a');
    ctx.fillStyle = grad;
    ctx.fillText('ASHFALL DUEL', VIEW_W / 2, 210);
    ctx.shadowBlur = 0;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TWO FIGHTERS · ONE KEYBOARD · BEST OF THREE', VIEW_W / 2, 252);
    // The two fighters, posed large under the title.
    ctx.save();
    ctx.translate(duel.p1.x, duel.p1.y);
    ctx.scale(1.2, 1.2);
    ctx.translate(-duel.p1.x, -duel.p1.y);
    this.drawFighter(ctx, duel.p1, time);
    ctx.restore();
    ctx.save();
    ctx.translate(duel.p2.x, duel.p2.y);
    ctx.scale(1.2, 1.2);
    ctx.translate(-duel.p2.x, -duel.p2.y);
    this.drawFighter(ctx, duel.p2, time);
    ctx.restore();
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KIRA — the Ember Blade', 420, 668);
    ctx.fillText('BRAM — the Stone Bulwark', 860, 668);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = '#ffd76a';
    const pulse = 0.7 + 0.3 * Math.sin(time * 3);
    ctx.globalAlpha = pulse;
    ctx.fillText('PRESS ENTER TO FIGHT', VIEW_W / 2, 560);
    ctx.globalAlpha = 1;
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('P1: A/D move · F light · G heavy · H special · Shift dash      P2: Arrows · , light · . heavy · / special · Shift dash', VIEW_W / 2, 596);
    ctx.restore();
  }

  drawSelect(ctx, selection, time) {
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,28,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('CHOOSE YOUR FIGHTER', VIEW_W / 2, 96);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText('Mirror matches allowed — pick the same fighter twice if you dare.', VIEW_W / 2, 128);
    this.drawSelectCard(ctx, selection.p1, 300, 200, 'PLAYER 1', 'A/D cycle · F lock', time);
    this.drawSelectCard(ctx, selection.p2, 820, 200, 'PLAYER 2', '←/→ cycle · , lock', time);
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('VS', VIEW_W / 2, 420);
    ctx.restore();
  }

  drawSelectCard(ctx, sel, cx, top, label, hint, time) {
    const def = sel.def;
    const w = 380;
    const h = 400;
    const x = cx - w / 2;
    const y = top;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = sel.locked ? '#ffd76a' : def.color;
    ctx.lineWidth = sel.locked ? 5 : 3;
    rr(ctx, x, y, w, h, 14);
    ctx.stroke();
    // Portrait: the fighter, drawn on a small platform inside the card.
    // Feet at y+250, scale 1.15: the head stays clear of the label (y+30)
    // and hint (y+54) above it, and the name (y+282) clear below the feet.
    ctx.save();
    ctx.translate(cx, y + 250);
    ctx.scale(1.15, 1.15);
    const ghost = {
      def, side: 'p1', state: 'idle', facing: 1, x: 0, y: 0,
      crouching: false, walkCycle: 0, koAngle: 0, winTime: 0,
    };
    this.drawFighter(ctx, ghost, time);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(def.name, cx, y + 282);
    ctx.font = `italic 17px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(def.title, cx, y + 306);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(def.tagline, cx, y + 330);
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(label, cx, y + 30);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(hint, cx, y + 54);
    if (sel.locked) {
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillStyle = '#ffd76a';
      ctx.fillText('✓ LOCKED', cx, y + 368);
    } else {
      ctx.font = `bold 20px ${FONT}`;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      const pulse = 0.65 + 0.35 * Math.sin(time * 3.5);
      ctx.globalAlpha = pulse;
      ctx.fillText('◀  ▶  to change', cx, y + 368);
      ctx.globalAlpha = 1;
    }
  }

  drawPaused(ctx) {
    ctx.fillStyle = 'rgba(10,4,16,0.65)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED', VIEW_W / 2, 330);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('P / Esc — resume      M — mute      Enter — back to title', VIEW_W / 2, 380);
  }

  drawMatchEnd(ctx, duel) {
    ctx.fillStyle = 'rgba(20,8,28,0.35)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    const w = duel.matchWinner;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillStyle = '#ffd76a';
    ctx.shadowColor = 'rgba(255,120,40,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillText(`${w.def.name} WINS THE MATCH`, VIEW_W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    const loser = w === duel.p1 ? duel.p2 : duel.p1;
    ctx.fillText(`${w.roundsWon} – ${loser.roundsWon}  ·  ${w.def.title} takes the ember crown`, VIEW_W / 2, 296);
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('ENTER — rematch      ESC — title screen', VIEW_W / 2, 350);
  }

  // ---- frame --------------------------------------------------------------

  draw(state) {
    const { duel, screen, selection, paused, time } = state;
    const ctx = this.ctx;
    ctx.save();
    // Screen shake: a deterministic wobble of the frame time, never
    // Math.random — a staged screenshot must render the same pixels
    // every time it is taken.
    if (duel.shake > 0.3) {
      ctx.translate(wobble(time * 9.1, 1.3) * duel.shake, wobble(time * 7.7, 4.1) * duel.shake);
    }
    this.drawBackground(ctx, duel, time);
    if (screen === 'title') {
      this.drawTitle(ctx, duel, time);
    } else if (screen === 'select') {
      this.drawSelect(ctx, selection, time);
    } else {
      this.drawFighter(ctx, duel.p1, time);
      this.drawFighter(ctx, duel.p2, time);
      this.drawProjectiles(ctx, duel);
      this.drawHUD(ctx, duel);
      this.drawAnnouncement(ctx, duel);
      if (duel.phase === 'matchEnd') this.drawMatchEnd(ctx, duel);
      if (paused) this.drawPaused(ctx);
    }
    ctx.restore();
  }
}
