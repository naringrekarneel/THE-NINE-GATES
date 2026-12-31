import {
  FootLockSolver,
  LocomotionProfile,
  RigAction,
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
} from './Skeleton2D';

/**
 * RECONSTRUCTED DEMON ARMY RIGS (Zero flat torso cutouts, zero floating legs!)
 * Directly embodies every character on charactersdesign/demon_soldiers.jpg:
 * - scout / alpha_scout: Hunched agile skirmisher, exposed ribcage + skull pauldron + barbed Verlet tail + twin serrated daggers
 * - spearman: Upright disciplined infantry, riveted horned iron nasal helm, bronze cuirass + spiked pauldron, fur boots, long ribboned spear & spiked round shield
 * - archer: Hooded agile vanguard, flaming horns piercing cowl, Verlet tattered cape, back quiver, ankle flames, bone bow w/ taut bowstring & knocked burning arrow
 * - guard: Towering broad heavy brute, massive thick horns & underbite tusks, crossed chest straps, spiked pauldrons/bracers/cuffs, hip trophy skulls & two-handed blazing morningstar mace
 */

export type DemonRole = 'scout' | 'spearman' | 'archer' | 'guard' | 'alpha_scout';

const DEMON_PROFILES: Record<DemonRole, LocomotionProfile> = {
  scout: {
    strideLen: 26,
    stepHeight: 16,
    cycleRate: 2.9,
    bobAmp: 5.5,
    hipDrop: 4,
    forwardLean: 13,
    armSwing: 18,
    hunch: 11,
    baseStanceHalf: 18,
    upperLegLen: 33,
    lowerLegLen: 34,
    upperArmLen: 24,
    lowerArmLen: 24,
    torsoLen: 46,
    neckLen: 7,
  },
  alpha_scout: {
    strideLen: 28,
    stepHeight: 17,
    cycleRate: 3.1,
    bobAmp: 6.0,
    hipDrop: 4,
    forwardLean: 14,
    armSwing: 20,
    hunch: 12,
    baseStanceHalf: 18,
    upperLegLen: 35,
    lowerLegLen: 36,
    upperArmLen: 25,
    lowerArmLen: 25,
    torsoLen: 49,
    neckLen: 7,
  },
  spearman: {
    strideLen: 24,
    stepHeight: 13,
    cycleRate: 2.2,
    bobAmp: 3.4,
    hipDrop: 3,
    forwardLean: 7,
    armSwing: 13,
    hunch: 2,
    baseStanceHalf: 17,
    upperLegLen: 39,
    lowerLegLen: 39,
    upperArmLen: 27,
    lowerArmLen: 27,
    torsoLen: 59,
    neckLen: 8,
  },
  archer: {
    strideLen: 25,
    stepHeight: 14,
    cycleRate: 2.55,
    bobAmp: 4.0,
    hipDrop: 3,
    forwardLean: 9,
    armSwing: 15,
    hunch: 4,
    baseStanceHalf: 16,
    upperLegLen: 38,
    lowerLegLen: 38,
    upperArmLen: 26,
    lowerArmLen: 26,
    torsoLen: 55,
    neckLen: 8,
  },
  guard: {
    strideLen: 22,
    stepHeight: 11,
    cycleRate: 1.55,
    bobAmp: 6.2,
    hipDrop: 5,
    forwardLean: 10,
    armSwing: 12,
    hunch: 6,
    baseStanceHalf: 22,
    upperLegLen: 42,
    lowerLegLen: 43,
    upperArmLen: 32,
    lowerArmLen: 31,
    torsoLen: 68,
    neckLen: 8,
  },
};

export interface DemonRenderOpts {
  ctx: CanvasRenderingContext2D;
  time: number;
  action: RigAction;
  actionProg?: number;
  facing: 1 | -1;
  telegraph?: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM';
  flash?: number;
  alpha?: number;
  showBones?: boolean;
}

export class DemonCharacterRig {
  readonly role: DemonRole;
  readonly profile: LocomotionProfile;
  scale: number;

  private gait = new FootLockSolver();
  private clothSpring = new SpringValue();
  private weaponSpring = new SpringValue();
  private tailChain: VerletChain;
  private worldX = 0;
  private worldY = 0;
  private turnTimer = 0;
  private arrowSocketWorld: Vec2 = { x: 0, y: 0 };

  constructor(role: DemonRole, scale = 1.0) {
    this.role = role;
    this.profile = DEMON_PROFILES[role];
    this.scale = scale;
    const linkCount = role === 'scout' || role === 'alpha_scout' ? 6 : 5;
    this.tailChain = new VerletChain(linkCount, 10 * scale, 0, -90 * scale, 740 * scale, 0.9);
  }

  getArrowSocketWorld(): Vec2 {
    return this.arrowSocketWorld;
  }

  triggerTurn(): void {
    this.turnTimer = 0.22;
    this.clothSpring.impulse(-3.0);
  }

  impulse(dir: number): void {
    this.clothSpring.impulse(dir * 4.2);
    this.weaponSpring.impulse(dir * 3.6);
    this.tailChain.impulseTip(-dir * 16, -6);
  }

  update(dt: number, time: number, x: number, y: number, vx: number, facing: 1 | -1, action: RigAction): void {
    const safeDt = Math.min(dt, 0.04);
    this.worldX = x;
    this.worldY = y;
    const isMoving = action === 'WALK' || action === 'RUN';
    this.gait.update(safeDt, isMoving ? vx : 0, facing, this.profile, action === 'RUN');
    if (this.turnTimer > 0) this.turnTimer = Math.max(0, this.turnTimer - safeDt);

    const drag = -clamp(vx * 0.0028, -0.65, 0.65) + Math.sin(time * 3.1) * 0.14;
    this.clothSpring.update(safeDt, drag, 38, 5.0, 0.95);
    this.weaponSpring.update(safeDt, -clamp(vx * 0.0014, -0.35, 0.35), 40, 5.8, 0.7);

    const legH = this.profile.upperLegLen + this.profile.lowerLegLen;
    const anchorX =
      this.role === 'archer'
        ? x - facing * 14 * this.scale
        : x - facing * 12 * this.scale;
    const anchorY =
      this.role === 'archer'
        ? y - (legH + this.profile.torsoLen - 8) * this.scale
        : y - (legH - 2) * this.scale;
    const breeze = -vx * 0.75 + Math.sin(time * 3.4) * 32 - facing * 42;
    this.tailChain.update(safeDt, anchorX, anchorY, breeze);
  }

