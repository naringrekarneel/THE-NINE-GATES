import gsap from 'gsap';
import { drawCachedPart, getKeeperHaloPart, traceOrganicHead } from '../rig/PartAtlas';
import { drawCastingMagicTendrils } from '../vfx/CombatEffects';
import { webglFire } from '../vfx/WebGLFireShader';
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
 * Faithful 1:1 reconstruction of official "CHARACTER DESIGN (STICKMAN - GAME STYLE)" sheet:
 * - Supports all 4 canonical postures: FRONT · SIDE · BACK · COMBAT (plus AUTO controller mode)
 * - Clean slender black stickman limbs & planted feet (ground walking stride OR supernatural hover)
 * - Ornate broken radial spoked bronze temple-wheel halo with tall top spear-spike & 4 hanging bronze bells
 * - Warm burnt-taupe jagged tattered robes, tattered casting-sleeve streamers, X-wrap chest & crimson diamond tabard
 * - Pale carved ivory skull mask (front & profile) with crimson brow flame sigil & glowing almond eyes
 * - Subtle organic temple skull flame (Side / Combat / Final Flame) + 5-link Verlet bronze chain lantern
 */

export type AshenKeeperState =
  | 'IDLE'
  | 'HOVER_MOVE'
  | 'WALK_MOVE'
  | 'CAST_FIREBALL'
  | 'HIT'
  | 'FINAL_FLAME';

export type AshenKeeperPoseMode = 'AUTO' | 'FRONT' | 'SIDE' | 'BACK' | 'COMBAT';
export type AshenKeeperLocomotion = 'GROUND_WALK' | 'HOVER';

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

export class AshenKeeperController {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  private prevX: number;
  scale: number;
  facing: 1 | -1 = -1;

  state: AshenKeeperState = 'IDLE';
  poseMode: AshenKeeperPoseMode = 'AUTO';
  locomotion: AshenKeeperLocomotion = 'HOVER';
  finalFlame = false;
  finalFlameMix = 0;

  private walkPhase = 0;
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
  // 4 hanging bells: [0]=outer-left, [1]=inner-left, [2]=inner-right, [3]=outer-right
  private bellSprings = [
    new SpringValue(),
    new SpringValue(),
    new SpringValue(),
    new SpringValue(),
  ];

