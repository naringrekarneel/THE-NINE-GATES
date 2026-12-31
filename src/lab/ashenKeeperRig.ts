import gsap from 'gsap';
import {
  SpringValue,
  Vec2,
  VerletChain,
  clamp,
  drawArticulatedFoot,
  drawConnectedLimb,
  drawVerletRibbon,
  fillWithInkTexture,
  lerp,
  solveTwoBoneIK,
} from '../rig/Skeleton2D';

/**
 * DEMON I — THE ASHEN KEEPER (The Guardian of the Dying Flame)
 * Faithful 2D Skeletal Rig matching charactersdesign/ashen_keeper.jpg:
 * - Gaunt, ancient ~5.8-head proportions (never chibi/cartoonish)
 * - Sculpted ivory mask with orbital hollows, glowing almond eyes & wispy un-outlined temple fire
 * - Fractured dark-bronze temple-wheel halo with jagged broken top, spikes & 2 asymmetric swinging temple bells
 * - Layered ragged ash-charcoal robes, cloth cross-hatching, X-wrap chest bandages, circular gold buckle & crimson tabard
 * - Anatomical gnarled 4-finger+thumb ember-clawed casting hand with tattered sleeve + exact `castHandWorld` socket
 * - 5-link Verlet chain lantern + Verlet trailing cloth strips + full 5-state animation controller
 */

export type AshenKeeperState =
  | 'IDLE'
  | 'HOVER_MOVE'
  | 'CAST_FIREBALL'
  | 'HIT'
  | 'FINAL_FLAME';

interface KeeperEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface AshenKeeperRenderOpts {
  ctx: CanvasRenderingContext2D;
  groundY: number;
  time: number;
  showBones?: boolean;
}

export interface AshenKeeperCastCallbacks {
  onFireballLaunch?: (handX: number, handY: number) => void;
}