  render(opts: DemonRenderOpts): void {
    const {
      ctx,
      time,
      action,
      actionProg = 0,
      facing,
      telegraph = '',
      flash = 0,
      alpha = 1,
      showBones = false,
    } = opts;

    const p = this.profile;
    const legH = p.upperLegLen + p.lowerLegLen;
    const sample = this.gait.sampleFeet(p, action === 'RUN');
    const breath = Math.sin(time * (this.role === 'guard' ? 1.8 : 3.2)) * 1.8;

    let hipX = sample.hipShiftX + p.hunch * 0.25;
    let hipY = -legH + 5 + sample.hipBob + breath * 0.35;
    let chestX = hipX + p.hunch + sample.lean;
    let chestY = hipY - p.torsoLen;
    let headPitch = this.role === 'scout' || this.role === 'alpha_scout' ? 0.14 : 0.03;

    let rHandTarget: Vec2 = { x: chestX + 20, y: chestY + 26 };
    let lHandTarget: Vec2 = { x: chestX - 14, y: chestY + 32 };
    let rFootTarget: Vec2 = sample.rFoot;
    let lFootTarget: Vec2 = sample.lFoot;
    let rFootPitch = sample.rPitch;
    let lFootPitch = sample.lPitch;
    let weaponAngle = 0.2;
    let drawPull = 0; // Archer bowstring pull 0..1

    // Role-specific combat idle poses
    if (this.role === 'scout' || this.role === 'alpha_scout') {
      rHandTarget = { x: chestX + 26, y: chestY + 18 };
      lHandTarget = { x: chestX - 16, y: chestY + 28 };
      weaponAngle = -0.35;
    } else if (this.role === 'spearman') {
      rHandTarget = { x: chestX + 18, y: chestY + 26 };
      lHandTarget = { x: chestX + 22, y: chestY + 24 };
      weaponAngle = -1.2;
    } else if (this.role === 'archer') {
      lHandTarget = { x: chestX + 34, y: chestY + 14 }; // bow extended forward
      rHandTarget = { x: chestX + 16, y: chestY + 16 };
      weaponAngle = 0;
    } else {
      // Heavy Demon Guard two-handed morningstar mace held upright-forward cleanly in his space!
      rHandTarget = { x: chestX + 20, y: chestY + 26 };
      lHandTarget = { x: chestX + 4, y: chestY + 22 };
      weaponAngle = -1.18;
    }

    if (action === 'WALK' || action === 'RUN') {
      if (this.role === 'guard') {
        rHandTarget = { x: chestX + 20 + sample.armSwing * 0.35, y: chestY + 26 };
        lHandTarget = { x: chestX + 4 + sample.armSwing * 0.35, y: chestY + 22 };
        weaponAngle = -1.18 + sample.armSwing * 0.008;
      } else if (this.role === 'archer') {
        lHandTarget = { x: chestX + 30 + sample.armSwing * 0.25, y: chestY + 16 };
        rHandTarget = { x: chestX - 10 - sample.armSwing * 0.55, y: chestY + 24 };
      } else {
        rHandTarget = { x: chestX + 24 + sample.armSwing * 0.7, y: chestY + 20 };
        lHandTarget = { x: chestX - 16 - sample.armSwing * 0.7, y: chestY + 28 };
        if (this.role === 'spearman') weaponAngle = -0.95 + sample.armSwing * 0.015;
      }
    } else if (action === 'BLOCK') {
      hipX = -5;
      hipY = -legH + 10;
      chestX = hipX + 3;
      chestY = hipY - p.torsoLen + 3;
      rFootTarget = { x: 22, y: 0 };
      lFootTarget = { x: -24, y: 0 };
      lHandTarget = { x: chestX + 32, y: chestY + 18 };
      rHandTarget = { x: chestX - 8, y: chestY + 26 };
      weaponAngle = -1.35;
    } else if (action === 'DODGE') {
      const s = Math.sin(clamp(actionProg, 0, 1) * Math.PI);
      hipY = -legH * 0.72 - 14 * s;
      chestX = hipX - 12 * s;
      chestY = hipY - p.torsoLen * 0.9;
      rFootTarget = { x: 14, y: -12 * s };
      lFootTarget = { x: -26, y: -16 * s };
      rHandTarget = { x: chestX - 18, y: chestY + 22 };
      lHandTarget = { x: chestX + 20, y: chestY + 18 };
    } else if (action === 'AIM') {
      // Archer locks feet firmly and draws blazing bowstring smoothly toward cheek!
      drawPull = clamp(actionProg, 0, 1);
      hipX = -4;
      chestX = hipX - 2 * drawPull;
      lHandTarget = { x: chestX + 38, y: chestY + 12 }; // bow arm locked straight forward
      rHandTarget = { x: lerp(chestX + 24, chestX + 4, drawPull), y: chestY + 12 }; // draw hand pulls back!
      rFootTarget = { x: 20, y: 0 };
      lFootTarget = { x: -22, y: 0 };
    } else if (action === 'SLAM') {
      // Demon Guard heavy two-handed overhead smash!
      const u = clamp(actionProg, 0, 1);
      const wind = u < 0.56 ? clamp(u / 0.56, 0, 1) : 1;
      const slam = u < 0.56 ? 0 : clamp((u - 0.56) / 0.24, 0, 1);
      hipY = -legH + lerp(-4, 18, slam);
      chestX = hipX + (u < 0.56 ? -14 * wind : lerp(-14, 34, slam));
      chestY = hipY - p.torsoLen;
      headPitch = u < 0.56 ? -0.18 * wind : 0.24 * slam;
      rFootTarget = { x: lerp(22, 34, slam), y: 0 };
      lFootTarget = { x: lerp(-24, -34, slam), y: 0 };
      rHandTarget = {
        x: chestX + (u < 0.56 ? lerp(18, -16, wind) : lerp(-16, 48, slam)),
        y: chestY + (u < 0.56 ? lerp(20, -40, wind) : lerp(-40, 56, slam)),
      };
      lHandTarget = { x: rHandTarget.x - 16, y: rHandTarget.y + 6 };
      weaponAngle = u < 0.56 ? lerp(-0.35, -2.15, wind) : lerp(-2.15, 0.42, slam);
    } else if (action === 'ATTACK') {
      const u = clamp(actionProg, 0, 1);
      const wind = u < 0.42 ? u / 0.42 : 1;
      const sw = u < 0.42 ? 0 : clamp((u - 0.42) / 0.32, 0, 1);
      if (this.role === 'spearman') {
        // Long two-handed / shoulder-level spear thrust!
        hipX = u < 0.42 ? -10 * wind : lerp(-10, 18, sw);
        chestX = hipX + (u < 0.42 ? -8 * wind : lerp(-8, 22, sw));
        rFootTarget = { x: lerp(18, 36, sw), y: 0 };
        lFootTarget = { x: lerp(-22, -32, sw), y: 0 };
        rHandTarget = {
          x: chestX + (u < 0.42 ? lerp(14, -22, wind) : lerp(-22, 48, sw)),
          y: chestY + 26,
        };
        lHandTarget = { x: chestX + 12, y: chestY + 26 };
        weaponAngle = 0.02;
      } else {
        // Fast leaping double-dagger slash (Scout) or quick melee swipe
        hipX = u < 0.42 ? -10 * wind : lerp(-10, 18, sw);
        chestX = hipX + p.hunch + (u < 0.42 ? -10 * wind : lerp(-10, 24, sw));
        rFootTarget = { x: lerp(18, 32, sw), y: 0 };
        lFootTarget = { x: lerp(-20, -30, sw), y: 0 };
        rHandTarget = {
          x: chestX + (u < 0.42 ? lerp(16, -20, wind) : lerp(-20, 44, sw)),
          y: chestY + (u < 0.42 ? lerp(20, -10, wind) : lerp(-10, 28, sw)),
        };
        lHandTarget = {
          x: chestX + (u < 0.42 ? -12 : 28 * sw),
          y: chestY + (u < 0.42 ? 26 : 16),
        };
        weaponAngle = u < 0.42 ? -1.85 : lerp(-1.85, 0.36, sw);
      }
    } else if (action === 'HURT' || action === 'STAGGER') {
      const k = Math.sin(clamp(actionProg, 0, 1) * Math.PI);
      hipX = -10 * k;
      hipY = -legH + 8 * k;
      chestX = hipX - 18 * k;
      chestY = hipY - p.torsoLen + 4 * k;
      headPitch = -0.3 * k;
      rHandTarget = { x: chestX - 16, y: chestY + 34 };
      lHandTarget = { x: chestX + 8, y: chestY + 24 };
      rFootTarget = { x: 18, y: 0 };
      lFootTarget = { x: -26, y: 0 };
      weaponAngle = 1.45;
    } else if (action === 'DEAD') {
      // Physically believable knee-buckling -> crash onto floor (ZERO sliding!)
      const d = clamp(actionProg, 0, 1);
      const kneePhase = clamp(d * 2.2, 0, 1);
      const fallPhase = clamp((d - 0.32) / 0.68, 0, 1);
      const easeFall = fallPhase * fallPhase * (3 - 2 * fallPhase);
      hipX = lerp(0, 24, easeFall);
      hipY = lerp(-legH + 6, -30, kneePhase) + easeFall * 18;
      chestX = hipX + easeFall * (this.role === 'guard' ? 58 : 48);
      chestY = lerp(hipY - p.torsoLen, -12, easeFall);
      headPitch = lerp(0.1, 0.68, easeFall);
      rFootTarget = { x: 16 - easeFall * 10, y: 0 };
      lFootTarget = { x: -16 - easeFall * 18, y: 0 };
      rHandTarget = { x: chestX + 14, y: -4 - (1 - easeFall) * 26 };
      lHandTarget = { x: chestX - 16, y: -6 - (1 - easeFall) * 20 };
      weaponAngle = lerp(0.3, 0.05, easeFall);
    }

    // Two-Bone IK solve for all 4 limbs
    const lHip: Vec2 = { x: hipX - 4, y: hipY + 2 };
    const rHip: Vec2 = { x: hipX + 4, y: hipY + 2 };
    const lLegIK = solveTwoBoneIK(lHip, lFootTarget, p.upperLegLen, p.lowerLegLen, -1);
    const rLegIK = solveTwoBoneIK(rHip, rFootTarget, p.upperLegLen, p.lowerLegLen, -1);

    const shoulderSpread = this.role === 'guard' ? 12 : 8;
    const rShoulder: Vec2 = { x: chestX - shoulderSpread, y: chestY + 6 };
    const lShoulder: Vec2 = { x: chestX + shoulderSpread, y: chestY + 6 };
    const rArmIK = solveTwoBoneIK(rShoulder, rHandTarget, p.upperArmLen, p.lowerArmLen, 1);
    const lArmIK = solveTwoBoneIK(lShoulder, lHandTarget, p.upperArmLen, p.lowerArmLen, 1);

    const neck: Vec2 = { x: chestX + 2, y: chestY - p.neckLen };
    const headPos: Vec2 = { x: neck.x + Math.sin(headPitch) * 10, y: neck.y - 14 };

    // Update Archer exact world-space arrow release socket
    if (this.role === 'archer') {
      this.arrowSocketWorld = {
        x: this.worldX + (lArmIK.end.x + 8) * facing * this.scale,
        y: this.worldY + lArmIK.end.y * this.scale,
      };
    }

    // Draw Verlet tail/cape behind character
    if (this.role === 'scout' || this.role === 'alpha_scout') {
      drawVerletRibbon(ctx, this.tailChain, 5.5 * this.scale, 1.8 * this.scale, '#120e10', '#090708');
      const tip = this.tailChain.nodes[this.tailChain.nodes.length - 1];
      const prev = this.tailChain.nodes[this.tailChain.nodes.length - 2];
      if (tip && prev) {
        const a = Math.atan2(tip.y - prev.y, tip.x - prev.x);
        ctx.save();
        ctx.translate(tip.x, tip.y);
        ctx.rotate(a);
        ctx.fillStyle = '#181113';
        ctx.beginPath();
        ctx.moveTo(0, -4 * this.scale);
        ctx.lineTo(10 * this.scale, 0);
        ctx.lineTo(0, 4 * this.scale);
        ctx.lineTo(-2 * this.scale, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (this.role === 'archer') {
      drawVerletRibbon(ctx, this.tailChain, 18 * this.scale, 8 * this.scale, '#2a2220', '#120d0c');
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.worldX, this.worldY);

    // Contact shadow
    ctx.fillStyle = 'rgba(10, 6, 5, 0.56)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      3,
      (action === 'DEAD' ? 54 : this.role === 'guard' ? 36 : 26) * this.scale,
      8.5 * this.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    const turnScale = this.turnTimer > 0 ? 1 - Math.sin((this.turnTimer / 0.22) * Math.PI) * 0.22 : 1;
    ctx.scale(facing * this.scale * turnScale, this.scale);

    if (telegraph) {
      ctx.shadowColor =
        telegraph === 'THRUST' ? '#38bdf8' : telegraph === 'SLAM' ? '#ff3b24' : '#ff7b39';
      ctx.shadowBlur = 16;
    }
    if (flash > 0) {
      ctx.shadowColor = '#fff6cc';
      ctx.shadowBlur = 20;
    }

    const legW = this.role === 'guard' ? 8.2 : this.role === 'spearman' ? 6.2 : 5.4;
    const armW = this.role === 'guard' ? 7.4 : 5.0;

    // 1. Back Leg + Foot
    drawConnectedLimb(ctx, lHip, lLegIK.mid, lLegIK.end, {
      upperWidth: legW,
      lowerWidth: legW - 0.6,
      wrapColor: this.role === 'scout' || this.role === 'alpha_scout' ? '#7b634a' : undefined,
      bootColor: this.role === 'spearman' ? '#6d5139' : undefined,
      furTrimColor: this.role === 'spearman' ? '#b39570' : undefined,
      ironCuff: this.role === 'guard',
      flamingAnkle: this.role === 'archer',
      time,
    });
    drawArticulatedFoot(
      ctx,
      lLegIK.end,
      lFootPitch,
      this.role === 'guard' ? 17 : 13.5,
      this.role === 'guard' ? 6.5 : 5.2,
      this.role === 'spearman' ? '#5c432e' : '#0f0c0e'
    );

    // 2. Back Weapon Arm (+ Archer bowstring draw or Scout main dagger or Guard mace grip)
    drawConnectedLimb(ctx, rShoulder, rArmIK.mid, rArmIK.end, {
      upperWidth: armW,
      lowerWidth: armW - 0.6,
      wrapColor: this.role === 'scout' || this.role === 'alpha_scout' ? '#7b634a' : undefined,
      ironBracerColor: this.role === 'guard' ? '#6c7480' : undefined,
    });

    if (this.role !== 'archer') {
      this.drawPrimaryWeapon(ctx, rArmIK.end, weaponAngle + this.weaponSpring.value * 0.25, time);
    }

    // 3. Torso / Armor / Ribs
    this.drawDemonTorso(ctx, hipX, hipY, chestX, chestY, time);

    // 4. Front Leg + Foot
    drawConnectedLimb(ctx, rHip, rLegIK.mid, rLegIK.end, {
      upperWidth: legW,
      lowerWidth: legW - 0.6,
      wrapColor: this.role === 'scout' || this.role === 'alpha_scout' ? '#7b634a' : undefined,
      bootColor: this.role === 'spearman' ? '#785a40' : undefined,
      furTrimColor: this.role === 'spearman' ? '#bda07b' : undefined,
      ironCuff: this.role === 'guard',
      flamingAnkle: this.role === 'archer',
      time,
    });
    drawArticulatedFoot(
      ctx,
      rLegIK.end,
      rFootPitch,
      this.role === 'guard' ? 17 : 13.5,
      this.role === 'guard' ? 6.5 : 5.2,
      this.role === 'spearman' ? '#684c35' : '#0f0c0e'
    );

    // 5. Neck + Head / Helmet / Hood
    drawConnectedLimb(ctx, { x: chestX, y: chestY }, neck, headPos, { upperWidth: armW, lowerWidth: armW - 0.4 });
    this.drawDemonHead(ctx, headPos, headPitch, time);

    // 6. Front Arm + Shield / Offhand Dagger / Bow
    drawConnectedLimb(ctx, lShoulder, lArmIK.mid, lArmIK.end, {
      upperWidth: armW,
      lowerWidth: armW - 0.6,
      wrapColor: this.role === 'scout' || this.role === 'alpha_scout' ? '#7b634a' : undefined,
      ironBracerColor: this.role === 'guard' ? '#6c7480' : undefined,
    });

    if (this.role === 'scout' || this.role === 'alpha_scout') {
      this.drawSerratedDagger(ctx, lArmIK.end, 2.55);
    } else if (this.role === 'spearman') {
      this.drawSpikedShield(ctx, lArmIK.end, action === 'BLOCK' ? 0.04 : -0.2, action === 'BLOCK');
    } else if (this.role === 'archer') {
      this.drawWarBow(ctx, lArmIK.end, rArmIK.end, drawPull, time);
    }

    // Weapon slash trail & block shield glint
    if (action === 'ATTACK' || action === 'SLAM') {
      if (actionProg > 0.42 && actionProg < 0.78) {
        ctx.save();
        ctx.strokeStyle = action === 'SLAM' ? '#ff7b39' : this.role === 'spearman' ? '#7dd3fc' : '#f5d076';
        ctx.shadowColor = ctx.strokeStyle;
        ctx.shadowBlur = 14;
        ctx.lineWidth = action === 'SLAM' ? 12 : 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (action === 'SLAM') ctx.arc(chestX + 20, chestY + 24, 96, -1.25, 0.72);
        else if (this.role === 'spearman') {
          ctx.moveTo(chestX + 20, chestY + 26);
          ctx.lineTo(chestX + 126, chestY + 26);
        } else ctx.arc(chestX + 18, chestY + 22, 62, -1.0, 0.55);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (action === 'BLOCK') {
      ctx.save();
      ctx.strokeStyle = '#93c5fd';
      ctx.shadowColor = '#60a5fa';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(lArmIK.end.x + 12, lArmIK.end.y, 32, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    if (this.role === 'alpha_scout' && action !== 'DEAD') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const ag = ctx.createRadialGradient(chestX, chestY + 18, 6, chestX, chestY + 18, 64);
      ag.addColorStop(0, 'rgba(255, 84, 34, 0.24)');
      ag.addColorStop(1, 'rgba(255, 42, 12, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(chestX, chestY + 18, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (showBones) {
      ctx.save();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(chestX, chestY);
      ctx.lineTo(headPos.x, headPos.y);
      ctx.moveTo(rShoulder.x, rShoulder.y);
      ctx.lineTo(rArmIK.mid.x, rArmIK.mid.y);
      ctx.lineTo(rArmIK.end.x, rArmIK.end.y);
      ctx.moveTo(lShoulder.x, lShoulder.y);
      ctx.lineTo(lArmIK.mid.x, lArmIK.mid.y);
      ctx.lineTo(lArmIK.end.x, lArmIK.end.y);
      ctx.moveTo(rHip.x, rHip.y);
      ctx.lineTo(rLegIK.mid.x, rLegIK.mid.y);
      ctx.lineTo(rLegIK.end.x, rLegIK.end.y);
      ctx.moveTo(lHip.x, lHip.y);
      ctx.lineTo(lLegIK.mid.x, lLegIK.mid.y);
      ctx.lineTo(lLegIK.end.x, lLegIK.end.y);
      ctx.stroke();
      ctx.setLineDash([]);
      [
        { x: hipX, y: hipY },
        { x: chestX, y: chestY },
        headPos,
        rArmIK.mid,
        rArmIK.end,
        lArmIK.mid,
        lArmIK.end,
        rLegIK.mid,
        rLegIK.end,
        lLegIK.mid,
        lLegIK.end,
      ].forEach((pt) => {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore();
  }

  private drawDemonTorso(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    cx: number,
    cy: number,
    time: number
  ): void {
    const sw = this.clothSpring.value * 12;

    if (this.role === 'scout' || this.role === 'alpha_scout') {
      // Exposed gaunt ribcage + diagonal strap + bone skull pauldron + tattered furred loincloth!
      ctx.strokeStyle = '#120e0d';
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      // Cream curved rib bones
      ctx.strokeStyle = '#e6ddd0';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        const ry = lerp(cy + 8, hy - 12, i / 3);
        const rx = lerp(cx, hx, i / 4);
        const rw = 10 - i * 1.4;
        ctx.beginPath();
        ctx.moveTo(rx - rw, ry - 2);
        ctx.quadraticCurveTo(rx, ry + 3, rx + rw, ry - 2);
        ctx.stroke();
      }
      // Diagonal leather strap
      ctx.strokeStyle = '#614229';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 3);
      ctx.lineTo(hx + 8, hy - 4);
      ctx.stroke();

      // Bone skull shoulder pauldron
      ctx.save();
      ctx.translate(cx - 9, cy + 2);
      ctx.fillStyle = '#ddd0bf';
      ctx.strokeStyle = '#17110d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Little horn on shoulder skull
      ctx.fillStyle = '#6b5342';
      ctx.beginPath();
      ctx.moveTo(-4, -6);
      ctx.quadraticCurveTo(-8, -14, -1, -15);
      ctx.lineTo(1, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Tattered brown loincloth skirt
      ctx.beginPath();
      ctx.moveTo(hx - 13, hy - 2);
      ctx.lineTo(hx + 13, hy - 2);
      ctx.lineTo(hx + 16 + sw * 0.45, hy + 20);
      ctx.lineTo(hx + 4, hy + 13);
      ctx.lineTo(hx - 4, hy + 22);
      ctx.lineTo(hx - 15 + sw * 0.4, hy + 16);
      ctx.closePath();
      fillWithInkTexture(ctx, '#7a5a40', '#16100b', 2.0, 0.7);
    } else if (this.role === 'spearman') {
      // Scarred bronze chestplate + spiked shoulder pauldron + crimson sash & tattered kilt!
      ctx.beginPath();
      ctx.moveTo(hx - 13, hy + 2);
      ctx.lineTo(hx + 13, hy + 2);
      ctx.lineTo(hx + 15 + sw * 0.4, hy + 26);
      ctx.lineTo(hx + 5, hy + 16);
      ctx.lineTo(hx - 4, hy + 28);
      ctx.lineTo(hx - 14 + sw * 0.35, hy + 18);
      ctx.closePath();
      fillWithInkTexture(ctx, '#8e3024', '#160c0a', 2.0, 0.65);

      const cg = ctx.createLinearGradient(cx - 14, cy, hx + 14, hy);
      cg.addColorStop(0, '#825f4d');
      cg.addColorStop(1, '#4d362c');
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 2);
      ctx.lineTo(cx + 14, cy + 2);
      ctx.lineTo(hx + 11, hy - 2);
      ctx.lineTo(hx - 11, hy - 2);
      ctx.closePath();
      fillWithInkTexture(ctx, cg, '#150f0d', 2.2, 0.6);

      // Crimson waist sash
      ctx.fillStyle = '#9e3326';
      ctx.strokeStyle = '#150b0a';
      ctx.lineWidth = 1.8;
      ctx.fillRect(hx - 12, hy - 4, 24, 8);
      ctx.strokeRect(hx - 12, hy - 4, 24, 8);

      // Spiked shoulder pauldron
      ctx.fillStyle = '#6c4d40';
      ctx.beginPath();
      ctx.ellipse(cx + 12, cy + 5, 10, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9aa3af';
      ctx.beginPath();
      ctx.moveTo(cx + 12, cy - 2);
      ctx.lineTo(cx + 18, cy - 11);
      ctx.lineTo(cx + 17, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.role === 'archer') {
      // Back quiver brimming with blazing arrows!
      ctx.save();
      ctx.translate(cx - 11, cy + 6);
      ctx.rotate(-0.45);
      ctx.fillStyle = '#5c402c';
      ctx.strokeStyle = '#16100c';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-5, -24, 10, 28);
      ctx.strokeRect(-5, -24, 10, 28);
      // Burning orange arrow fletchings
      ctx.fillStyle = '#ff8c2c';
      for (let k = -3; k <= 3; k += 3) {
        ctx.beginPath();
        ctx.arc(k, -28 + Math.sin(time * 12 + k) * 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Dark tattered archer tunic & belt pouch
      const ag = ctx.createLinearGradient(cx - 12, cy, hx + 14, hy + 20);
      ag.addColorStop(0, '#362e2c');
      ag.addColorStop(1, '#1d1817');
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + 2);
      ctx.lineTo(cx + 13, cy + 2);
      ctx.lineTo(hx + 15 + sw * 0.4, hy + 22);
      ctx.lineTo(hx - 15 + sw * 0.35, hy + 22);
      ctx.closePath();
      fillWithInkTexture(ctx, ag, '#0e0b0b', 2.0, 0.7);

      ctx.fillStyle = '#6c4930';
      ctx.strokeStyle = '#16100c';
      ctx.lineWidth = 1.8;
      ctx.fillRect(hx - 12, hy - 4, 24, 7);
      ctx.strokeRect(hx - 12, hy - 4, 24, 7);
      ctx.fillRect(hx - 14, hy + 2, 9, 9);
      ctx.strokeRect(hx - 14, hy + 2, 9, 9);
    } else {
      // DEMON GUARD: Massive pale chest + crossed studded chest harness + spiked steel pauldrons + twin trophy skulls at belt!
      ctx.beginPath();
      ctx.moveTo(hx - 18, hy + 2);
      ctx.lineTo(hx + 18, hy + 2);
      ctx.lineTo(hx + 20 + sw * 0.45, hy + 30);
      ctx.lineTo(hx + 7, hy + 19);
      ctx.lineTo(hx - 4, hy + 34);
      ctx.lineTo(hx - 19 + sw * 0.4, hy + 24);
      ctx.closePath();
      fillWithInkTexture(ctx, '#923026', '#160b0a', 2.3, 0.65);

      const gTorso = ctx.createLinearGradient(cx - 18, cy, hx + 16, hy);
      gTorso.addColorStop(0, '#eee6da');
      gTorso.addColorStop(1, '#c9bfb2');
      ctx.beginPath();
      ctx.moveTo(cx - 19, cy + 2);
      ctx.lineTo(cx + 19, cy + 2);
      ctx.lineTo(hx + 14, hy - 2);
      ctx.lineTo(hx - 14, hy - 2);
      ctx.closePath();
      fillWithInkTexture(ctx, gTorso, '#16100e', 2.4, 0.55);

      // Crossed leather harness straps across chest
      ctx.strokeStyle = '#5c3c27';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy + 4);
      ctx.lineTo(hx + 12, hy - 4);
      ctx.moveTo(cx + 16, cy + 4);
      ctx.lineTo(hx - 12, hy - 4);
      ctx.stroke();

      // Belt & twin dangling trophy skulls!
      ctx.fillStyle = '#472d1d';
      ctx.strokeStyle = '#140c08';
      ctx.lineWidth = 2.0;
      ctx.fillRect(hx - 17, hy - 5, 34, 9);
      ctx.strokeRect(hx - 17, hy - 5, 34, 9);
      [-10, -2].forEach((sx, i) => {
        ctx.save();
        ctx.translate(hx + sx, hy + 7 + Math.sin(time * 4 + i) * 1.5);
        ctx.fillStyle = '#dfd4c4';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#18100e';
        ctx.fillRect(-2.5, -1, 1.5, 1.5);
        ctx.fillRect(1, -1, 1.5, 1.5);
        ctx.restore();
      });

      // Massive spiked steel shoulder pauldrons
      const pg = ctx.createLinearGradient(cx - 24, cy - 6, cx + 24, cy + 14);
      pg.addColorStop(0, '#8e97a3');
      pg.addColorStop(1, '#434a54');
      [-1, 1].forEach((side) => {
        ctx.save();
        ctx.translate(cx + side * 18, cy + 6);
        ctx.fillStyle = pg;
        ctx.strokeStyle = '#14171c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 8.5, side * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Spikes protruding from pauldron
        ctx.fillStyle = '#b4bcc7';
        ctx.beginPath();
        ctx.moveTo(side * 4, -7);
        ctx.lineTo(side * 10, -16);
        ctx.lineTo(side * 10, -5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }
  }

  private drawDemonHead(ctx: CanvasRenderingContext2D, pos: Vec2, pitch: number, time: number): void {
    const r = this.role === 'guard' ? 17.5 : this.role === 'spearman' ? 14.5 : this.role === 'archer' ? 13.5 : 15;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pitch);

    if (this.role === 'archer') {
      // Shaded pale face inside deep dark ragged hood + blazing curved horns + golden flame eyes!
      ctx.fillStyle = '#221c1b';
      ctx.strokeStyle = '#0d0909';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const fg = ctx.createRadialGradient(-2, 0, 2, 0, 0, r);
      fg.addColorStop(0, '#eee4d5');
      fg.addColorStop(1, '#b8a997');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(2, 1, r - 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Pointed dark hood silhouette overhanging brow
      ctx.beginPath();
      ctx.moveTo(-r - 5, 4);
      ctx.quadraticCurveTo(-r - 8, -r - 8, 2, -r - 10);
      ctx.quadraticCurveTo(r + 6, -r - 4, r + 3, -1);
      ctx.quadraticCurveTo(2, -7, -r + 2, 10);
      ctx.closePath();
      fillWithInkTexture(ctx, '#2c2422', '#0d0909', 2.2, 0.7);

      // Blazing molten orange horns piercing through hood!
      [-5, 6].forEach((hx, idx) => {
        ctx.save();
        ctx.shadowColor = '#ff5a22';
        ctx.shadowBlur = 14;
        const hg = ctx.createLinearGradient(hx, -r, hx, -r - 20);
        hg.addColorStop(0, '#c22e14');
        hg.addColorStop(0.6, '#ff7b28');
        hg.addColorStop(1, '#ffe484');
        ctx.fillStyle = hg;
        ctx.beginPath();
        ctx.moveTo(hx - 3.5, -r + 2);
        ctx.quadraticCurveTo(hx + (idx === 0 ? -7 : 7), -r - 13, hx + (idx === 0 ? -3 : 6), -r - 21 + Math.sin(time * 12 + idx) * 2);
        ctx.quadraticCurveTo(hx + 3, -r - 10, hx + 3.5, -r + 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      // Glowing golden-orange flame eyes!
      ctx.save();
      ctx.shadowColor = '#ff8c26';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ff9836';
      ctx.beginPath();
      ctx.ellipse(3, 0, 4.2, 2.8, 0.25, 0, Math.PI * 2);
      ctx.ellipse(10.5, 0, 4.2, 2.8, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(3.5, 0, 1.5, 0, Math.PI * 2);
      ctx.arc(10.5, 0, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      return;
    }

    // Pale bone skull base
    const sg = ctx.createRadialGradient(-4, -4, 3, 0, 0, r + 2);
    sg.addColorStop(0, '#f5eee4');
    sg.addColorStop(0.75, '#ddd1c2');
    sg.addColorStop(1, '#afa08f');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#150f0d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Curved Horns
    const hornLen = this.role === 'guard' ? 24 : 14;
    const hornW = this.role === 'guard' ? 6.2 : 3.8;
    [-1, 1].forEach((side) => {
      ctx.fillStyle = '#8b7766';
      ctx.strokeStyle = '#150f0d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(side * (r * 0.45), -r * 0.72);
      ctx.quadraticCurveTo(side * (r * 0.95 + hornLen * 0.5), -r - hornLen * 0.4, side * (r * 0.8 + hornLen * 0.45), -r - hornLen);
      ctx.quadraticCurveTo(side * (r * 0.45), -r - hornLen * 0.2, side * (r * 0.45 - hornW), -r * 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    if (this.role === 'spearman') {
      // Riveted iron nasal/Viking helmet over skull
      const hg = ctx.createLinearGradient(-r, -r - 4, r, 0);
      hg.addColorStop(0, '#9099a6');
      hg.addColorStop(1, '#48505c');
      ctx.beginPath();
      ctx.arc(0, -1, r + 1.5, Math.PI, 0, false);
      ctx.closePath();
      fillWithInkTexture(ctx, hg, '#14171c', 2.2, 0.4);
      ctx.fillStyle = '#5e6673';
      ctx.fillRect(4, -2, 3.6, 11);
      ctx.strokeRect(4, -2, 3.6, 11);
    }

    // Glowing Crimson Demon Eyes
    ctx.fillStyle = '#1a0808';
    ctx.beginPath();
    ctx.ellipse(2.5, 1, 4.4, 2.8, 0.25, 0, Math.PI * 2);
    ctx.ellipse(10.5, 1, 4.4, 2.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = '#ff2e1a';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ff3b22';
    ctx.beginPath();
    ctx.ellipse(2.5, 1, 2.8, 1.8, 0.25, 0, Math.PI * 2);
    ctx.ellipse(10.5, 1, 2.8, 1.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Jagged fang mouth (Scout & Guard!)
    if (this.role === 'scout' || this.role === 'alpha_scout' || this.role === 'guard') {
      ctx.fillStyle = '#1e0e0d';
      ctx.strokeStyle = '#150c0a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(1, 6.5, 11, 5.5, 2);
      ctx.fill();
      ctx.fillStyle = '#f5eee4';
      // Protruding tusks/teeth
      [2.5, 6.5, 9.5].forEach((tx) => {
        ctx.beginPath();
        ctx.moveTo(tx - 1.5, 12);
        ctx.lineTo(tx, 7.5);
        ctx.lineTo(tx + 1.5, 12);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      ctx.strokeStyle = '#1a0f0d';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(2, 8);
      ctx.lineTo(10, 8);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawPrimaryWeapon(ctx: CanvasRenderingContext2D, hand: Vec2, angle: number, time: number): void {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle);

    if (this.role === 'scout' || this.role === 'alpha_scout') {
      this.drawSerratedDagger(ctx, { x: 0, y: 0 }, 0);
    } else if (this.role === 'spearman') {
      // Long war spear + tattered crimson banner ribbon beneath head!
      ctx.fillStyle = '#5c3c24';
      ctx.strokeStyle = '#160f0a';
      ctx.lineWidth = 1.9;
      ctx.fillRect(-52, -2.8, 134, 5.6);
      ctx.strokeRect(-52, -2.8, 134, 5.6);

      const rw = Math.sin(time * 7.5) * 4;
      ctx.fillStyle = '#a33224';
      ctx.beginPath();
      ctx.moveTo(76, 3);
      ctx.quadraticCurveTo(64, 13 + rw, 52, 20 + rw * 0.5);
      ctx.lineTo(68, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#b4bcc7';
      ctx.beginPath();
      ctx.moveTo(80, -3.5);
      ctx.lineTo(95, -7);
      ctx.lineTo(124, 0);
      ctx.lineTo(95, 7);
      ctx.lineTo(80, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.role === 'guard') {
      // Colossal spiked iron morningstar mace with flickering crown flame!
      ctx.fillStyle = '#4e3320';
      ctx.strokeStyle = '#150d08';
      ctx.lineWidth = 2.2;
      ctx.fillRect(-38, -4, 108, 8);
      ctx.strokeRect(-38, -4, 108, 8);

      // Flame atop iron orb
      const fl = Math.sin(time * 14) * 3;
      ctx.save();
      ctx.shadowColor = '#ff6a22';
      ctx.shadowBlur = 14;
      ctx.fillStyle = '#ff7b28';
      ctx.beginPath();
      ctx.moveTo(64, -14);
      ctx.quadraticCurveTo(68, -32 + fl, 76, -34 + fl);
      ctx.quadraticCurveTo(84, -22, 82, -10);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const og = ctx.createRadialGradient(72, -4, 2, 74, 0, 18);
      og.addColorStop(0, '#9ba3af');
      og.addColorStop(1, '#3b424d');
      ctx.fillStyle = og;
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(74, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Iron spikes around mace orb
      ctx.fillStyle = '#cbd5e1';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(74 + Math.cos(a - 0.25) * 14, Math.sin(a - 0.25) * 14);
        ctx.lineTo(74 + Math.cos(a) * 24, Math.sin(a) * 24);
        ctx.lineTo(74 + Math.cos(a + 0.25) * 14, Math.sin(a + 0.25) * 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawSerratedDagger(ctx: CanvasRenderingContext2D, hand: Vec2, angle: number): void {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle);
    ctx.fillStyle = '#5c4028';
    ctx.strokeStyle = '#150f0a';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-10, -2.5, 11, 5);
    ctx.strokeRect(-10, -2.5, 11, 5);

    ctx.fillStyle = '#cbbba2';
    ctx.beginPath();
    ctx.moveTo(1, -3.5);
    ctx.lineTo(18, -5);
    ctx.lineTo(22, -2);
    ctx.lineTo(27, -4.5);
    ctx.lineTo(38, 1);
    ctx.lineTo(22, 4.5);
    ctx.lineTo(1, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawSpikedShield(ctx: CanvasRenderingContext2D, hand: Vec2, angle: number, brace: boolean): void {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle);
    if (brace) {
      ctx.shadowColor = '#93c5fd';
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = '#6c482e';
    ctx.strokeStyle = brace ? '#93c5fd' : '#18110c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#646c78';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 23, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#8b95a5';
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(15, 0);
    ctx.lineTo(4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawWarBow(
    ctx: CanvasRenderingContext2D,
    bowHand: Vec2,
    drawHand: Vec2,
    pull: number,
    time: number
  ): void {
    const topTip: Vec2 = { x: bowHand.x - 10, y: bowHand.y - 34 };
    const botTip: Vec2 = { x: bowHand.x - 10, y: bowHand.y + 34 };

    // Live flexing bowstring connecting BOTH bow tips straight to the drawing hand!
    const stringMid: Vec2 = pull > 0.04 ? drawHand : { x: bowHand.x - 10, y: bowHand.y };
    ctx.save();
    ctx.strokeStyle = '#e5dccb';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(topTip.x, topTip.y);
    ctx.lineTo(stringMid.x, stringMid.y);
    ctx.lineTo(botTip.x, botTip.y);
    ctx.stroke();

    // Curved bone/horn bow limbs anchored squarely in bowHand
    ctx.strokeStyle = '#18110c';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(topTip.x, topTip.y);
    ctx.quadraticCurveTo(bowHand.x + 12, bowHand.y, botTip.x, botTip.y);
    ctx.stroke();

    ctx.strokeStyle = '#cbbba2';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(topTip.x, topTip.y);
    ctx.quadraticCurveTo(bowHand.x + 12, bowHand.y, botTip.x, botTip.y);
    ctx.stroke();

    // Knocked burning arrow whenever drawing!
    if (pull > 0.05) {
      const tipX = stringMid.x + 48;
      const tipY = stringMid.y;
      ctx.strokeStyle = '#ff9836';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(stringMid.x, stringMid.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.save();
      ctx.shadowColor = '#ff6a22';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#fff0a8';
      ctx.beginPath();
      ctx.moveTo(tipX - 5, tipY - 4);
      ctx.lineTo(tipX + 9 + Math.sin(time * 18) * 1.5, tipY);
      ctx.lineTo(tipX - 5, tipY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