  // Real Verlet physics chains: lantern chain + trailing tattered cloth tails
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
    this.lanternChain = new VerletChain(5, 7.5 * scale, x + facing * 46 * scale, y - 148 * scale, 1150 * scale, 0.96);
    this.backClothTail = new VerletChain(4, 12 * scale, x - facing * 14 * scale, y - 102 * scale, 700 * scale, 0.91);
    this.sleeveTail = new VerletChain(4, 11 * scale, x - facing * 34 * scale, y - 155 * scale, 740 * scale, 0.9);
  }

  reset(x: number, y: number, facing: 1 | -1 = -1): void {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.walkPhase = 0;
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
    this.bellSprings = [new SpringValue(), new SpringValue(), new SpringValue(), new SpringValue()];
    this.lanternChain.reset(5, x + facing * 46 * this.scale, y - 148 * this.scale);
    this.backClothTail.reset(4, x - facing * 14 * this.scale, y - 102 * this.scale);
    this.sleeveTail.reset(4, x - facing * 34 * this.scale, y - 155 * this.scale);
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
    this.haloSpring.impulse(dir * 2.1);
    this.robeSpring.impulse(dir * 4.6);
    this.tabardSpring.impulse(dir * 5.2);
    this.bellSprings.forEach((b, idx) => b.impulse(dir * (4.1 + idx * 0.45)));
    this.lanternChain.impulseTip(-dir * 18 * this.scale, -3 * this.scale);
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
    this.bellSprings[0].impulse(-3.2);
    this.bellSprings[1].impulse(-2.2);
    this.bellSprings[2].impulse(2.2);
    this.bellSprings[3].impulse(3.2);
    this.robeSpring.impulse(this.facing * 2.5);
  }

  /** Effective visual posture resolved from explicit poseMode OR dynamic movement/cast state */
  getResolvedPose(): 'FRONT' | 'SIDE' | 'BACK' | 'COMBAT' {
    if (this.poseMode !== 'AUTO') return this.poseMode;
    if (this.state === 'CAST_FIREBALL' || this.finalFlameMix > 0.25) return 'COMBAT';
    if (Math.abs(this.vx) > 22) return 'SIDE';
    return 'COMBAT';
  }

  /** Computes hierarchical bone joints tailored accurately to FRONT, SIDE, BACK, and COMBAT poses */
  private computeJoints(time: number) {
    const pose = this.getResolvedPose();
    const isMoving = Math.abs(this.vx) > 14;
    const stride = this.walkPhase;
    const isGroundedWalk = this.locomotion === 'GROUND_WALK' || this.poseMode !== 'AUTO';

    const hoverLift =
      this.locomotion === 'HOVER' && this.poseMode === 'AUTO'
        ? -14 + Math.sin(time * 2.1) * (4.2 + this.finalFlameMix * 3)
        : isGroundedWalk && isMoving
        ? -Math.abs(Math.sin(stride)) * 6
        : Math.sin(time * 2.0) * 1.4;

    const crouchY = pose === 'COMBAT' ? 14 : pose === 'SIDE' ? 3 : 0;
    const lean =
      this.castLean * 14 +
      this.hitRecoil * Math.max(0, this.hitTimer / 0.42) * 16 +
      clamp(this.vx * 0.04, -12, 12) +
      (pose === 'COMBAT' ? 12 : pose === 'SIDE' ? 5 : 0);
    const rise = this.state === 'CAST_FIREBALL' ? -10 * this.castCharge : 0;

    // Exact ~5.8–6.0 head canonical "Stickman - Game Style" proportions from reference sheet (~246px tall vs 41px skull!)
    const hips: Vec2 = { x: lean * 0.28, y: -108 + hoverLift + crouchY + rise };
    const spine: Vec2 = { x: lean * 0.62, y: -146 + hoverLift + crouchY + rise };
    const chest: Vec2 = { x: lean * 0.95, y: -182 + hoverLift + crouchY + rise };
    const neck: Vec2 = { x: lean * 1.05, y: -196 + hoverLift + crouchY + rise };
    const head: Vec2 = { x: lean * 1.12, y: -218 + hoverLift + crouchY + rise };

    // === Casting Arm (screen-left on Front, thrust outward on Combat Pose!) ===
    const rShoulder: Vec2 = {
      x: chest.x + (pose === 'SIDE' ? 2 : pose === 'BACK' ? -14 : -13),
      y: chest.y + 7,
    };
    const idleFloat = Math.sin(time * 2.4 + 0.7) * 3.0;
    let clawTarget: Vec2;
    if (this.state === 'CAST_FIREBALL') {
      clawTarget = {
        x: chest.x - 42 + this.castThrust * 110 + this.castRaise * 22,
        y: chest.y + 48 - this.castRaise * 92 + this.castThrust * 20 + idleFloat,
      };
    } else if (pose === 'COMBAT') {
      clawTarget = {
        x: chest.x - 62,
        y: chest.y + 44 + idleFloat,
      };
    } else if (pose === 'SIDE') {
      const sw = isMoving ? Math.sin(stride) * 16 : 0;
      clawTarget = {
        x: chest.x - 24 - sw,
        y: chest.y + 66 + Math.abs(sw) * 0.2 + idleFloat,
      };
    } else if (pose === 'BACK') {
      clawTarget = {
        x: chest.x - 24,
        y: chest.y + 68 + idleFloat,
      };
    } else {
      // FRONT: slightly fanned ominous lowered claw arm
      clawTarget = {
        x: chest.x - 36,
        y: chest.y + 56 + idleFloat,
      };
    }
    const rIK = solveTwoBoneIK(rShoulder, clawTarget, 36, 36, -1);

    // === Lantern Arm (screen-right on Front & Combat Pose, lifted softly holding iron chain!) ===
    const lShoulder: Vec2 = {
      x: chest.x + (pose === 'SIDE' ? 4 : pose === 'BACK' ? 14 : 13),
      y: chest.y + 7,
    };
    let lTarget: Vec2;
    if (this.state === 'CAST_FIREBALL') {
      lTarget = {
        x: chest.x + 56 - this.castThrust * 12,
        y: chest.y + 34 + Math.sin(time * 2.1 + 0.5) * 3 - this.castCharge * 8,
      };
    } else if (pose === 'COMBAT') {
      lTarget = {
        x: chest.x + 54,
        y: chest.y + 24 + Math.sin(time * 2.1 + 0.5) * 2.5,
      };
    } else if (pose === 'SIDE') {
      lTarget = {
        x: chest.x + 30 + (isMoving ? Math.sin(stride + Math.PI) * 12 : 0),
        y: chest.y + 42 + Math.sin(time * 2.2) * 2.5,
      };
    } else if (pose === 'BACK') {
      lTarget = {
        x: chest.x + 28,
        y: chest.y + 46 + Math.sin(time * 2.0) * 2,
      };
    } else {
      // FRONT
      lTarget = {
        x: chest.x + 39,
        y: chest.y + 36 + Math.sin(time * 2.1 + 0.4) * 2.5,
      };
    }
    const lIK = solveTwoBoneIK(lShoulder, lTarget, 32, 32, 1);

    // === Stickman Legs (wide planted combat stance OR natural walking strides OR idle front/back!) ===
    const lHip: Vec2 = { x: hips.x + (pose === 'SIDE' ? 2 : 6), y: hips.y + 2 };
    const rHip: Vec2 = { x: hips.x + (pose === 'SIDE' ? -2 : -6), y: hips.y + 2 };

    let lFootTarget: Vec2;
    let rFootTarget: Vec2;

    if (isMoving && this.locomotion === 'GROUND_WALK') {
      const sL = Math.sin(stride);
      const sR = Math.sin(stride + Math.PI);
      const liftL = Math.max(0, -Math.cos(stride)) * 18;
      const liftR = Math.max(0, -Math.cos(stride + Math.PI)) * 18;
      lFootTarget = { x: hips.x + sL * 26, y: -2 - liftL };
      rFootTarget = { x: hips.x + sR * 26, y: -2 - liftR };
    } else if (isMoving && this.locomotion === 'HOVER') {
      const trail = clamp(-this.vx * 0.14 * this.facing, -18, 18);
      lFootTarget = { x: hips.x + 15 + trail, y: -14 + hoverLift * 0.3 };
      rFootTarget = { x: hips.x - 16 + trail, y: -11 + hoverLift * 0.3 };
    } else if (pose === 'COMBAT') {
      // Exact wide grounded Combat Pose from official sheet!
      lFootTarget = { x: hips.x + 30, y: -2 };
      rFootTarget = { x: hips.x - 42, y: -2 };
    } else if (pose === 'SIDE') {
      lFootTarget = { x: hips.x + 11, y: -2 };
      rFootTarget = { x: hips.x - 14, y: -2 };
    } else {
      // FRONT & BACK symmetrical planted A-stance
      lFootTarget = { x: hips.x + 18, y: -2 };
      rFootTarget = { x: hips.x - 18, y: -2 };
    }

    const legBendDir = pose === 'COMBAT' ? 1 : pose === 'SIDE' ? -1 : -1;
    const lLegIK = solveTwoBoneIK(lHip, lFootTarget, 55, 55, pose === 'COMBAT' ? -1 : legBendDir);
    const rLegIK = solveTwoBoneIK(rHip, rFootTarget, 55, 55, legBendDir);

    return {
      pose,
      hoverLift,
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
          this.bellSprings.forEach((b, idx) => b.impulse(-this.facing * (3.6 + idx * 0.3)));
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
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * 7.2);
      if (Math.abs(moveInput) > 0.05) {
        if (autoFace) this.facing = moveInput > 0 ? 1 : -1;
        this.walkPhase += Math.abs(this.vx) * safeDt * 0.048;
        this.state = this.locomotion === 'GROUND_WALK' ? 'WALK_MOVE' : 'HOVER_MOVE';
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

    // Update damped springs for robe, crimson tabard, halo & 4 temple bells
    const wind = Math.sin(time * 2.4) * (0.18 + this.finalFlameMix * 0.3) + Math.cos(time * 1.3) * 0.09;
    const drag = -clamp(accelX * 0.0032, -0.7, 0.7);
    this.robeSpring.update(safeDt, drag + wind * 0.4 - this.castLean * 0.2 * this.facing, 36, 4.8, 0.9);
    this.tabardSpring.update(safeDt, drag * 1.15 + wind * 0.56, 30, 4.2, 1.0);
    this.haloSpring.update(safeDt, clamp(-accelX * 0.0003, -0.07, 0.07) + Math.sin(time * 1.05) * 0.022, 28, 5.2, 0.24);
    for (let i = 0; i < 4; i++) {
      const targetBell =
        clamp(-accelX * 0.0017, -0.45, 0.45) +
        Math.sin(time * (2.15 + i * 0.28) + i * 1.4) * (0.08 + this.finalFlameMix * 0.09);
      this.bellSprings[i].update(safeDt, targetBell, 22 + i * 2.5, 3.0, 0.68);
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

    const breezeX = Math.sin(time * 2.4) * (16 + this.finalFlameMix * 32) * this.scale - this.vx * 0.52;
    this.lanternChain.update(safeDt, this.lanternHandWorld.x, this.lanternHandWorld.y, breezeX * 0.55);
    this.backClothTail.update(
      safeDt,
      this.x + (j.hips.x - 14) * this.facing * this.scale,
      this.y + (j.hips.y + 18) * this.scale,
      breezeX - 24 * this.facing
    );
    this.sleeveTail.update(
      safeDt,
      this.x + j.rElbow.x * this.facing * this.scale,
      this.y + (j.rElbow.y + 8) * this.scale,
      breezeX * 0.72
    );

    // Subtle rising embers from skull crown flame, lantern & glowing claws
    const showCrownFire = j.pose === 'SIDE' || j.pose === 'COMBAT' || this.finalFlameMix > 0.1 || this.castCharge > 0.05;
    const spawnRate = this.finalFlame ? 0.6 : this.castCharge > 0.1 ? 0.5 : showCrownFire ? 0.24 : 0.12;
    if (Math.random() < spawnRate && this.embers.length < 48) {
      const tip = this.lanternChain.nodes[this.lanternChain.nodes.length - 1];
      const src = Math.random();
      const ex =
        src < 0.4 && showCrownFire
          ? this.x + (Math.random() - 0.5) * 28 * this.scale
          : src < 0.85 && tip
          ? tip.x + (Math.random() - 0.5) * 14 * this.scale
          : this.castHandWorld.x + (Math.random() - 0.5) * 10 * this.scale;
      const ey =
        src < 0.4 && showCrownFire
          ? this.y - 245 * this.scale
          : src < 0.85 && tip
          ? tip.y + 16 * this.scale
          : this.castHandWorld.y;
      this.embers.push({
        x: ex,
        y: ey,
        vx: (Math.random() - 0.5) * 24 - this.vx * 0.2,
        vy: -36 - Math.random() * 68,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.65,
        size: 1.5 + Math.random() * 2.2,
        color: Math.random() < 0.35 ? '#fff3b8' : Math.random() < 0.7 ? '#ff9432' : '#e03e1f',
      });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life += safeDt;
      e.x += (e.vx + Math.sin(time * 5 + i) * 10) * safeDt;
      e.y += e.vy * safeDt;
      if (e.life >= e.maxLife) this.embers.splice(i, 1);
    }
  }

  private drawBronzeBell(ctx: CanvasRenderingContext2D, bx: number, len: number, rWidth: number, angle: number): void {
    ctx.save();
    ctx.translate(bx, 3);
    ctx.rotate(angle);
    ctx.strokeStyle = '#1f110c';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, len);
    ctx.stroke();

    const bg = ctx.createLinearGradient(-rWidth, len, rWidth, len + rWidth * 2.2);
    bg.addColorStop(0, '#d8a670');
    bg.addColorStop(0.55, '#92603a');
    bg.addColorStop(1, '#472a19');
    const h = rWidth * 2.2;
    ctx.beginPath();
    ctx.moveTo(-rWidth, len + h);
    ctx.quadraticCurveTo(-rWidth * 0.85, len + 2, 0, len);
    ctx.quadraticCurveTo(rWidth * 0.85, len + 2, rWidth, len + h);
    ctx.closePath();
    fillWithInkTexture(ctx, bg, '#140a07', 1.8, 0.42);
    ctx.fillStyle = '#2e1810';
    ctx.beginPath();
    ctx.arc(0, len + h + 1.5, rWidth * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawEmberClawHand(
    ctx: CanvasRenderingContext2D,
    hand: Vec2,
    clawDir: number,
    time: number,
    spreadFactor = 1.0,
    backDim = false
  ): void {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(clawDir);

    // Wrist glow shading from dark-black into seared ember crimson
    ctx.fillStyle = backDim ? '#331110' : '#421210';
    ctx.strokeStyle = '#120707';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(4, 0, 7.2, 4.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Long slender hooked crimson talons matching sheet (`Front`, `Side`, `Combat Pose`)
    const digits: Array<{ a: number; l1: number; l2: number; w: number }> = [
      { a: -0.62 * spreadFactor, l1: 8.5, l2: 8.5, w: 2.0 },
      { a: -0.24 * spreadFactor, l1: 12.5, l2: 14, w: 2.4 },
      { a: 0.04 * spreadFactor, l1: 13.5, l2: 15, w: 2.4 },
      { a: 0.34 * spreadFactor, l1: 11.5, l2: 12, w: 2.1 },
    ];
    digits.forEach((dg, idx) => {
      const flex = Math.sin(time * 4.2 + idx) * 0.06 + this.castCharge * 0.2 - this.castThrust * 0.16;
      const kx = 8 + Math.cos(dg.a + flex * 0.5) * dg.l1;
      const ky = Math.sin(dg.a + flex * 0.5) * dg.l1 * 0.85;
      const tx = kx + Math.cos(dg.a + 0.4 + flex) * dg.l2;
      const ty = ky + Math.sin(dg.a + 0.4 + flex) * dg.l2;
      const cg = ctx.createLinearGradient(6, 0, tx, ty);
      cg.addColorStop(0, '#3e1210');
      cg.addColorStop(0.5, '#cc2c1a');
      cg.addColorStop(1, this.finalFlameMix > 0.3 || this.castCharge > 0.2 ? '#ffe285' : '#ff5524');
      ctx.strokeStyle = cg;
      ctx.lineWidth = dg.w;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(7, Math.sin(dg.a) * 2.8);
      ctx.lineTo(kx, ky);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    });

    if (this.castCharge > 0.04) {
      drawCastingMagicTendrils(ctx, 18, 0, this.castCharge, time);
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
  }

  render(opts: AshenKeeperRenderOpts): void {
    const { ctx, groundY, time, showBones = false } = opts;
    const j = this.computeJoints(time);
    const ff = this.finalFlameMix;
    const intensity = 1 + ff * 0.55 + this.castCharge * 0.45;
    const isBack = j.pose === 'BACK';
    const isSide = j.pose === 'SIDE';
    const isCombat = j.pose === 'COMBAT';

    // 1. Ground contact shadow + subtle warm firelight reflection from lantern
    const hoverDist = clamp(groundY - this.y, 0, 80);
    const shadowAlpha = clamp(0.62 - hoverDist * 0.004, 0.24, 0.62);
    ctx.save();
    ctx.fillStyle = `rgba(8, 4, 5, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(
      this.x,
      groundY + 3,
      (isCombat ? 56 : isSide ? 34 : 42) * this.scale,
      (8.5 - hoverDist * 0.03) * this.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    const lTip = this.lanternChain.nodes[this.lanternChain.nodes.length - 1];
    if (lTip) {
      const gPool = ctx.createRadialGradient(lTip.x, groundY, 4, lTip.x, groundY, 68 * this.scale);
      gPool.addColorStop(0, `rgba(255, 132, 42, ${0.22 + ff * 0.14})`);
      gPool.addColorStop(1, 'rgba(255, 72, 18, 0)');
      ctx.fillStyle = gPool;
      ctx.beginPath();
      ctx.ellipse(lTip.x, groundY + 2, 68 * this.scale, 13 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Supernatural atmospheric aura (subtle unless Final Flame or Casting!)
    if (ff > 0.05 || this.castCharge > 0.05) {
      ctx.save();
      const auraR = (110 + ff * 68 + this.castCharge * 86) * this.scale;
      const aura = ctx.createRadialGradient(
        this.x,
        this.y - 180 * this.scale,
        10,
        this.x,
        this.y - 180 * this.scale,
        auraR
      );
      aura.addColorStop(0, `rgba(255, 108, 32, ${0.14 + ff * 0.34 + this.castCharge * 0.38})`);
      aura.addColorStop(0.55, `rgba(148, 26, 16, ${0.1 + ff * 0.18})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(this.x, this.y - 180 * this.scale, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Trailing tattered Verlet cloth strips behind body (subtle warm burnt-taupe matching reference!)
    if (!isBack) {
      drawVerletRibbon(ctx, this.backClothTail, 9 * this.scale, 2 * this.scale, '#4b2d24', '#120807');
      drawVerletRibbon(ctx, this.sleeveTail, 8 * this.scale, 1.8 * this.scale, '#5e392d', '#120807');
    }

    // Enter Keeper root space
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * this.scale, this.scale);

    // ===== FINAL FLAME & CAST CHARGE BACK FLAMES ONLY (keeps calm Front/Side/Back crisp!) =====
    const flameWind = clamp(-this.vx * 0.0022 * this.facing, -0.45, 0.45);
    if (ff > 0.06 || this.castCharge > 0.12) {
      const fScale = Math.max(ff, this.castCharge * 0.85);
      const backFlames: Array<{ x: number; y: number; w: number; h: number; a: number; s: number }> = [
        { x: j.chest.x - 28, y: j.chest.y + 4, w: 56 * fScale, h: 98 * fScale, a: -0.24 + flameWind, s: 1.4 },
        { x: j.chest.x + 28, y: j.chest.y + 2, w: 54 * fScale, h: 94 * fScale, a: 0.22 + flameWind, s: 2.7 },
        { x: j.chest.x - 42, y: j.chest.y - 34, w: 54 * fScale, h: 106 * fScale, a: -0.38 + flameWind, s: 3.9 },
        { x: j.chest.x + 42, y: j.chest.y - 32, w: 52 * fScale, h: 102 * fScale, a: 0.36 + flameWind, s: 5.1 },
      ];
      backFlames.forEach((bf) => {
        webglFire.drawFirePlume(ctx, bf.x, bf.y, bf.w, bf.h, time, flameWind * 0.9, intensity, bf.s, bf.a);
      });
    }

    // ===== BACK_HALO (radial spoked broken bronze temple wheel + tall vertical crown spear + 4 hanging bells!) =====
    ctx.save();
    const haloCenterY = j.head.y + 4;
    ctx.translate(j.head.x + (isSide ? -10 : 0), haloCenterY);
    ctx.rotate(this.haloSpring.value);
    if (isSide) {
      // Side profile shows temple-wheel turned 3/4 obliquely behind skull!
      ctx.scale(0.46, 0.98);
      ctx.rotate(-0.14);
    }

    if (ff > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hg = ctx.createRadialGradient(0, 0, 24, 0, 0, 84);
      hg.addColorStop(0, `rgba(255, 146, 36, ${ff * 0.5})`);
      hg.addColorStop(0.65, `rgba(220, 48, 16, ${ff * 0.32})`);
      hg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(0, 0, 84, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawCachedPart(ctx, getKeeperHaloPart(), 0, 0);

    // FOUR weathered bronze temple bells suspended from the wheel crossbar (matching official Front/Back sheet!)
    this.drawBronzeBell(ctx, -78, 18, 7.6, this.bellSprings[0].value);
    this.drawBronzeBell(ctx, -56, 12, 5.4, this.bellSprings[1].value);
    if (!isSide) {
      this.drawBronzeBell(ctx, 56, 12, 5.4, this.bellSprings[2].value);
      this.drawBronzeBell(ctx, 78, 18, 7.6, this.bellSprings[3].value);
    }
    ctx.restore();

    // If SIDE pose: crisp organic crown flame licks backward behind skull before torso/head
    if (isSide) {
      webglFire.drawFirePlume(
        ctx,
        j.head.x - 16,
        j.head.y + 4,
        42,
        74 + ff * 26,
        time,
        -0.36 + flameWind,
        intensity * 0.95,
        3.2,
        -0.46
      );
    }

    // ===== LEG_SYSTEM (crisp tapered pure black stickman legs matching sheet!) =====
    drawConnectedLimb(ctx, j.rHip, j.rKnee, j.rFoot, {
      upperWidth: 6.2,
      lowerWidth: 4.8,
      upperColor: '#0e0809',
      lowerColor: '#0b0607',
      highlightColor: '#241717',
    });
    drawConnectedLimb(ctx, j.lHip, j.lKnee, j.lFoot, {
      upperWidth: 6.2,
      lowerWidth: 4.8,
      upperColor: '#120a0b',
      lowerColor: '#0d0708',
      highlightColor: '#2a1a1a',
    });
    drawArticulatedFoot(ctx, j.rFoot, isCombat ? 0.08 : 0.14, 12, 4.6, '#0b0607');
    drawArticulatedFoot(ctx, j.lFoot, isCombat ? 0.1 : 0.14, 12, 4.6, '#0d0708');

    // ===== SHREDDED WARM BURNT-TAUPE / ASH ROBES & COAT-TAILS =====
    const rSw = this.robeSpring.value * 20;
    const tSw = this.tabardSpring.value * 22;

    // Back coat skirt flaring jaggedly outward around hips & thighs
    const robeGrad = ctx.createLinearGradient(-34, j.chest.y, 34, j.hips.y + 68);
    robeGrad.addColorStop(0, '#6e4738');
    robeGrad.addColorStop(0.5, '#472c23');
    robeGrad.addColorStop(1, '#231311');

    ctx.beginPath();
    if (isSide) {
      // Swept jagged profile skirt flaring backward cleanly
      ctx.moveTo(j.chest.x - 10, j.chest.y + 4);
      ctx.lineTo(j.chest.x + 12, j.chest.y + 4);
      ctx.lineTo(j.hips.x + 14 + rSw * 0.3, j.hips.y + 38);
      ctx.lineTo(j.hips.x + 4 + rSw * 0.5, j.hips.y + 62);
      ctx.lineTo(j.hips.x - 8 + rSw * 0.45, j.hips.y + 46);
      ctx.lineTo(j.hips.x - 26 + rSw * 0.68, j.hips.y + 72);
      ctx.lineTo(j.hips.x - 36 + rSw * 0.72, j.hips.y + 44);
      ctx.lineTo(j.hips.x - 46 + rSw * 0.8, j.hips.y + 60);
      ctx.lineTo(j.hips.x - 26 + rSw * 0.45, j.hips.y + 18);
    } else {
      // Symmetrical jagged split front/back skirt strips (matching Front, Back & Combat Pose!)
      ctx.moveTo(j.chest.x - 14, j.chest.y + 4);
      ctx.lineTo(j.chest.x + 14, j.chest.y + 4);
      ctx.lineTo(j.hips.x + 26 + rSw * 0.45, j.hips.y + 32);
      ctx.lineTo(j.hips.x + 38 + rSw * 0.75, j.hips.y + 58);
      ctx.lineTo(j.hips.x + 19 + rSw * 0.48, j.hips.y + 40);
      ctx.lineTo(j.hips.x + 13 + rSw * 0.6, j.hips.y + 64);
      ctx.lineTo(j.hips.x + rSw * 0.3, j.hips.y + 42);
      ctx.lineTo(j.hips.x - 13 + rSw * 0.6, j.hips.y + 66);
      ctx.lineTo(j.hips.x - 20 + rSw * 0.45, j.hips.y + 38);
      ctx.lineTo(j.hips.x - 38 + rSw * 0.75, j.hips.y + 56);
      ctx.lineTo(j.hips.x - 25 + rSw * 0.4, j.hips.y + 24);
    }
    ctx.closePath();
    fillWithInkTexture(ctx, robeGrad, '#100707', 2.2, 0.52);

    // Cloth fold lines
    ctx.strokeStyle = 'rgba(18, 8, 7, 0.48)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(j.chest.x - 5, j.chest.y + 18);
    ctx.quadraticCurveTo(j.hips.x - 9, j.hips.y + 14, j.hips.x - 22 + rSw * 0.5, j.hips.y + 44);
    if (!isSide) {
      ctx.moveTo(j.chest.x + 6, j.chest.y + 18);
      ctx.quadraticCurveTo(j.hips.x + 9, j.hips.y + 14, j.hips.x + 22 + rSw * 0.5, j.hips.y + 44);
    }
    ctx.stroke();

    // ===== RIGHT ARM (PURE BLACK STICKMAN FORE-WRIST + TORN BURNT-TAUPE SLEEVE + EMBER CLAWS) =====
    drawConnectedLimb(ctx, j.rShoulder, j.rElbow, j.rHand, {
      upperWidth: 5.2,
      lowerWidth: 4.5,
      upperColor: '#0e0708',
      lowerColor: '#120707',
      highlightColor: '#291515',
      rimColor: 'rgba(255, 110, 62, 0.28)',
    });

    // Iconic jagged torn taupe-brown sleeve draping ALONG shoulder -> elbow -> mid-forearm!
    const midForeX = lerp(j.rElbow.x, j.rHand.x, 0.54);
    const midForeY = lerp(j.rElbow.y, j.rHand.y, 0.54);
    ctx.beginPath();
    ctx.moveTo(j.rShoulder.x + 2, j.rShoulder.y - 4);
    ctx.lineTo(j.rElbow.x - 2, j.rElbow.y - 5);
    ctx.lineTo(midForeX, midForeY - 3);
    ctx.lineTo(midForeX - 6 + rSw * 0.25, midForeY + 24);
    ctx.lineTo(lerp(j.rElbow.x, midForeX, 0.5) - 2, lerp(j.rElbow.y, midForeY, 0.5) + 12);
    ctx.lineTo(j.rElbow.x - 8 + rSw * 0.3, j.rElbow.y + 34);
    ctx.lineTo(j.rElbow.x + 2, j.rElbow.y + 18);
    ctx.lineTo(j.rShoulder.x - 10 + rSw * 0.2, j.rShoulder.y + 24);
    ctx.closePath();
    fillWithInkTexture(ctx, '#674234', '#100707', 2.0, 0.46);

    const clawAngle =
      this.castThrust > 0.2
        ? 0.15
        : this.castRaise > 0.2
        ? -0.95
        : isCombat
        ? 2.48
        : isSide
        ? 1.9
        : 2.02;
    this.drawEmberClawHand(
      ctx,
      j.rHand,
      clawAngle,
      time,
      isCombat || this.castCharge > 0.1 ? 1.18 : 0.92,
      isBack
    );

    // ===== TORSO & X-WRAP & COWL & BELT =====
    if (isBack) {
      // BACK VIEW: draped shoulder mantle, narrow tapered back tunic & jagged trailing dorsal strips (no chest X-wrap or buckle)
      const backGrad = ctx.createLinearGradient(j.chest.x, j.chest.y, j.hips.x, j.hips.y + 52);
      backGrad.addColorStop(0, '#72493a');
      backGrad.addColorStop(0.55, '#4b2f26');
      backGrad.addColorStop(1, '#261411');
      ctx.beginPath();
      ctx.moveTo(j.chest.x - 15, j.chest.y + 2);
      ctx.lineTo(j.chest.x + 15, j.chest.y + 2);
      ctx.lineTo(j.hips.x + 14, j.hips.y + 14);
      ctx.lineTo(j.hips.x + 16 + rSw * 0.4, j.hips.y + 58);
      ctx.lineTo(j.hips.x + 5, j.hips.y + 38);
      ctx.lineTo(j.hips.x - 4 + rSw * 0.35, j.hips.y + 62);
      ctx.lineTo(j.hips.x - 16 + rSw * 0.3, j.hips.y + 44);
      ctx.lineTo(j.hips.x - 14, j.hips.y + 12);
      ctx.closePath();
      fillWithInkTexture(ctx, backGrad, '#100707', 2.2, 0.5);

      // Draped back collar hood fold
      ctx.beginPath();
      ctx.moveTo(j.chest.x - 21, j.chest.y + 8);
      ctx.quadraticCurveTo(j.chest.x, j.chest.y + 26, j.chest.x + 21, j.chest.y + 8);
      ctx.lineTo(j.chest.x + 14, j.chest.y - 6);
      ctx.lineTo(j.chest.x - 14, j.chest.y - 6);
      ctx.closePath();
      fillWithInkTexture(ctx, '#6b4536', '#100707', 2.2, 0.45);
    } else {
      // FRONT, SIDE & COMBAT POSE: Cinched tunic, X-wrap chest cloth, shoulder cowl, gold circular belt buckle & crimson tabard!
      const torsoW = isSide ? 10.5 : 13.5;
      const hipW = isSide ? 8 : 9.5;
      const torsoGrad = ctx.createLinearGradient(j.chest.x - torsoW, j.chest.y, j.hips.x + hipW, j.hips.y);
      torsoGrad.addColorStop(0, '#623d30');
      torsoGrad.addColorStop(1, '#301c19');
      ctx.beginPath();
      ctx.moveTo(j.chest.x - torsoW, j.chest.y + 4);
      ctx.lineTo(j.chest.x + torsoW, j.chest.y + 4);
      ctx.lineTo(j.hips.x + hipW, j.hips.y - 2);
      ctx.lineTo(j.hips.x - hipW, j.hips.y - 2);
      ctx.closePath();
      fillWithInkTexture(ctx, torsoGrad, '#100707', 2.1, 0.52);

      // Diagonal / X-wrapped cloth bands
      ctx.strokeStyle = '#7b503f';
      ctx.lineWidth = isSide ? 4.4 : 5.0;
      ctx.beginPath();
      ctx.moveTo(j.chest.x - torsoW + 2, j.chest.y + 8);
      ctx.lineTo(j.hips.x + hipW - 1, j.hips.y - 3);
      if (!isSide) {
        ctx.moveTo(j.chest.x + torsoW - 2, j.chest.y + 8);
        ctx.lineTo(j.hips.x - hipW + 1, j.hips.y - 3);
      }
      ctx.stroke();
      ctx.strokeStyle = '#140908';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(j.chest.x - torsoW + 2, j.chest.y + 5.5);
      ctx.lineTo(j.hips.x + hipW - 1, j.hips.y - 5.5);
      if (!isSide) {
        ctx.moveTo(j.chest.x + torsoW - 2, j.chest.y + 5.5);
        ctx.lineTo(j.hips.x - hipW + 1, j.hips.y - 5.5);
      }
      ctx.stroke();

      // Draped shoulder cowl collar covering neck seam naturally
      ctx.beginPath();
      ctx.moveTo(j.chest.x - (isSide ? 16 : 22), j.chest.y + 7);
      ctx.quadraticCurveTo(j.chest.x, j.chest.y + 23, j.chest.x + (isSide ? 16 : 22), j.chest.y + 7);
      ctx.lineTo(j.chest.x + (isSide ? 12 : 16), j.chest.y - 6);
      ctx.lineTo(j.chest.x - (isSide ? 12 : 16), j.chest.y - 6);
      ctx.closePath();
      fillWithInkTexture(ctx, '#684334', '#100707', 2.2, 0.45);

      // Crimson vertical torn center tabard with glowing diamond sigil!
      if (!isSide) {
        const tabGrad = ctx.createLinearGradient(j.hips.x, j.hips.y, j.hips.x, j.hips.y + 54);
        tabGrad.addColorStop(0, '#a83324');
        tabGrad.addColorStop(0.65, '#7a2119');
        tabGrad.addColorStop(1, '#46110f');
        ctx.beginPath();
        ctx.moveTo(j.hips.x - 8.5, j.hips.y + 2);
        ctx.lineTo(j.hips.x + 8.5, j.hips.y + 2);
        ctx.lineTo(j.hips.x + 11 + tSw * 0.55, j.hips.y + 38);
        ctx.lineTo(j.hips.x + 3.5 + tSw * 0.72, j.hips.y + 49);
        ctx.lineTo(j.hips.x + tSw * 0.45, j.hips.y + 41);
        ctx.lineTo(j.hips.x - 4.5 + tSw * 0.76, j.hips.y + 55);
        ctx.lineTo(j.hips.x - 10 + tSw * 0.52, j.hips.y + 36);
        ctx.closePath();
        fillWithInkTexture(ctx, tabGrad, '#140807', 2.0, 0.42);

        ctx.save();
        ctx.strokeStyle = ff > 0.2 ? '#ffe285' : '#ff8c34';
        ctx.shadowColor = '#ff5420';
        ctx.shadowBlur = 8 * intensity;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(j.hips.x + tSw * 0.4, j.hips.y + 14);
        ctx.lineTo(j.hips.x + 4.4 + tSw * 0.4, j.hips.y + 24);
        ctx.lineTo(j.hips.x + tSw * 0.4, j.hips.y + 34);
        ctx.lineTo(j.hips.x - 4.4 + tSw * 0.4, j.hips.y + 24);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }

      // Cinched waist strap & bronze/gold circular belt buckle!
      ctx.fillStyle = '#332018';
      ctx.strokeStyle = '#120a09';
      ctx.lineWidth = 1.8;
      ctx.fillRect(j.hips.x - (isSide ? 9 : 11), j.hips.y - 3.5, isSide ? 18 : 22, 6.5);
      ctx.strokeRect(j.hips.x - (isSide ? 9 : 11), j.hips.y - 3.5, isSide ? 18 : 22, 6.5);
      ctx.fillStyle = '#cc9858';
      ctx.beginPath();
      ctx.arc(j.hips.x + (isSide ? 5 : 0), j.hips.y, isSide ? 5.2 : 6.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a2216';
      ctx.beginPath();
      ctx.arc(j.hips.x + (isSide ? 5 : 0), j.hips.y, isSide ? 2.1 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle firelight bounce onto nearby left robe edge from lantern
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rBounce = ctx.createRadialGradient(j.lHand.x - 8, j.lHand.y + 16, 4, j.lHand.x - 8, j.lHand.y + 16, 56);
    rBounce.addColorStop(0, `rgba(255, 134, 38, ${0.22 + ff * 0.12})`);
    rBounce.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rBounce;
    ctx.beginPath();
    ctx.arc(j.lHand.x - 8, j.lHand.y + 16, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // ===== LEFT ARM (PURE STICKMAN ARM HOLDING CHAINED LANTERN!) =====
    drawConnectedLimb(ctx, j.lShoulder, j.lElbow, j.lHand, {
      upperWidth: 5.0,
      lowerWidth: 4.2,
      upperColor: '#0e0809',
      lowerColor: '#0d0708',
      highlightColor: '#291717',
      rimColor: 'rgba(255, 154, 62, 0.3)',
    });
    // Crimson-glowing clawed fingers gripping lantern top ring!
    ctx.save();
    ctx.translate(j.lHand.x, j.lHand.y);
    ctx.fillStyle = '#b82e18';
    ctx.strokeStyle = '#120707';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // ===== NECK & SCULPTED SKULL MASK (FRONT / SIDE PROFILE / BACK / COMBAT POSE) =====
    drawConnectedLimb(ctx, j.chest, j.neck, { x: j.neck.x, y: j.neck.y - 6 }, {
      upperWidth: 5.2,
      lowerWidth: 4.8,
      upperColor: '#0d0708',
      lowerColor: '#0b0607',
    });

    ctx.save();
    ctx.translate(j.head.x, j.head.y);

    // Temple skull flame ONLY in COMBAT POSE, CAST_FIREBALL, or FINAL FLAME (matches Combat Pose & calm Front/Back!)
    if (isCombat || ff > 0.08 || this.castCharge > 0.08) {
      webglFire.drawFirePlume(
        ctx,
        10,
        -8,
        36 + ff * 12,
        62 + ff * 24,
        time,
        0.18 + flameWind,
        intensity,
        4.4,
        0.24
      );
    }

    if (isBack) {
      // BACK POSE: dark smooth shadow back of skull matching sheet!
      const backSkull = ctx.createRadialGradient(-4, -5, 3, 0, 0, 22);
      backSkull.addColorStop(0, '#36231f');
      backSkull.addColorStop(0.65, '#1d1211');
      backSkull.addColorStop(1, '#0b0607');
      ctx.fillStyle = this.hitFlash > 0 ? '#fff5dc' : backSkull;
      ctx.strokeStyle = '#090506';
      ctx.lineWidth = 2.4;
      traceOrganicHead(ctx, 0, 0, 19.5, 20.5, 0.85);
      ctx.fill();
      ctx.stroke();
    } else if (isSide) {
      // SIDE PROFILE POSE: turned right/facing ivory skull with profile edge sigil & single sharp eye!
      const skGrad = ctx.createRadialGradient(4, -5, 3, -2, 0, 22);
      skGrad.addColorStop(0, '#f0e5d9');
      skGrad.addColorStop(0.65, '#cbbcad');
      skGrad.addColorStop(1, '#8c7767');
      ctx.fillStyle = this.hitFlash > 0 ? '#fff5dc' : skGrad;
      ctx.strokeStyle = '#140b09';
      ctx.lineWidth = 2.4;
      traceOrganicHead(ctx, 0, 0, 18.8, 20.5, 0.84);
      ctx.fill();
      ctx.stroke();

      // Profile brow red sigil
      ctx.save();
      ctx.fillStyle = '#d6331e';
      ctx.shadowColor = '#ff381e';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(11, -12);
      ctx.quadraticCurveTo(14.5, -7, 11, -3);
      ctx.quadraticCurveTo(8, -7, 11, -12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Single piercing narrowed profile crimson eye + cheek shadow
      ctx.fillStyle = '#180706';
      ctx.beginPath();
      ctx.ellipse(9.5, 1.5, 5.5, 3.0, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.fillStyle = '#ff4424';
      ctx.shadowColor = '#ff301a';
      ctx.shadowBlur = 10 * intensity;
      ctx.beginPath();
      ctx.ellipse(10.0, 1.5, 3.4, 1.7, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      // FRONT & COMBAT POSE: iconic rounded smooth ivory mask, hairline crack, diamond brow sigil, glowing eyes & stern mouth!
      const skGrad = ctx.createRadialGradient(-5, -6, 3, 0, 0, 22);
      skGrad.addColorStop(0, '#f3e9de');
      skGrad.addColorStop(0.65, '#dad0c5');
      skGrad.addColorStop(0.92, '#a38d7c');
      skGrad.addColorStop(1, '#947e6d');
      ctx.fillStyle = this.hitFlash > 0 ? '#fff5dc' : skGrad;
      ctx.strokeStyle = '#150c0a';
      ctx.lineWidth = 2.4;
      traceOrganicHead(ctx, 0, 0, 20, 21, 0.85);
      ctx.fill();
      ctx.stroke();

      // Hairline mask cracks matching official Front / Combat Pose sheet
      ctx.strokeStyle = 'rgba(48, 26, 20, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(8, -17);
      ctx.lineTo(5.5, -9);
      ctx.lineTo(9.5, -4);
      ctx.moveTo(-12, 8);
      ctx.lineTo(-7, 11);
      ctx.stroke();

      // Forehead crimson flame sigil (outlined teardrop + straight lower stem!)
      ctx.save();
      ctx.strokeStyle = ff > 0.35 ? '#ffb838' : '#d6331e';
      ctx.shadowColor = '#ff381e';
      ctx.shadowBlur = 8 * intensity;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -17);
      ctx.quadraticCurveTo(4.6, -10, 0, -4.5);
      ctx.quadraticCurveTo(-4.6, -10, 0, -17);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.lineTo(0, -0.5);
      ctx.stroke();
      ctx.restore();

      // Sharp angled dark-rimmed almond eyes with bright glowing red centers
      const eyeLookX = isCombat ? 1.2 : 0;
      ctx.fillStyle = '#190706';
      ctx.beginPath();
      ctx.ellipse(-7.0 + eyeLookX, 2.5, 5.8, 3.3, 0.28, 0, Math.PI * 2);
      ctx.ellipse(7.0 + eyeLookX, 2.5, 5.8, 3.3, -0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.shadowColor = ff > 0.25 ? '#ffae38' : '#ff301a';
      ctx.shadowBlur = 11 * intensity;
      ctx.fillStyle = ff > 0.45 ? '#ffe484' : '#ff4222';
      ctx.beginPath();
      ctx.ellipse(-7.0 + eyeLookX, 2.5, 3.8, 1.9, 0.28, 0, Math.PI * 2);
      ctx.ellipse(7.0 + eyeLookX, 2.5, 3.8, 1.9, -0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (ff > 0.45) {
        ctx.fillStyle = '#240b09';
        ctx.strokeStyle = '#ff6b28';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-6.5, 11.5);
        ctx.lineTo(-2.5, 14.2);
        ctx.lineTo(0, 11.5);
        ctx.lineTo(2.5, 14.2);
        ctx.lineTo(6.5, 11.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#2a1612';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4.5 + eyeLookX, 12);
        ctx.quadraticCurveTo(0 + eyeLookX, 9.6, 4.5 + eyeLookX, 12);
        ctx.stroke();
      }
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
      ctx.scale(this.scale * 0.88, this.scale * 0.88);

      const glowR = (38 + Math.sin(time * 12) * 3.5) * intensity;
      const lGlow = ctx.createRadialGradient(0, 22, 3, 0, 22, glowR);
      lGlow.addColorStop(0, 'rgba(255, 246, 198, 0.92)');
      lGlow.addColorStop(0.4, 'rgba(255, 134, 34, 0.52)');
      lGlow.addColorStop(1, 'rgba(255, 62, 16, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(0, 22, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Ornate bronze lantern dome
      ctx.fillStyle = '#5c3c28';
      ctx.strokeStyle = '#140b09';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-15, 10);
      ctx.quadraticCurveTo(-11, -2, 0, -4);
      ctx.quadraticCurveTo(11, -2, 15, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm amber internal flame window
      const paneGrad = ctx.createLinearGradient(0, 10, 0, 38);
      paneGrad.addColorStop(0, '#ffe074');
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

      // Subtle inner flickering hearth fire tongue matching sheet (`Front`, `Side`, `Combat Pose`)
      const flk = Math.sin(time * 15) * 2.2;
      ctx.fillStyle = '#fffce2';
      ctx.beginPath();
      ctx.moveTo(-4.8, 35);
      ctx.quadraticCurveTo(-2, 18 + flk, 0, 12 + flk);
      ctx.quadraticCurveTo(3, 20, 4.8, 35);
      ctx.closePath();
      ctx.fill();

      // Cage bars + bottom finial
      ctx.strokeStyle = '#24140e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4.5, 10);
      ctx.quadraticCurveTo(-5.5, 24, -3.8, 38);
      ctx.moveTo(4.5, 10);
      ctx.quadraticCurveTo(5.5, 24, 3.8, 38);
      ctx.stroke();
      ctx.fillStyle = '#5c3c28';
      ctx.strokeStyle = '#140b09';
      ctx.lineWidth = 2.0;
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