/** Organic translucent flame plume — zero heavy cartoon outline so fire feels living */
function drawLivingFlamePlume(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  time: number,
  intensity = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale * (0.94 + intensity * 0.16));

  const w1 = Math.sin(time * 13.5) * 6.5;
  const w2 = Math.cos(time * 17.2) * 5;
  const w3 = Math.sin(time * 10.6 + 1.4) * 7.5;

  // Soft outer crimson-orange ember haze
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const haze = ctx.createRadialGradient(8, -28, 4, 8, -32, 64);
  haze.addColorStop(0, `rgba(255, 110, 28, ${0.42 * intensity})`);
  haze.addColorStop(0.6, `rgba(200, 36, 12, ${0.2 * intensity})`);
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = haze;
  ctx.beginPath();
  ctx.arc(8, -32, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer ragged crimson flame tongues
  ctx.fillStyle = 'rgba(218, 48, 18, 0.92)';
  ctx.beginPath();
  ctx.moveTo(-13, 6);
  ctx.quadraticCurveTo(-19, -15, -7 + w2 * 0.55, -34);
  ctx.quadraticCurveTo(-2, -20, 2 + w1 * 0.35, -26);
  ctx.quadraticCurveTo(9, -54, 24 + w1, -76 * (0.9 + intensity * 0.12));
  ctx.quadraticCurveTo(17, -42, 26 + w3 * 0.45, -52);
  ctx.quadraticCurveTo(28, -22, 16, -11);
  ctx.quadraticCurveTo(22, -2, 12, 9);
  ctx.closePath();
  ctx.fill();

  // Bright molten orange heart
  ctx.fillStyle = 'rgba(255, 132, 34, 0.94)';
  ctx.beginPath();
  ctx.moveTo(-7, 5);
  ctx.quadraticCurveTo(-8, -14, 1 + w2 * 0.38, -24);
  ctx.quadraticCurveTo(7, -40, 17 + w1 * 0.72, -55 * (0.9 + intensity * 0.1));
  ctx.quadraticCurveTo(14, -28, 18 + w3 * 0.3, -32);
  ctx.quadraticCurveTo(17, -8, 9, 6);
  ctx.closePath();
  ctx.fill();

  // White-gold incandescent core
  ctx.fillStyle = intensity > 1.25 ? '#fffdf2' : '#ffe484';
  ctx.beginPath();
  ctx.moveTo(-3, 4);
  ctx.quadraticCurveTo(1, -14, 10 + w1 * 0.4, -31);
  ctx.quadraticCurveTo(9, -11, 6, 4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export class AshenKeeperController {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  private prevX: number;
  scale: number;
  facing: 1 | -1 = -1;

  state: AshenKeeperState = 'IDLE';
  finalFlame = false;
  finalFlameMix = 0;

  private castTimer = 0;
  private castCharge = 0;
  private castRaise = 0;
  private castThrust = 0;
  private castLean = 0;
  private castFired = false;

  private hitTimer = 0;
  private hitFlash = 0;
  private hitRecoil = 0;

  // Secondary spring pendulums
  private robeSpring = new SpringValue();
  private tabardSpring = new SpringValue();
  private haloSpring = new SpringValue();
  private bellSprings = [new SpringValue(), new SpringValue()];

  // Real Verlet physics chains: lantern chain + left/right trailing tattered cloth tails
  private lanternChain: VerletChain;
  private backClothTail: VerletChain;
  private sleeveTail: VerletChain;

  castHandWorld: Vec2 = { x: 0, y: 0 };
  lanternHandWorld: Vec2 = { x: 0, y: 0 };

  private embers: KeeperEmber[] = [];
  private callbacks: AshenKeeperCastCallbacks = {};

  constructor(x: number, y: number, scale = 1.0, facing: 1 | -1 = -1) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.scale = scale;
    this.facing = facing;
    this.lanternChain = new VerletChain(5, 8.5 * scale, x + facing * 46 * scale, y - 160 * scale, 1100 * scale, 0.96);
    this.backClothTail = new VerletChain(4, 13 * scale, x - facing * 14 * scale, y - 108 * scale, 680 * scale, 0.91);
    this.sleeveTail = new VerletChain(4, 11 * scale, x - facing * 34 * scale, y - 165 * scale, 720 * scale, 0.9);
  }

  reset(x: number, y: number, facing: 1 | -1 = -1): void {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.state = 'IDLE';
    this.castTimer = 0;
    this.castCharge = 0;
    this.castRaise = 0;
    this.castThrust = 0;
    this.castLean = 0;
    this.castFired = false;
    this.hitTimer = 0;
    this.hitFlash = 0;
    this.hitRecoil = 0;
    this.robeSpring = new SpringValue();
    this.tabardSpring = new SpringValue();
    this.haloSpring = new SpringValue();
    this.bellSprings = [new SpringValue(), new SpringValue()];
    this.lanternChain.reset(5, x + facing * 46 * this.scale, y - 160 * this.scale);
    this.backClothTail.reset(4, x - facing * 14 * this.scale, y - 108 * this.scale);
    this.sleeveTail.reset(4, x - facing * 34 * this.scale, y - 165 * this.scale);
  }

  getCastCharge(): number {
    return this.castCharge;
  }

  getCastProgress(): number {
    return this.state === 'CAST_FIREBALL' ? clamp(this.castTimer / 2.45, 0, 1) : 0;
  }

  setCallbacks(cb: AshenKeeperCastCallbacks): void {
    this.callbacks = cb;
  }

  triggerCastFireball(): void {
    if (this.state === 'CAST_FIREBALL') return;
    this.state = 'CAST_FIREBALL';
    this.castTimer = 0;
    this.castFired = false;
    this.vx = 0;
  }

  triggerHit(dir = 1): void {
    this.hitTimer = 0.42;
    this.hitFlash = 0.25;
    this.hitRecoil = dir;
    this.haloSpring.impulse(dir * 2.0);
    this.robeSpring.impulse(dir * 4.4);
    this.tabardSpring.impulse(dir * 5.0);
    this.bellSprings[0].impulse(dir * 4.5);
    this.bellSprings[1].impulse(dir * 5.1);
    this.lanternChain.impulseTip(-dir * 16 * this.scale, 0);
    this.backClothTail.impulseTip(-dir * 14 * this.scale, -4 * this.scale);
    if (this.state !== 'CAST_FIREBALL') {
      this.state = 'HIT';
    }
  }

  setFinalFlame(enabled: boolean): void {
    if (this.finalFlame === enabled) return;
    this.finalFlame = enabled;
    gsap.to(this, {
      finalFlameMix: enabled ? 1 : 0,
      duration: 0.72,
      ease: enabled ? 'power2.out' : 'power2.inOut',
    });
    if (enabled && this.state === 'IDLE') {
      this.state = 'FINAL_FLAME';
    } else if (!enabled && this.state === 'FINAL_FLAME') {
      this.state = 'IDLE';
    }
    this.bellSprings[0].impulse(-3.4);
    this.bellSprings[1].impulse(3.4);
    this.robeSpring.impulse(this.facing * 2.5);
  }

  /** Computes full hierarchical bone joints (5.8-head ancient demon proportions) */
  private computeJoints(time: number) {
    const hover = Math.sin(time * 2.1) * (4.5 + this.finalFlameMix * 3);
    const lean =
      this.castLean * 14 +
      this.hitRecoil * Math.max(0, this.hitTimer / 0.42) * 16 +
      clamp(this.vx * 0.04, -12, 12);
    const rise = this.state === 'CAST_FIREBALL' ? -10 * this.castCharge : 0;

    // Gaunt elongated anatomy (~248px tall vs 42px skull = ~5.8 heads tall!)
    const hips: Vec2 = { x: lean * 0.3, y: -112 + hover + rise };
    const spine: Vec2 = { x: lean * 0.65, y: -154 + hover + rise };
    const chest: Vec2 = { x: lean, y: -194 + hover + rise };
    const neck: Vec2 = { x: lean * 1.06, y: -208 + hover + rise };
    const head: Vec2 = { x: lean * 1.08, y: -230 + hover + rise };

    // Two-bone IK for Right Casting Arm (elbow bends naturally downward-relaxed in idle, lifts cleanly for meteor cast!)
    const rShoulder: Vec2 = { x: chest.x - 13, y: chest.y + 7 };
    const idleFloat = Math.sin(time * 2.5 + 0.7) * 4.5;
    const clawTarget: Vec2 = {
      x: chest.x - 42 + this.castThrust * 102 + this.castRaise * 18,
      y: chest.y + 48 - this.castRaise * 84 + this.castThrust * 20 + idleFloat,
    };
    const rIK = solveTwoBoneIK(rShoulder, clawTarget, 34, 34, -1);

    // Two-bone IK for Left Lantern Arm (natural soft downward elbow holding chained lantern CLEAR of robes!)
    const lShoulder: Vec2 = { x: chest.x + 13, y: chest.y + 7 };
    const lTarget: Vec2 = {
      x: chest.x + 56 - this.castThrust * 14,
      y: chest.y + 32 + Math.sin(time * 2.1 + 0.5) * 3 - this.castCharge * 8,
    };
    const lIK = solveTwoBoneIK(lShoulder, lTarget, 30, 30, 1);

    // Two-bone IK for hovering sinister slender legs
    const legTrail = clamp(-this.vx * 0.14 * this.facing, -18, 18);
    const lSway = Math.sin(time * 2.1) * 3.5;
    const lHip: Vec2 = { x: hips.x + 5, y: hips.y + 2 };
    const rHip: Vec2 = { x: hips.x - 5, y: hips.y + 2 };
    const lLegIK = solveTwoBoneIK(lHip, { x: hips.x + 16 + legTrail, y: -14 + hover * 0.4 - lSway }, 50, 50, -1);
    const rLegIK = solveTwoBoneIK(rHip, { x: hips.x - 18 + legTrail, y: -12 + hover * 0.4 + lSway }, 50, 50, -1);

    return {
      hover,
      lean,
      hips,
      spine,
      chest,
      neck,
      head,
      lShoulder,
      lElbow: lIK.mid,
      lHand: lIK.end,
      rShoulder,
      rElbow: rIK.mid,
      rHand: rIK.end,
      lHip,
      lKnee: lLegIK.mid,
      lFoot: lLegIK.end,
      rHip,
      rKnee: rLegIK.mid,
      rFoot: rLegIK.end,
    };
  }

  update(dt: number, time: number, moveInput = 0, moveSpeed = 165, autoFace = true): void {
    const safeDt = Math.min(dt, 0.05);
    if (safeDt <= 0) return;

    if (this.state === 'CAST_FIREBALL') {
      this.vx *= Math.pow(0.05, safeDt);
      this.castTimer += safeDt;
      const t = this.castTimer;
      if (t < 0.45) {
        const p = t / 0.45;
        this.castLean = lerp(0, -0.85, p);
        this.castRaise = lerp(0, 1, p);
        this.castCharge = lerp(0, 0.25, p);
        this.castThrust = 0;
      } else if (t < 1.5) {
        const p = (t - 0.45) / 1.05;
        this.castLean = -0.85 + Math.sin(t * 22) * 0.05;
        this.castRaise = 1;
        this.castCharge = lerp(0.25, 1.0, p);
        this.castThrust = 0;
      } else if (t < 1.8) {
        const p = (t - 1.5) / 0.3;
        this.castLean = lerp(-0.85, 1.0, p);
        this.castRaise = lerp(1, 0.3, p);
        this.castThrust = Math.pow(p, 0.7);
        this.castCharge = Math.max(0, 1 - p * 1.4);
        if (!this.castFired && p >= 0.48) {
          this.castFired = true;
          this.haloSpring.impulse(this.facing * 2.0);
          this.robeSpring.impulse(-this.facing * 4.8);
          this.bellSprings[0].impulse(-this.facing * 4.2);
          this.bellSprings[1].impulse(-this.facing * 3.8);
          this.lanternChain.impulseTip(this.facing * 18 * this.scale, 0);
          this.callbacks.onFireballLaunch?.(this.castHandWorld.x, this.castHandWorld.y);
        }
      } else if (t < 2.45) {
        const p = (t - 1.8) / 0.65;
        this.castLean = lerp(1.0, 0, p);
        this.castRaise = lerp(0.3, 0, p);
        this.castThrust = lerp(1, 0, p);
        this.castCharge = 0;
      } else {
        this.castLean = 0;
        this.castRaise = 0;
        this.castThrust = 0;
        this.castCharge = 0;
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'HIT') {
      this.hitTimer -= safeDt;
      this.vx *= Math.pow(0.08, safeDt);
      if (this.hitTimer <= 0) {
        this.hitTimer = 0;
        this.hitRecoil = 0;
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else {
      const targetVx = moveInput * moveSpeed;
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * 6.5);
      if (Math.abs(moveInput) > 0.05) {
        if (autoFace) this.facing = moveInput > 0 ? 1 : -1;
        this.state = 'HOVER_MOVE';
      } else if (Math.abs(this.vx) < 12) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    }

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - safeDt);
    if (this.hitTimer > 0 && this.state === 'CAST_FIREBALL') {
      this.hitTimer = Math.max(0, this.hitTimer - safeDt);
    }

    this.prevX = this.x;
    this.x += this.vx * safeDt;
    const accelX = (this.x - this.prevX) / Math.max(0.008, safeDt);

    // Update damped springs for robe, crimson tabard, halo & 2 asymmetric temple bells
    const wind = Math.sin(time * 2.6) * (0.24 + this.finalFlameMix * 0.32) + Math.cos(time * 1.4) * 0.12;
    const drag = -clamp(accelX * 0.0034, -0.7, 0.7);
    this.robeSpring.update(safeDt, drag + wind * 0.45 - this.castLean * 0.22 * this.facing, 36, 4.8, 0.9);
    this.tabardSpring.update(safeDt, drag * 1.2 + wind * 0.62, 30, 4.2, 1.0);
    this.haloSpring.update(safeDt, clamp(-accelX * 0.0004, -0.09, 0.09) + Math.sin(time * 1.05) * 0.03, 28, 5.2, 0.24);
    for (let i = 0; i < 2; i++) {
      const targetBell =
        clamp(-accelX * 0.0018, -0.45, 0.45) +
        Math.sin(time * (2.35 + i * 0.34) + i * 1.8) * (0.11 + this.finalFlameMix * 0.09);
      this.bellSprings[i].update(safeDt, targetBell, 22 + i * 3, 3.0, 0.68);
    }

    const j = this.computeJoints(time);
    this.lanternHandWorld = {
      x: this.x + j.lHand.x * this.facing * this.scale,
      y: this.y + j.lHand.y * this.scale,
    };
    this.castHandWorld = {
      x: this.x + j.rHand.x * this.facing * this.scale,
      y: this.y + j.rHand.y * this.scale,
    };

    const breezeX = Math.sin(time * 2.6) * (22 + this.finalFlameMix * 36) * this.scale - this.vx * 0.55;
    this.lanternChain.update(safeDt, this.lanternHandWorld.x, this.lanternHandWorld.y, breezeX * 0.6);
    this.backClothTail.update(
      safeDt,
      this.x + (j.hips.x - 16) * this.facing * this.scale,
      this.y + (j.hips.y + 18) * this.scale,
      breezeX - 30 * this.facing
    );
    this.sleeveTail.update(
      safeDt,
      this.x + j.rElbow.x * this.facing * this.scale,
      this.y + (j.rElbow.y + 8) * this.scale,
      breezeX * 0.8
    );

    // Rising embers from temple fire, lantern & claws
    const spawnRate = this.finalFlame ? 0.56 : this.castCharge > 0.1 ? 0.44 : 0.16;
    if (Math.random() < spawnRate && this.embers.length < 44) {
      const tip = this.lanternChain.nodes[this.lanternChain.nodes.length - 1];
      const src = Math.random();
      const ex =
        src < 0.36
          ? this.x + (Math.random() - 0.5) * 28 * this.scale
          : src < 0.68 && tip
          ? tip.x + (Math.random() - 0.5) * 16 * this.scale
          : this.castHandWorld.x + (Math.random() - 0.5) * 14 * this.scale;
      const ey =
        src < 0.36
          ? this.y - 252 * this.scale
          : src < 0.68 && tip
          ? tip.y + 14 * this.scale
          : this.castHandWorld.y;
      this.embers.push({
        x: ex,
        y: ey,
        vx: (Math.random() - 0.5) * 32 - this.vx * 0.25,
        vy: -40 - Math.random() * 82,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.7,
        size: 1.6 + Math.random() * 2.4,
        color: Math.random() < 0.35 ? '#fff3b8' : Math.random() < 0.7 ? '#ff9432' : '#e03e1f',
      });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life += safeDt;
      e.x += (e.vx + Math.sin(time * 5 + i) * 12) * safeDt;
      e.y += e.vy * safeDt;
      if (e.life >= e.maxLife) this.embers.splice(i, 1);
    }
  }

  render(opts: AshenKeeperRenderOpts): void {
    const { ctx, groundY, time, showBones = false } = opts;
    const j = this.computeJoints(time);
    const ff = this.finalFlameMix;
    const intensity = 1 + ff * 0.55 + this.castCharge * 0.45;

    // 1. Ground contact shadow + warm firelight reflection from lantern
    const hoverDist = clamp(groundY - this.y, 0, 80);
    const shadowAlpha = clamp(0.68 - hoverDist * 0.005, 0.25, 0.68);
    ctx.save();
    ctx.fillStyle = `rgba(10, 5, 6, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(
      this.x,
      groundY + 3,
      (46 - hoverDist * 0.2) * this.scale,
      (9 - hoverDist * 0.04) * this.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    const lTip = this.lanternChain.nodes[this.lanternChain.nodes.length - 1];
    if (lTip) {
      const gPool = ctx.createRadialGradient(lTip.x, groundY, 4, lTip.x, groundY, 82 * this.scale);
      gPool.addColorStop(0, `rgba(255, 132, 42, ${0.24 + ff * 0.14})`);
      gPool.addColorStop(1, 'rgba(255, 72, 18, 0)');
      ctx.fillStyle = gPool;
      ctx.beginPath();
      ctx.ellipse(lTip.x, groundY + 2, 82 * this.scale, 16 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Supernatural atmospheric aura
    ctx.save();
    const auraR = (118 + ff * 64 + this.castCharge * 86) * this.scale;
    const aura = ctx.createRadialGradient(
      this.x,
      this.y - 195 * this.scale,
      10,
      this.x,
      this.y - 195 * this.scale,
      auraR
    );
    aura.addColorStop(0, `rgba(255, 108, 32, ${0.25 + ff * 0.25 + this.castCharge * 0.34})`);
    aura.addColorStop(0.5, `rgba(148, 26, 16, ${0.18 + ff * 0.16})`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(this.x, this.y - 195 * this.scale, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Verlet cloth ribbons drawn in world space behind robes
    drawVerletRibbon(ctx, this.backClothTail, 11 * this.scale, 2.5 * this.scale, '#2c1b1a', '#0f0809');
    drawVerletRibbon(ctx, this.sleeveTail, 10 * this.scale, 2 * this.scale, '#3b2523', '#0f0809');

    // Enter Keeper root space
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * this.scale, this.scale);

    // ===== BACK_HALO (Fractured dark-bronze wheel + jagged top break + 2 asymmetric temple bells) =====
    ctx.save();
    ctx.translate(j.chest.x, j.chest.y - 34);
    ctx.rotate(this.haloSpring.value);

    if (ff > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(0, 0, 26, 0, 0, 82);
      hg.addColorStop(0, `rgba(255, 146, 36, ${ff * 0.54})`);
      hg.addColorStop(0.65, `rgba(220, 48, 16, ${ff * 0.36})`);
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const metalGrad = ctx.createLinearGradient(-64, -56, 64, 56);
    metalGrad.addColorStop(0, '#c28f5b');
    metalGrad.addColorStop(0.45, '#865735');
    metalGrad.addColorStop(0.82, '#4d2e1e');
    metalGrad.addColorStop(1, '#281710');

    // Horizontal crossbar supporting the 2 temple bells
    ctx.beginPath();
    ctx.moveTo(-78, -2);
    ctx.lineTo(-34, -7);
    ctx.lineTo(34, -7);
    ctx.lineTo(78, -2);
    ctx.lineTo(76, 5);
    ctx.lineTo(-76, 5);
    ctx.closePath();
    fillWithInkTexture(ctx, metalGrad, '#140b09', 2.2, 0.55);

    // 6 tapered radial spikes (broken upper-left / right splinters matching official art)
    const spikeAngles = [-2.52, -1.96, -1.16, -0.58, 0.48, 2.66];
    spikeAngles.forEach((ang, idx) => {
      const len = idx === 1 || idx === 2 ? 75 : 68;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(30, -4.2);
      ctx.lineTo(len, -1.6);
      ctx.lineTo(len + 6, 0);
      ctx.lineTo(len, 1.6);
      ctx.lineTo(30, 4.2);
      ctx.closePath();
      fillWithInkTexture(ctx, metalGrad, '#140b09', 2.0, 0.5);
      ctx.restore();
    });

    // Double broken ring (with irregular fractured ends near 12 o'clock)
    const drawBrokenRing = (r: number, w: number, a0: number, a1: number) => {
      ctx.strokeStyle = '#140a08';
      ctx.lineWidth = w + 4.2;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = metalGrad;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
    };
    drawBrokenRing(52, 7.2, 0.16, Math.PI * 0.89);
    drawBrokenRing(52, 7.2, Math.PI * 1.03, Math.PI * 1.42);
    drawBrokenRing(52, 7.2, -Math.PI * 0.41, -0.06);
    drawBrokenRing(35, 5.2, 0, Math.PI * 2);

    // Jagged fractured tips around top break (makes the break look shattered, not clipped)
    [-Math.PI * 0.58, -Math.PI * 0.41].forEach((a, idx) => {
      const px = Math.cos(a) * 52;
      const py = Math.sin(a) * 52;
      ctx.fillStyle = '#5e3c26';
      ctx.strokeStyle = '#140a08';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px - 3, py - 3);
      ctx.lineTo(px + (idx === 0 ? 5 : -5), py - 4);
      ctx.lineTo(px + 2, py + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Rivets
    ctx.fillStyle = '#e4b882';
    spikeAngles.forEach((a) => {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 52, Math.sin(a) * 52, 1.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // TWO hanging weathered bronze temple bells (exact ashen_keeper.jpg count & placement!)
    [-70, 70].forEach((bx, idx) => {
      ctx.save();
      ctx.translate(bx, 3);
      ctx.rotate(this.bellSprings[idx].value);
      ctx.strokeStyle = '#20120d';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 17);
      ctx.stroke();

      const bg = ctx.createLinearGradient(-8, 17, 8, 36);
      bg.addColorStop(0, '#cfa06b');
      bg.addColorStop(0.55, '#8c5d37');
      bg.addColorStop(1, '#472a19');
      ctx.beginPath();
      ctx.moveTo(-8.5, 36);
      ctx.quadraticCurveTo(-7.5, 18, 0, 16);
      ctx.quadraticCurveTo(7.5, 18, 8.5, 36);
      ctx.closePath();
      fillWithInkTexture(ctx, bg, '#160c09', 1.8, 0.45);
      ctx.fillStyle = '#2e1810';
      ctx.beginPath();
      ctx.arc(0, 37, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    if (ff > 0.14) {
      drawLivingFlamePlume(ctx, -44, -28, 0.7 * ff, -0.62, time + 1.1, 1.25);
      drawLivingFlamePlume(ctx, 46, -26, 0.68 * ff, 0.68, time + 2.4, 1.25);
      drawLivingFlamePlume(ctx, 0, -54, 0.8 * ff, 0.04, time + 0.5, 1.38);
      drawLivingFlamePlume(ctx, -28, -48, 0.58 * ff, -0.3, time + 3.0, 1.2);
    }
    ctx.restore();

    // ===== LEG_SYSTEM (tall slender stick legs with arched demonic feet) =====
    drawConnectedLimb(ctx, j.rHip, j.rKnee, j.rFoot, { upperWidth: 5.4, lowerWidth: 4.8, baseColor: '#0e090b' });
    drawConnectedLimb(ctx, j.lHip, j.lKnee, j.lFoot, { upperWidth: 5.4, lowerWidth: 4.8, baseColor: '#0e090b' });
    drawArticulatedFoot(ctx, j.rFoot, 0.16, 12, 5.5, '#0e090b');
    drawArticulatedFoot(ctx, j.lFoot, 0.14, 12, 5.5, '#0e090b');

    // ===== SHREDDED BACK ROBES WITH CROSS-HATCHED FOLDS =====
    const rSw = this.robeSpring.value * 24;
    const tSw = this.tabardSpring.value * 26;
    const robeGrad = ctx.createLinearGradient(-26, j.chest.y, 28, j.hips.y + 62);
    robeGrad.addColorStop(0, '#462e2b');
    robeGrad.addColorStop(0.55, '#2b1b1b');
    robeGrad.addColorStop(1, '#150c0d');

    ctx.beginPath();
    ctx.moveTo(j.chest.x - 16, j.chest.y + 3);
    ctx.lineTo(j.chest.x + 16, j.chest.y + 3);
    ctx.lineTo(j.hips.x + 25 + rSw * 0.45, j.hips.y + 28);
    ctx.lineTo(j.hips.x + 36 + rSw * 0.72, j.hips.y + 56);
    ctx.lineTo(j.hips.x + 18 + rSw * 0.48, j.hips.y + 36);
    ctx.lineTo(j.hips.x + 13 + rSw * 0.65, j.hips.y + 66);
    ctx.lineTo(j.hips.x + 1 + rSw * 0.35, j.hips.y + 40);
    ctx.lineTo(j.hips.x - 10 + rSw * 0.6, j.hips.y + 68);
    ctx.lineTo(j.hips.x - 19 + rSw * 0.4, j.hips.y + 36);
    ctx.lineTo(j.hips.x - 32 + rSw * 0.8, j.hips.y + 56);
    ctx.lineTo(j.hips.x - 23 + rSw * 0.4, j.hips.y + 22);
    ctx.closePath();
    fillWithInkTexture(ctx, robeGrad, '#0d0708', 2.3, 0.72);

    ctx.strokeStyle = 'rgba(10, 4, 5, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(j.chest.x - 6, j.chest.y + 18);
    ctx.quadraticCurveTo(j.hips.x - 9, j.hips.y + 12, j.hips.x - 18 + rSw * 0.5, j.hips.y + 44);
    ctx.moveTo(j.chest.x + 6, j.chest.y + 18);
    ctx.quadraticCurveTo(j.hips.x + 9, j.hips.y + 12, j.hips.x + 21 + rSw * 0.5, j.hips.y + 44);
    ctx.stroke();

    if (ff > 0.08) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 118, 32, ${ff * 0.9})`;
      ctx.shadowColor = '#ff5a1e';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(j.hips.x - 30 + rSw * 0.8, j.hips.y + 54);
      ctx.lineTo(j.hips.x - 10 + rSw * 0.6, j.hips.y + 66);
      ctx.moveTo(j.hips.x + 13 + rSw * 0.65, j.hips.y + 64);
      ctx.lineTo(j.hips.x + 34 + rSw * 0.72, j.hips.y + 54);
      ctx.stroke();
      ctx.restore();
    }

    // ===== RIGHT ARM (CASTING CLAWED ARM + HANGING SHREDDED SLEEVE) =====
    drawConnectedLimb(ctx, j.rShoulder, j.rElbow, j.rHand, {
      upperWidth: 5.4,
      lowerWidth: 4.6,
      baseColor: '#160b0b',
      rimColor: 'rgba(255, 130, 82, 0.28)',
    });

    // Tattered dark-ash draped sleeve hanging organically under gravity from arm
    ctx.beginPath();
    ctx.moveTo(j.rShoulder.x - 4, j.rShoulder.y - 2);
    ctx.lineTo(j.rElbow.x, j.rElbow.y - 3);
    ctx.lineTo(j.rElbow.x - 4 + rSw * 0.25, j.rElbow.y + 30);
    ctx.lineTo(j.rElbow.x - 10, j.rElbow.y + 18);
    ctx.lineTo(j.rElbow.x - 18 + rSw * 0.35, j.rElbow.y + 38);
    ctx.lineTo(j.rShoulder.x - 15 + rSw * 0.2, j.rShoulder.y + 26);
    ctx.closePath();
    fillWithInkTexture(ctx, '#432d2a', '#110809', 2.0, 0.65);

    // Anatomical gaunt clawed hand (knuckle palm + opposable thumb + 4 crooked ember claws!)
    ctx.save();
    ctx.translate(j.rHand.x, j.rHand.y);
    const clawDir = this.castThrust > 0.2 ? 0.15 : this.castRaise > 0.2 ? -0.95 : 1.72;
    ctx.rotate(clawDir);
    ctx.fillStyle = '#331110';
    ctx.strokeStyle = '#120707';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(4, 0, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Tighter sinister hooked digits (thumb + 4 curved claws)
    const digits: Array<{ a: number; l1: number; l2: number; w: number }> = [
      { a: -0.58, l1: 8, l2: 8, w: 1.9 },
      { a: -0.22, l1: 11, l2: 12, w: 2.2 },
      { a: 0.04, l1: 12, l2: 13, w: 2.3 },
      { a: 0.28, l1: 11, l2: 11, w: 2.0 },
      { a: 0.52, l1: 9, l2: 9, w: 1.8 },
    ];
    digits.forEach((dg, idx) => {
      const flex = Math.sin(time * 4.8 + idx) * 0.08 + this.castCharge * 0.22 - this.castThrust * 0.18;
      const kx = 8 + Math.cos(dg.a + flex * 0.5) * dg.l1;
      const ky = Math.sin(dg.a + flex * 0.5) * dg.l1 * 0.85;
      const tx = kx + Math.cos(dg.a + 0.38 + flex) * dg.l2;
      const ty = ky + Math.sin(dg.a + 0.38 + flex) * dg.l2;
      const cg = ctx.createLinearGradient(7, 0, tx, ty);
      cg.addColorStop(0, '#3e1210');
      cg.addColorStop(0.5, '#bf341b');
      cg.addColorStop(1, ff > 0.3 || this.castCharge > 0.2 ? '#ffe285' : '#ff682a');
      ctx.strokeStyle = cg;
      ctx.lineWidth = dg.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7, Math.sin(dg.a) * 3);
      ctx.lineTo(kx, ky);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    });

    if (this.castCharge > 0.04) {
      const r = 12 + this.castCharge * 42;
      ctx.save();
      ctx.shadowColor = '#ff5a22';
      ctx.shadowBlur = 38;
      const og = ctx.createRadialGradient(18, 0, 2, 18, 0, r);
      og.addColorStop(0, '#fffce0');
      og.addColorStop(0.32, '#ffae38');
      og.addColorStop(0.68, '#ff481a');
      og.addColorStop(1, 'rgba(140, 16, 8, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(18, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // ===== CINCHED TORSO, X-WRAP, COWL, GOLD BELT & CRIMSON FRONT TABARD =====
    const torsoGrad = ctx.createLinearGradient(j.chest.x - 14, j.chest.y, j.hips.x + 12, j.hips.y);
    torsoGrad.addColorStop(0, '#553832');
    torsoGrad.addColorStop(1, '#2b1b1a');
    ctx.beginPath();
    ctx.moveTo(j.chest.x - 14, j.chest.y + 4);
    ctx.lineTo(j.chest.x + 14, j.chest.y + 4);
    ctx.lineTo(j.hips.x + 9.5, j.hips.y - 2);
    ctx.lineTo(j.hips.x - 9.5, j.hips.y - 2);
    ctx.closePath();
    fillWithInkTexture(ctx, torsoGrad, '#100809', 2.2, 0.65);

    // Crossed bandages (X-wrap)
    ctx.strokeStyle = '#68463c';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(j.chest.x - 12, j.chest.y + 8);
    ctx.lineTo(j.hips.x + 8.5, j.hips.y - 3);
    ctx.moveTo(j.chest.x + 12, j.chest.y + 8);
    ctx.lineTo(j.hips.x - 8.5, j.hips.y - 3);
    ctx.stroke();
    ctx.strokeStyle = '#180f0c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(j.chest.x - 12, j.chest.y + 5);
    ctx.lineTo(j.hips.x + 8.5, j.hips.y - 6);
    ctx.moveTo(j.chest.x + 12, j.chest.y + 5);
    ctx.lineTo(j.hips.x - 8.5, j.hips.y - 6);
    ctx.stroke();

    // Draped ragged cowl across collarbones
    ctx.beginPath();
    ctx.moveTo(j.chest.x - 20, j.chest.y + 3);
    ctx.quadraticCurveTo(j.chest.x, j.chest.y + 21, j.chest.x + 20, j.chest.y + 3);
    ctx.lineTo(j.chest.x + 15, j.chest.y - 7);
    ctx.lineTo(j.chest.x - 15, j.chest.y - 7);
    ctx.closePath();
    fillWithInkTexture(ctx, '#47302c', '#100809', 2.2, 0.6);

    // Crimson vertical tabard hanging from belt with glowing diamond rune
    const tabGrad = ctx.createLinearGradient(j.hips.x, j.hips.y, j.hips.x, j.hips.y + 54);
    tabGrad.addColorStop(0, '#a33224');
    tabGrad.addColorStop(0.65, '#762019');
    tabGrad.addColorStop(1, '#44110f');
    ctx.beginPath();
    ctx.moveTo(j.hips.x - 9, j.hips.y + 2);
    ctx.lineTo(j.hips.x + 9, j.hips.y + 2);
    ctx.lineTo(j.hips.x + 12 + tSw * 0.62, j.hips.y + 38);
    ctx.lineTo(j.hips.x + 4 + tSw * 0.8, j.hips.y + 50);
    ctx.lineTo(j.hips.x + tSw * 0.5, j.hips.y + 42);
    ctx.lineTo(j.hips.x - 5 + tSw * 0.85, j.hips.y + 56);
    ctx.lineTo(j.hips.x - 11 + tSw * 0.6, j.hips.y + 36);
    ctx.closePath();
    fillWithInkTexture(ctx, tabGrad, '#140909', 2.0, 0.5);

    ctx.save();
    ctx.strokeStyle = ff > 0.2 ? '#ffe285' : '#ff9836';
    ctx.shadowColor = '#ff5a22';
    ctx.shadowBlur = 9 * intensity;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(j.hips.x + tSw * 0.42, j.hips.y + 13);
    ctx.lineTo(j.hips.x + 4.8 + tSw * 0.42, j.hips.y + 23);
    ctx.lineTo(j.hips.x + tSw * 0.42, j.hips.y + 34);
    ctx.lineTo(j.hips.x - 4.8 + tSw * 0.42, j.hips.y + 23);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Cinched belt + circular gold/bronze waist ornament
    ctx.fillStyle = '#332018';
    ctx.strokeStyle = '#120a09';
    ctx.lineWidth = 1.8;
    ctx.fillRect(j.hips.x - 11, j.hips.y - 3.5, 22, 6.8);
    ctx.strokeRect(j.hips.x - 11, j.hips.y - 3.5, 22, 6.8);
    ctx.fillStyle = '#c49154';
    ctx.beginPath();
    ctx.arc(j.hips.x, j.hips.y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a2216';
    ctx.beginPath();
    ctx.arc(j.hips.x, j.hips.y, 2.7, 0, Math.PI * 2);
    ctx.fill();

    // ===== LEFT ARM (LANTERN GRIP) =====
    drawConnectedLimb(ctx, j.lShoulder, j.lElbow, j.lHand, {
      upperWidth: 5.4,
      lowerWidth: 4.8,
      baseColor: '#100a0b',
    });
    ctx.fillStyle = '#2d1412';
    ctx.beginPath();
    ctx.arc(j.lHand.x, j.lHand.y, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // ===== NECK & SCULPTED SKULL MASK (proportional 21px radius!) =====
    drawConnectedLimb(ctx, j.chest, j.neck, { x: j.neck.x, y: j.neck.y - 6 }, {
      upperWidth: 5.4,
      lowerWidth: 5.2,
      baseColor: '#100a0b',
    });

    ctx.save();
    ctx.translate(j.head.x, j.head.y);

    // Un-outlined wispy fire rising from upper-right temple
    drawLivingFlamePlume(ctx, 8, -14, 0.56 + ff * 0.24, 0.28, time, intensity);

    const skGrad = ctx.createRadialGradient(-6, -6, 3, 0, 0, 23);
    skGrad.addColorStop(0, '#f5ebe0');
    skGrad.addColorStop(0.65, '#dcd0c2');
    skGrad.addColorStop(0.9, '#a6917e');
    skGrad.addColorStop(1, '#e6945c');
    ctx.fillStyle = this.hitFlash > 0 ? '#fff5dc' : skGrad;
    ctx.strokeStyle = '#150c0a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hairline mask cracks
    ctx.strokeStyle = 'rgba(48, 26, 20, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(9, -17);
    ctx.lineTo(6, -9);
    ctx.lineTo(11, -3);
    ctx.moveTo(-12, 8);
    ctx.lineTo(-7, 11);
    ctx.stroke();

    // Sunken eye-socket shading so skull looks menacing, not cute
    ctx.fillStyle = 'rgba(40, 20, 16, 0.2)';
    ctx.beginPath();
    ctx.ellipse(-7.5, 3, 7.5, 4.5, 0.22, 0, Math.PI * 2);
    ctx.ellipse(7.5, 3, 7.5, 4.5, -0.22, 0, Math.PI * 2);
    ctx.fill();

    // Forehead crimson flame sigil
    ctx.save();
    ctx.strokeStyle = ff > 0.35 ? '#ffb838' : '#d6331e';
    ctx.shadowColor = '#ff381e';
    ctx.shadowBlur = 9 * intensity;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.quadraticCurveTo(5, -10, 0, -4);
    ctx.quadraticCurveTo(-5, -10, 0, -17);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -1);
    ctx.stroke();
    ctx.restore();

    // Glowing almond demon eyes
    ctx.fillStyle = '#1b0807';
    ctx.beginPath();
    ctx.ellipse(-7.4, 3, 6.2, 3.6, 0.25, 0, Math.PI * 2);
    ctx.ellipse(7.4, 3, 6.2, 3.6, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = ff > 0.25 ? '#ffae38' : '#ff301a';
    ctx.shadowBlur = 12 * intensity;
    ctx.fillStyle = ff > 0.45 ? '#ffe484' : '#ff4222';
    ctx.beginPath();
    ctx.ellipse(-7.4, 3, 4.2, 2.2, 0.25, 0, Math.PI * 2);
    ctx.ellipse(7.4, 3, 4.2, 2.2, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (ff > 0.45) {
      ctx.fillStyle = '#240b09';
      ctx.strokeStyle = '#ff6b28';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-7, 11.5);
      ctx.lineTo(-3, 14.5);
      ctx.lineTo(0, 11.5);
      ctx.lineTo(3, 14.5);
      ctx.lineTo(7, 11.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#2a1612';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-5, 12.5);
      ctx.quadraticCurveTo(0, 9.8, 5, 12.5);
      ctx.stroke();
    }
    ctx.restore();

    if (showBones) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(j.hips.x, j.hips.y);
      ctx.lineTo(j.spine.x, j.spine.y);
      ctx.lineTo(j.chest.x, j.chest.y);
      ctx.lineTo(j.head.x, j.head.y);
      ctx.moveTo(j.rShoulder.x, j.rShoulder.y);
      ctx.lineTo(j.rElbow.x, j.rElbow.y);
      ctx.lineTo(j.rHand.x, j.rHand.y);
      ctx.moveTo(j.lShoulder.x, j.lShoulder.y);
      ctx.lineTo(j.lElbow.x, j.lElbow.y);
      ctx.lineTo(j.lHand.x, j.lHand.y);
      ctx.moveTo(j.lHip.x, j.lHip.y);
      ctx.lineTo(j.lKnee.x, j.lKnee.y);
      ctx.lineTo(j.lFoot.x, j.lFoot.y);
      ctx.moveTo(j.rHip.x, j.rHip.y);
      ctx.lineTo(j.rKnee.x, j.rKnee.y);
      ctx.lineTo(j.rFoot.x, j.rFoot.y);
      ctx.stroke();
      ctx.setLineDash([]);
      [
        j.hips,
        j.spine,
        j.chest,
        j.head,
        j.rShoulder,
        j.rElbow,
        j.rHand,
        j.lShoulder,
        j.lElbow,
        j.lHand,
        j.lKnee,
        j.lFoot,
        j.rKnee,
        j.rFoot,
      ].forEach((pt) => {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore();

    // ===== LANTERN_SYSTEM (WORLD SPACE: 5-link Verlet chain + ornate hexagonal bronze lantern) =====
    if (this.lanternChain.nodes.length >= 2) {
      ctx.save();
      const nodes = this.lanternChain.nodes;
      for (let i = 1; i < nodes.length; i++) {
        const a = nodes[i - 1];
        const b = nodes[i];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const len = Math.hypot(b.x - a.x, b.y - a.y) * 0.58;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.strokeStyle = i % 2 === 0 ? '#5c4132' : '#2f1e18';
        ctx.lineWidth = 2.4 * this.scale;
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(3, len), (i % 2 === 0 ? 3.0 : 1.6) * this.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const prev = nodes[nodes.length - 2];
      const tip = nodes[nodes.length - 1];
      const lAng = Math.atan2(tip.y - prev.y, tip.x - prev.x) - Math.PI * 0.5;
      ctx.translate(tip.x, tip.y);
      ctx.rotate(lAng * 0.72);
      ctx.scale(this.scale * 0.9, this.scale * 0.9);

      const glowR = (40 + Math.sin(time * 12) * 4) * intensity;
      const lGlow = ctx.createRadialGradient(0, 22, 3, 0, 22, glowR);
      lGlow.addColorStop(0, 'rgba(255, 246, 198, 0.9)');
      lGlow.addColorStop(0.38, 'rgba(255, 134, 34, 0.55)');
      lGlow.addColorStop(1, 'rgba(255, 62, 16, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(0, 22, glowR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#4e3325';
      ctx.strokeStyle = '#140b09';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-15, 10);
      ctx.quadraticCurveTo(-11, -2, 0, -4);
      ctx.quadraticCurveTo(11, -2, 15, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const paneGrad = ctx.createLinearGradient(0, 10, 0, 40);
      paneGrad.addColorStop(0, '#ffd45e');
      paneGrad.addColorStop(0.65, '#ff8e26');
      paneGrad.addColorStop(1, '#c93818');
      ctx.fillStyle = paneGrad;
      ctx.beginPath();
      ctx.moveTo(-12, 10);
      ctx.lineTo(12, 10);
      ctx.lineTo(9.5, 38);
      ctx.lineTo(-9.5, 38);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      const fT = Math.sin(time * 16) * 2.5;
      ctx.fillStyle = '#fffce0';
      ctx.beginPath();
      ctx.moveTo(-4.5, 34);
      ctx.quadraticCurveTo(0, 12 + fT, 4.5, 34);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#24140e';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-4.5, 10);
      ctx.quadraticCurveTo(-5.5, 24, -3.8, 38);
      ctx.moveTo(4.5, 10);
      ctx.quadraticCurveTo(5.5, 24, 3.8, 38);
      ctx.stroke();
      ctx.fillStyle = '#4e3325';
      ctx.beginPath();
      ctx.moveTo(-11, 38);
      ctx.lineTo(11, 38);
      ctx.lineTo(0, 49);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Rising ambient embers
    for (const e of this.embers) {
      const a = Math.max(0, 1 - e.life / e.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
