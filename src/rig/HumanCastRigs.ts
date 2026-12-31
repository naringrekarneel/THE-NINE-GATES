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
 * RECONSTRUCTED HUMAN CAST RIGS (Zero flat cutouts!)
 * Matches every character sheet in charactersdesign/:
 * - protagonist (Tether, age 20): ~5.2 heads, hunched anxious youth, burnt-orange wrapped headwrap,
 *   tattered rust-red tunic + slate shoulder wrap, orange wrist cord, chipped curved talwar + battered round shield.
 * - trainer (Veteran Trainer): ~5.8 heads, tall composed mentor, dark indigo turban + gray eye-lock + face mask,
 *   layered cowl, geometric-trimmed slate tunic, twin hip daggers + tied scroll, cream forearm wraps, hardwood staff.
 * - recruit_a (Recruit A, age 20): ~5.4 heads, athletic spearman, terracotta headwrap, cocky smirk,
 *   dented patched steel cuirass, crimson torn tunic + slate hem, sheathed side sword, round shield, war spear w/ tassel.
 * - recruit_b (Recruit B, age 20): ~5.1 heads, broad-shouldered heavy fighter, dark bandana, stubble beard & scowl,
 *   olive lamellar cuirass, riveted steel pauldrons + bracers, shield on back (or braced on arm in wall!), giant warhammer.
 * - soldier (Royal Infantry): ~5.4 heads, steel kettle-helm w/ nasal bar, quilted gambeson, steel pauldrons, spear & sun shield.
 */

export type HumanRole = 'protagonist' | 'trainer' | 'recruit_a' | 'recruit_b' | 'soldier';

const HUMAN_PROFILES: Record<HumanRole, LocomotionProfile> = {
  protagonist: {
    strideLen: 21,
    stepHeight: 13,
    cycleRate: 2.35,
    bobAmp: 4.0,
    hipDrop: 3,
    forwardLean: 7,
    armSwing: 14,
    hunch: 5,
    baseStanceHalf: 15,
    upperLegLen: 36,
    lowerLegLen: 36,
    upperArmLen: 26,
    lowerArmLen: 26,
    torsoLen: 58,
    neckLen: 8,
  },
  trainer: {
    strideLen: 24,
    stepHeight: 11,
    cycleRate: 1.95,
    bobAmp: 2.4,
    hipDrop: 2,
    forwardLean: 4,
    armSwing: 10,
    hunch: 0,
    baseStanceHalf: 16,
    upperLegLen: 40,
    lowerLegLen: 40,
    upperArmLen: 28,
    lowerArmLen: 28,
    torsoLen: 64,
    neckLen: 9,
  },
  recruit_a: {
    strideLen: 26,
    stepHeight: 15,
    cycleRate: 2.55,
    bobAmp: 4.2,
    hipDrop: 3,
    forwardLean: 8,
    armSwing: 16,
    hunch: 2,
    baseStanceHalf: 17,
    upperLegLen: 38,
    lowerLegLen: 38,
    upperArmLen: 27,
    lowerArmLen: 27,
    torsoLen: 60,
    neckLen: 8,
  },
  recruit_b: {
    strideLen: 22,
    stepHeight: 11,
    cycleRate: 1.85,
    bobAmp: 5.0,
    hipDrop: 4,
    forwardLean: 9,
    armSwing: 12,
    hunch: 3,
    baseStanceHalf: 20,
    upperLegLen: 36,
    lowerLegLen: 36,
    upperArmLen: 28,
    lowerArmLen: 28,
    torsoLen: 62,
    neckLen: 7,
  },
  soldier: {
    strideLen: 22,
    stepHeight: 12,
    cycleRate: 2.1,
    bobAmp: 3.5,
    hipDrop: 3,
    forwardLean: 6,
    armSwing: 12,
    hunch: 2,
    baseStanceHalf: 16,
    upperLegLen: 37,
    lowerLegLen: 37,
    upperArmLen: 26,
    lowerArmLen: 26,
    torsoLen: 60,
    neckLen: 8,
  },
};

export interface HumanRenderOpts {
  ctx: CanvasRenderingContext2D;
  time: number;
  action: RigAction;
  actionProg?: number; // 0..1 inside action
  vx?: number;
  facing: 1 | -1;
  wallMode?: boolean;
  spearThrust?: number;
  shieldBrace?: number;
  isBlocking?: boolean;
  isParry?: boolean;
  alpha?: number;
  showBones?: boolean;
  flash?: number;
}

export class HumanCharacterRig {
  readonly role: HumanRole;
  readonly profile: LocomotionProfile;
  scale: number;

  private gait = new FootLockSolver();
  private clothSpring = new SpringValue();
  private weaponSpring = new SpringValue();
  private tailChain: VerletChain;
  private worldX = 0;
  private worldY = 0;
  private turnTimer = 0;

  constructor(role: HumanRole, scale = 1.0) {
    this.role = role;
    this.profile = HUMAN_PROFILES[role];
    this.scale = scale;
    this.tailChain = new VerletChain(4, 9 * scale, 0, -140 * scale, 820 * scale, 0.9);
  }

  triggerTurn(): void {
    this.turnTimer = 0.22;
    this.clothSpring.impulse(-2.5);
  }

  impulse(dir: number): void {
    this.clothSpring.impulse(dir * 3.8);
    this.weaponSpring.impulse(dir * 3.2);
    this.tailChain.impulseTip(-dir * 12, -3);
  }

  update(dt: number, time: number, x: number, y: number, vx: number, facing: 1 | -1, action: RigAction): void {
    const safeDt = Math.min(dt, 0.04);
    this.worldX = x;
    this.worldY = y;
    const isMoving = action === 'WALK' || action === 'RUN';
    this.gait.update(safeDt, isMoving ? vx : 0, facing, this.profile, action === 'RUN');
    if (this.turnTimer > 0) this.turnTimer = Math.max(0, this.turnTimer - safeDt);

    const drag = -clamp(vx * 0.0024, -0.55, 0.55) + Math.sin(time * 2.9) * 0.12;
    this.clothSpring.update(safeDt, drag, 40, 5.4, 0.85);
    this.weaponSpring.update(safeDt, -clamp(vx * 0.0012, -0.3, 0.3), 44, 6.2, 0.6);

    const anchorX = x - facing * 15 * this.scale;
    const anchorY = y - (this.profile.upperLegLen + this.profile.lowerLegLen + this.profile.torsoLen - 4) * this.scale;
    this.tailChain.update(safeDt, anchorX, anchorY, -vx * 0.8 + Math.sin(time * 3.1) * 28);
  }

  render(opts: HumanRenderOpts): void {
    const {
      ctx,
      time,
      action,
      actionProg = 0,
      vx = 0,
      facing,
      wallMode = false,
      spearThrust = 0,
      shieldBrace = 0,
      isBlocking = false,
      isParry = false,
      alpha = 1,
      showBones = false,
      flash = 0,
    } = opts;

    const p = this.profile;
    const legH = p.upperLegLen + p.lowerLegLen; // ~72..80
    const sample = this.gait.sampleFeet(p, action === 'RUN');

    // Compute Hip, Chest, Head & Limb IK targets smoothly per action
    const breath = Math.sin(time * (this.role === 'protagonist' ? 3.5 : 2.3)) * 1.6;
    let hipX = sample.hipShiftX + p.hunch * 0.25;
    let hipY = -legH + 5 + sample.hipBob + breath * 0.4;
    let chestX = hipX + p.hunch + sample.lean;
    let chestY = hipY - p.torsoLen;
    let headPitch = this.role === 'protagonist' ? 0.08 : 0.02;
    let bodyRoll = 0;

    let rHandTarget: Vec2 = { x: chestX + 18, y: chestY + 34 };
    let lHandTarget: Vec2 = { x: chestX - 16, y: chestY + 36 };
    let rFootTarget: Vec2 = sample.rFoot;
    let lFootTarget: Vec2 = sample.lFoot;
    let rFootPitch = sample.rPitch;
    let lFootPitch = sample.lPitch;
    let weaponAngle = 0.65;
    let kneeling = false;

    // Role-specific relaxed fighting stances & combat actions (skipped when braced inside shield-wall)
    if (wallMode) {
      const th = clamp(spearThrust, 0, 1);
      hipX = -2 + th * 8;
      hipY = -legH + 9;
      chestX = hipX + 6 + th * 14;
      chestY = hipY - p.torsoLen + 2;
      rFootTarget = { x: 24, y: 0 };
      lFootTarget = { x: -24, y: 0 };
      rHandTarget = { x: chestX + 14 + th * 42, y: chestY + 34 };
      lHandTarget = { x: chestX + 24 + shieldBrace * 6, y: chestY + 26 };
      weaponAngle = -0.02;
    } else if (this.role === 'protagonist') {
      rHandTarget = { x: chestX + 22, y: chestY + 34 }; // sword forward-low
      lHandTarget = { x: chestX - 12, y: chestY + 32 }; // round shield braced timidly
      weaponAngle = -0.35 + Math.sin(time * 3.5) * 0.04;
    } else if (this.role === 'trainer') {
      rHandTarget = { x: chestX + 22, y: chestY + 26 };
      lHandTarget = { x: chestX - 14, y: chestY + 32 };
      weaponAngle = 1.28;
    } else if (this.role === 'recruit_a') {
      rHandTarget = { x: chestX + 24, y: chestY + 24 };
      lHandTarget = { x: chestX - 14, y: chestY + 32 };
      weaponAngle = -1.25;
    } else if (this.role === 'recruit_b') {
      // Heavy warhammer resting across shoulder or held low-ready!
      rHandTarget = { x: chestX + 18, y: chestY + 22 };
      lHandTarget = { x: chestX - 18, y: chestY + 12 };
      weaponAngle = -2.35;
    } else {
      rHandTarget = { x: chestX + 20, y: chestY + 28 };
      lHandTarget = { x: chestX + 24, y: chestY + 34 };
      weaponAngle = -0.04;
    }

    // Active walking/running arm swing
    if (wallMode) {
      // Locked shield-wall stance retains leveled spear & raised oval shield
    } else if (action === 'WALK' || action === 'RUN') {
      if (this.role === 'protagonist') {
        rHandTarget = { x: chestX + 20 - sample.armSwing * 0.45, y: chestY + 34 };
        lHandTarget = { x: chestX + 14 + sample.armSwing * 0.35, y: chestY + 30 };
        weaponAngle = -0.45 - sample.armSwing * 0.012;
      } else if (this.role === 'recruit_b') {
        rHandTarget = { x: chestX + 18 + sample.armSwing * 0.3, y: chestY + 22 };
        lHandTarget = { x: chestX - 14 - sample.armSwing * 0.25, y: chestY + 10 };
      } else {
        rHandTarget = { x: chestX + 18 + sample.armSwing * 0.65, y: chestY + 30 };
        lHandTarget = { x: chestX - 14 - sample.armSwing * 0.65, y: chestY + 32 };
      }
    } else if (action === 'JUMP') {
      hipY = -legH + 2;
      chestX = hipX + 8;
      chestY = hipY - p.torsoLen;
      rFootTarget = { x: 16, y: -14 };
      lFootTarget = { x: -22, y: -8 };
      rHandTarget = { x: chestX - 14, y: chestY + 10 };
      lHandTarget = { x: chestX + 26, y: chestY + 24 };
      weaponAngle = -1.65;
    } else if (action === 'DODGE') {
      const s = Math.sin(actionProg * Math.PI);
      hipY = -legH * 0.64;
      chestX = hipX + 20 * s;
      chestY = hipY - p.torsoLen * 0.72;
      headPitch = 0.38;
      bodyRoll = actionProg * Math.PI * 2;
      rFootTarget = { x: 12, y: -8 };
      lFootTarget = { x: -22, y: -6 };
      rHandTarget = { x: chestX - 18, y: chestY + 24 };
      lHandTarget = { x: chestX + 22, y: chestY + 22 };
      weaponAngle = 2.45;
    } else if (action === 'BLOCK' || action === 'PARRY') {
      const pBoost = action === 'PARRY' ? 1 : 0;
      hipX = -4 + pBoost * 6;
      hipY = -legH + 10;
      chestX = hipX + 5 + pBoost * 10;
      chestY = hipY - p.torsoLen + 2;
      rFootTarget = { x: 24, y: 0 };
      lFootTarget = { x: -26, y: 0 };
      lHandTarget = { x: chestX + 28 + pBoost * 8, y: chestY + 22 - pBoost * 8 }; // shield high forward!
      rHandTarget = { x: chestX - 10 + pBoost * 24, y: chestY + 34 - pBoost * 28 };
      weaponAngle = action === 'PARRY' ? -0.78 : -0.95;
    } else if (action === 'ATTACK' || action === 'ATTACK_2' || action === 'ATTACK_3') {
      const u = clamp(actionProg, 0, 1);
      if (action === 'ATTACK') {
        // Forehand windup -> snappy horizontal slash -> follow-through
        const sw = u < 0.32 ? -u / 0.32 : clamp((u - 0.32) / 0.38, 0, 1);
        const f = u < 0.32 ? sw : lerp(0, 1, sw);
        chestX = hipX + lerp(-8, 22, f);
        chestY = hipY - p.torsoLen + Math.sin(u * Math.PI) * 5;
        rFootTarget = { x: lerp(18, 32, f), y: 0 };
        lFootTarget = { x: lerp(-22, -32, f), y: 0 };
        rHandTarget = {
          x: chestX + (u < 0.32 ? lerp(12, -26, u / 0.32) : lerp(-26, 46, sw)),
          y: chestY + (u < 0.32 ? lerp(28, 6, u / 0.32) : lerp(6, 26, sw)),
        };
        lHandTarget =
          this.role === 'recruit_b'
            ? { x: rHandTarget.x - 14, y: rHandTarget.y - 4 }
            : { x: chestX - 8, y: chestY + 28 };
        weaponAngle = u < 0.32 ? lerp(-0.4, -2.35, u / 0.32) : lerp(-2.35, 0.16, sw);
      } else if (action === 'ATTACK_2') {
        // Low crouch windup -> rising upward cleave!
        const sw = u < 0.3 ? 0 : clamp((u - 0.3) / 0.4, 0, 1);
        hipY = -legH + lerp(14, 2, sw);
        chestX = hipX + lerp(6, 18, sw);
        chestY = hipY - p.torsoLen;
        rFootTarget = { x: 26, y: 0 };
        lFootTarget = { x: -24, y: 0 };
        rHandTarget = {
          x: chestX + (u < 0.3 ? lerp(10, -14, u / 0.3) : lerp(-14, 40, sw)),
          y: chestY + (u < 0.3 ? lerp(32, 54, u / 0.3) : lerp(54, -18, sw)),
        };
        lHandTarget = { x: chestX - 10, y: chestY + 28 };
        weaponAngle = u < 0.3 ? 1.85 : lerp(1.85, -1.15, sw);
      } else {
        // Heavy overhead cleave / slam (used by Tether ATK3 & Recruit B warhammer assist!)
        const sw = u < 0.42 ? 0 : clamp((u - 0.42) / 0.34, 0, 1);
        hipY = -legH + lerp(-2, 16, sw);
        chestX = hipX + lerp(-8, 28, sw);
        chestY = hipY - p.torsoLen;
        rFootTarget = { x: lerp(18, 36, sw), y: 0 };
        lFootTarget = { x: lerp(-22, -36, sw), y: 0 };
        rHandTarget = {
          x: chestX + (u < 0.42 ? -10 : lerp(-10, 48, sw)),
          y: chestY + (u < 0.42 ? -34 : lerp(-34, 52, sw)),
        };
        lHandTarget =
          this.role === 'recruit_b'
            ? { x: rHandTarget.x - 14, y: rHandTarget.y - 6 }
            : { x: chestX - 14, y: chestY + 28 };
        weaponAngle = u < 0.42 ? -1.95 : lerp(-1.95, 0.72, sw);
      }
    } else if (action === 'HURT' || action === 'STAGGER') {
      const k = Math.sin(clamp(actionProg, 0, 1) * Math.PI);
      hipX = -10 * k;
      hipY = -legH + 8 * k;
      chestX = hipX - 18 * k;
      chestY = hipY - p.torsoLen + 4 * k;
      headPitch = -0.26 * k;
      rHandTarget = { x: chestX - 18, y: chestY + 34 };
      lHandTarget = { x: chestX + 8, y: chestY + 24 };
      rFootTarget = { x: 16, y: 0 };
      lFootTarget = { x: -28, y: 0 };
      weaponAngle = 1.45;
      kneeling = this.role === 'recruit_a' || this.role === 'recruit_b' ? actionProg > 0.65 : false;
    } else if (action === 'DEAD') {
      // Physical knee-buckling -> forward/backward collapse onto floor!
      const d = clamp(actionProg, 0, 1);
      const kneePhase = clamp(d * 2.1, 0, 1);
      const fallPhase = clamp((d - 0.35) / 0.65, 0, 1);
      const easeFall = fallPhase * fallPhase * (3 - 2 * fallPhase);
      hipX = lerp(0, -32, easeFall);
      hipY = lerp(-legH + 6, -34, kneePhase) + easeFall * 22;
      chestX = hipX - easeFall * 54;
      chestY = lerp(hipY - p.torsoLen, -12, easeFall);
      headPitch = lerp(0.1, -0.55, easeFall);
      rFootTarget = { x: 18 - easeFall * 8, y: 0 };
      lFootTarget = { x: -16 - easeFall * 14, y: 0 };
      rHandTarget = { x: chestX - 18, y: chestY + 24 };
      lHandTarget = { x: chestX + 16, y: chestY + 18 };
      weaponAngle = lerp(0.5, 2.95, easeFall);
    }

    // Solve two-bone IK cleanly for all 4 limbs (Zero stretching!)
    const lHip: Vec2 = { x: hipX - 4, y: hipY + 2 };
    const rHip: Vec2 = { x: hipX + 4, y: hipY + 2 };
    const lLegIK = solveTwoBoneIK(lHip, lFootTarget, p.upperLegLen, p.lowerLegLen, -1);
    const rLegIK = solveTwoBoneIK(rHip, rFootTarget, p.upperLegLen, p.lowerLegLen, -1);

    const rShoulder: Vec2 = { x: chestX - 8, y: chestY + 6 };
    const lShoulder: Vec2 = { x: chestX + 8, y: chestY + 6 };
    const rArmIK = solveTwoBoneIK(rShoulder, rHandTarget, p.upperArmLen, p.lowerArmLen, 1);
    const lArmIK = solveTwoBoneIK(lShoulder, lHandTarget, p.upperArmLen, p.lowerArmLen, 1);

    const neck: Vec2 = { x: chestX + 1, y: chestY - p.neckLen };
    const headPos: Vec2 = { x: neck.x + Math.sin(headPitch) * 10, y: neck.y - 14 };

    // Verlet cloth ribbons (Turban tail / Trainer cowl)
    if (this.role === 'protagonist' || this.role === 'recruit_a' || this.role === 'trainer') {
      const tailCol = this.role === 'protagonist' ? '#d96e3a' : this.role === 'recruit_a' ? '#b84b36' : '#1e2736';
      drawVerletRibbon(ctx, this.tailChain, 8 * this.scale, 2.5 * this.scale, tailCol, '#120d0a');
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.worldX, this.worldY);

    // Contact shadow on courtyard stone
    ctx.fillStyle = 'rgba(10, 7, 5, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 3, (action === 'DEAD' ? 48 : 26) * this.scale, 7.5 * this.scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle turning squish feedback
    const turnScale = this.turnTimer > 0 ? 1 - Math.sin((this.turnTimer / 0.22) * Math.PI) * 0.22 : 1;
    ctx.scale(facing * this.scale * turnScale, this.scale * (kneeling ? 0.86 : 1));

    if (bodyRoll !== 0) {
      ctx.translate(0, -44);
      ctx.rotate(bodyRoll);
      ctx.translate(0, 44);
    }
    if (flash > 0) {
      ctx.shadowColor = '#fff6cc';
      ctx.shadowBlur = 18;
    }

    const legW = this.role === 'recruit_b' ? 7.2 : this.role === 'trainer' ? 6.2 : 5.6;
    const armW = this.role === 'recruit_b' ? 6.6 : 5.2;

    // 1. Back Leg & Foot
    drawConnectedLimb(ctx, lHip, lLegIK.mid, lLegIK.end, {
      upperWidth: legW,
      lowerWidth: legW - 0.6,
      bootColor: this.role === 'soldier' || this.role === 'recruit_b' ? '#3d2a1d' : undefined,
    });
    drawArticulatedFoot(
      ctx,
      lLegIK.end,
      lFootPitch,
      14,
      5.5,
      this.role === 'soldier' || this.role === 'recruit_b' ? '#3d2a1d' : '#0f0c0e'
    );

    // Shield worn on back for Recruit B when not blocking/walling!
    if (this.role === 'recruit_b' && !wallMode && !isBlocking && action !== 'BLOCK') {
      this.drawRoundShield(ctx, chestX - 18, chestY + 20, -0.35, 1.02, false, false);
    }

    // 2. Back Weapon Arm & Weapon (for Swords, Spears, Hammers, Staves!)
    drawConnectedLimb(ctx, rShoulder, rArmIK.mid, rArmIK.end, {
      upperWidth: armW,
      lowerWidth: armW - 0.5,
      wrapColor: this.role === 'trainer' ? '#cfc0a3' : undefined,
      ironBracerColor: this.role === 'recruit_b' ? '#68717d' : undefined,
      wristCordColor: this.role === 'protagonist' ? '#eb6e2d' : undefined,
    });
    this.drawRoleWeapon(ctx, rArmIK.end, weaponAngle + this.weaponSpring.value * 0.25, time, wallMode);

    // 3. Torso / Garment / Armour (exact reference sheets!)
    this.drawTorso(ctx, hipX, hipY, chestX, chestY, time);

    // 4. Front Leg & Foot
    drawConnectedLimb(ctx, rHip, rLegIK.mid, rLegIK.end, {
      upperWidth: legW,
      lowerWidth: legW - 0.6,
      bootColor: this.role === 'soldier' || this.role === 'recruit_b' ? '#4a3323' : undefined,
    });
    drawArticulatedFoot(
      ctx,
      rLegIK.end,
      rFootPitch,
      14,
      5.5,
      this.role === 'soldier' || this.role === 'recruit_b' ? '#4a3323' : '#0f0c0e'
    );

    // 5. Neck & Proportional Illustrated Head (exact reference proportions!)
    drawConnectedLimb(ctx, { x: chestX, y: chestY }, neck, headPos, { upperWidth: 5.5, lowerWidth: 5.0 });
    this.drawRoleHead(ctx, headPos, headPitch, action, isBlocking || isParry);

    // 6. Front Arm + Shield (if carrying shield)
    drawConnectedLimb(ctx, lShoulder, lArmIK.mid, lArmIK.end, {
      upperWidth: armW,
      lowerWidth: armW - 0.5,
      wrapColor: this.role === 'trainer' ? '#cfc0a3' : this.role === 'soldier' ? '#6b482e' : undefined,
      ironBracerColor: this.role === 'recruit_b' ? '#68717d' : undefined,
    });

    if (this.role === 'protagonist') {
      const shieldRaise = isBlocking || action === 'BLOCK' || action === 'PARRY' || wallMode ? 1 : 0.25;
      this.drawRoundShield(
        ctx,
        lArmIK.end.x,
        lArmIK.end.y,
        lerp(-0.22, 0.05, shieldRaise),
        0.74,
        isBlocking || wallMode,
        action === 'PARRY'
      );
    } else if (this.role === 'soldier' || (wallMode && (this.role === 'recruit_a' || this.role === 'recruit_b'))) {
      this.drawSunOvalShield(ctx, lArmIK.end.x + 2, lArmIK.end.y - 2, 0.88, shieldBrace);
    } else if (this.role === 'recruit_a') {
      // Side hip shield when spear fighting freely
      this.drawRoundShield(ctx, hipX - 10, hipY + 8, -0.25, 0.72, false, false);
    }

    // Blocking/Parry guard arc
    if (isBlocking || action === 'PARRY') {
      ctx.save();
      ctx.strokeStyle = action === 'PARRY' ? '#fff4c2' : '#f5d076';
      ctx.shadowColor = '#f5d076';
      ctx.shadowBlur = action === 'PARRY' ? 22 : 12;
      ctx.lineWidth = action === 'PARRY' ? 5 : 3;
      ctx.beginPath();
      ctx.arc(lArmIK.end.x + 8, lArmIK.end.y - 4, 28, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    if (showBones) {
      ctx.save();
      ctx.strokeStyle = '#4ade80';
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
        ctx.fillStyle = '#4ade80';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore();
    // Keep unused vx silent for caller flexibility
    void vx;
  }

  private drawTorso(
    ctx: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    cx: number,
    cy: number,
    time: number
  ): void {
    const sw = this.clothSpring.value * 12;

    if (this.role === 'protagonist') {
      // Torn rust-red tunic + draped slate-blue diagonal wrap (protagonist.png!)
      const g = ctx.createLinearGradient(cx - 12, cy, hx + 16, hy + 20);
      g.addColorStop(0, '#be5c47');
      g.addColorStop(1, '#7d3428');
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy);
      ctx.lineTo(cx + 13, cy + 2);
      ctx.lineTo(hx + 16 + sw * 0.4, hy + 22);
      ctx.lineTo(hx + 6 + sw * 0.5, hy + 15);
      ctx.lineTo(hx - 2 + sw * 0.6, hy + 25);
      ctx.lineTo(hx - 12 + sw * 0.4, hy + 15);
      ctx.lineTo(hx - 19 + sw * 0.5, hy + 22);
      ctx.closePath();
      fillWithInkTexture(ctx, g, '#18110e', 2.2, 0.7);

      // Slate-blue shoulder sash draped down opposite hip
      ctx.beginPath();
      ctx.moveTo(cx + 5, cy);
      ctx.lineTo(cx + 14, cy + 2);
      ctx.lineTo(hx + 18 + sw * 0.45, hy + 20);
      ctx.lineTo(hx - 14 + sw * 0.4, hy + 13);
      ctx.quadraticCurveTo(cx - 4, lerp(cy, hy, 0.55), cx + 5, cy);
      ctx.closePath();
      fillWithInkTexture(ctx, '#4d5d73', '#16110f', 2.0, 0.6);
    } else if (this.role === 'trainer') {
      // Layered dark slate-indigo cross tunic + geometric hem trim + twin belt daggers + scroll
      const tunicGrad = ctx.createLinearGradient(cx - 14, cy, hx + 18, hy + 26);
      tunicGrad.addColorStop(0, '#36495c');
      tunicGrad.addColorStop(1, '#1d2733');
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy);
      ctx.lineTo(cx + 15, cy);
      ctx.lineTo(hx + 20 + sw * 0.45, hy + 28);
      ctx.lineTo(hx + 2, hy + 20);
      ctx.lineTo(hx - 19 + sw * 0.4, hy + 30);
      ctx.closePath();
      fillWithInkTexture(ctx, tunicGrad, '#0e131a', 2.3, 0.65);

      // Subtle embroidered gold trim line
      ctx.strokeStyle = 'rgba(218, 178, 112, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy + 4);
      ctx.lineTo(hx + 14, hy + 24);
      ctx.stroke();

      // Draped shawl cowl over shoulders
      const cowl = ctx.createLinearGradient(cx, cy - 6, cx, cy + 20);
      cowl.addColorStop(0, '#2c3b4a');
      cowl.addColorStop(1, '#1a232d');
      ctx.beginPath();
      ctx.moveTo(cx - 19, cy + 2);
      ctx.quadraticCurveTo(cx, cy + 24, cx + 19, cy + 2);
      ctx.lineTo(cx + 14, cy - 6);
      ctx.lineTo(cx - 14, cy - 6);
      ctx.closePath();
      fillWithInkTexture(ctx, cowl, '#0e131a', 2.1, 0.6);

      // Sash + twin tucked curved daggers + tied scroll
      ctx.fillStyle = '#5c4b37';
      ctx.strokeStyle = '#16110d';
      ctx.lineWidth = 1.8;
      ctx.fillRect(hx - 14, hy - 5, 28, 9);
      ctx.strokeRect(hx - 14, hy - 5, 28, 9);
      ctx.fillStyle = '#8b95a5';
      ctx.fillRect(hx - 4, hy - 14, 3.5, 11);
      ctx.fillRect(hx + 3, hy - 13, 3.5, 10);
      ctx.fillStyle = '#cdb68b';
      ctx.beginPath();
      ctx.roundRect(hx - 23, hy - 2, 16, 6.5, 2.5);
      ctx.fill();
      ctx.stroke();
    } else if (this.role === 'recruit_a') {
      // Slate tunic hem + crimson tattered waist tabs + dented patched steel breastplate!
      ctx.beginPath();
      ctx.moveTo(hx - 14, hy + 3);
      ctx.lineTo(hx + 14, hy + 3);
      ctx.lineTo(hx + 17 + sw * 0.4, hy + 24);
      ctx.lineTo(hx - 16 + sw * 0.35, hy + 24);
      ctx.closePath();
      fillWithInkTexture(ctx, '#4f6277', '#141110', 2.0, 0.55);

      ctx.beginPath();
      ctx.moveTo(hx - 13, hy + 2);
      ctx.lineTo(hx + 13, hy + 2);
      ctx.lineTo(hx + 14 + sw * 0.45, hy + 19);
      ctx.lineTo(hx + 4, hy + 13);
      ctx.lineTo(hx - 5, hy + 21);
      ctx.lineTo(hx - 13 + sw * 0.4, hy + 15);
      ctx.closePath();
      fillWithInkTexture(ctx, '#b04838', '#160f0d', 2.0, 0.55);

      const plate = ctx.createLinearGradient(cx - 12, cy, hx + 12, hy);
      plate.addColorStop(0, '#a6aeb8');
      plate.addColorStop(0.6, '#7d858f');
      plate.addColorStop(1, '#585f69');
      ctx.beginPath();
      ctx.moveTo(cx - 13, cy + 2);
      ctx.lineTo(cx + 13, cy + 2);
      ctx.lineTo(hx + 11, hy - 2);
      ctx.lineTo(hx - 11, hy - 2);
      ctx.closePath();
      fillWithInkTexture(ctx, plate, '#181a1f', 2.2, 0.45);

      // Leather shoulder straps & belt + sheathed curved sword
      ctx.fillStyle = '#8b4532';
      ctx.fillRect(cx - 12, cy - 1, 5, 11);
      ctx.fillRect(cx + 7, cy - 1, 5, 11);
      ctx.fillStyle = '#6f4c31';
      ctx.strokeStyle = '#18120d';
      ctx.lineWidth = 1.8;
      ctx.fillRect(hx - 13, hy - 4, 26, 7.5);
      ctx.strokeRect(hx - 13, hy - 4, 26, 7.5);
    } else if (this.role === 'recruit_b') {
      // Broad stocky olive-tan lamellar cuirass + layered skirt + riveted steel shoulder pauldrons!
      const skirt = ctx.createLinearGradient(hx - 18, hy, hx + 18, hy + 26);
      skirt.addColorStop(0, '#78674c');
      skirt.addColorStop(1, '#4c402e');
      ctx.beginPath();
      ctx.moveTo(hx - 17, hy + 2);
      ctx.lineTo(hx + 17, hy + 2);
      ctx.lineTo(hx + 21 + sw * 0.35, hy + 27);
      ctx.lineTo(hx - 20 + sw * 0.3, hy + 27);
      ctx.closePath();
      fillWithInkTexture(ctx, skirt, '#15120d', 2.2, 0.65);

      const cuir = ctx.createLinearGradient(cx - 18, cy, hx + 16, hy);
      cuir.addColorStop(0, '#8e7b5a');
      cuir.addColorStop(1, '#584b36');
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy + 2);
      ctx.lineTo(cx + 18, cy + 2);
      ctx.lineTo(hx + 15, hy - 2);
      ctx.lineTo(hx - 15, hy - 2);
      ctx.closePath();
      fillWithInkTexture(ctx, cuir, '#16120c', 2.4, 0.6);

      // Vertical quilting lines + belt + sheathed broadsword hilt
      ctx.strokeStyle = 'rgba(22, 16, 10, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 4);
      ctx.lineTo(hx, hy - 2);
      ctx.stroke();

      ctx.fillStyle = '#4f3b26';
      ctx.strokeStyle = '#140f0a';
      ctx.lineWidth = 1.8;
      ctx.fillRect(hx - 17, hy - 5, 34, 8.5);
      ctx.strokeRect(hx - 17, hy - 5, 34, 8.5);

      // Riveted steel pauldrons on both shoulders!
      const paul = ctx.createLinearGradient(cx - 22, cy - 4, cx + 22, cy + 14);
      paul.addColorStop(0, '#9ba4b0');
      paul.addColorStop(1, '#4f5763');
      ctx.fillStyle = paul;
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx - 15, cy + 5, 11, 8, -0.35, 0, Math.PI * 2);
      ctx.ellipse(cx + 15, cy + 5, 11, 8, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Royal Infantry Soldier: slate tunic + olive gambeson + steel pauldrons
      ctx.beginPath();
      ctx.moveTo(hx - 13, hy + 2);
      ctx.lineTo(hx + 13, hy + 2);
      ctx.lineTo(hx + 17, hy + 21);
      ctx.lineTo(hx - 17, hy + 21);
      ctx.closePath();
      fillWithInkTexture(ctx, '#425166', '#14100d', 2.0, 0.6);

      const gamb = ctx.createLinearGradient(cx - 13, cy, hx + 13, hy);
      gamb.addColorStop(0, '#72614a');
      gamb.addColorStop(1, '#493d2e');
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 2);
      ctx.lineTo(cx + 14, cy + 2);
      ctx.lineTo(hx + 13, hy - 2);
      ctx.lineTo(hx - 13, hy - 2);
      ctx.closePath();
      fillWithInkTexture(ctx, gamb, '#14100d', 2.2, 0.65);

      ctx.fillStyle = '#3f2a1c';
      ctx.strokeStyle = '#140f0b';
      ctx.lineWidth = 1.8;
      ctx.fillRect(hx - 14, hy - 4, 28, 8);
      ctx.strokeRect(hx - 14, hy - 4, 28, 8);

      ctx.fillStyle = '#7e8894';
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx - 12, cy + 5, 9.5, 7, -0.35, 0, Math.PI * 2);
      ctx.ellipse(cx + 12, cy + 5, 9.5, 7, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    void time;
  }

  private drawRoleHead(
    ctx: CanvasRenderingContext2D,
    pos: Vec2,
    pitch: number,
    action: RigAction,
    bracing: boolean
  ): void {
    const r = this.role === 'recruit_b' ? 16.5 : this.role === 'trainer' ? 15.5 : 15;
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pitch);

    // Shaded bone-cream stickman skull matching reference sheets
    const fg = ctx.createRadialGradient(-4, -4, 3, 0, 0, r + 2);
    fg.addColorStop(0, '#fbf7ef');
    fg.addColorStop(0.76, '#eae1d2');
    fg.addColorStop(1, '#c6b9a6');
    ctx.fillStyle = fg;
    ctx.strokeStyle = '#14100e';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (this.role === 'protagonist') {
      // Worried nervous Tether -> determined when parrying/attacking!
      const intense = action === 'PARRY' || action === 'ATTACK' || action === 'ATTACK_3' || bracing;
      ctx.fillStyle = '#161312';
      ctx.beginPath();
      ctx.ellipse(3.5, 1, 1.8, intense ? 2.1 : 2.6, 0, 0, Math.PI * 2);
      ctx.ellipse(10.5, 1, 1.8, intense ? 2.1 : 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#161312';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      if (intense) {
        ctx.moveTo(0, -4);
        ctx.lineTo(7, -2);
        ctx.moveTo(8, -2);
        ctx.lineTo(14, -4);
      } else {
        // Nervous raised slanted brows
        ctx.moveTo(0, -2.5);
        ctx.lineTo(6.5, -4.8);
        ctx.moveTo(8.5, -4.8);
        ctx.lineTo(13.5, -2.5);
      }
      ctx.moveTo(3, 8.5);
      ctx.quadraticCurveTo(7, intense ? 7.5 : 6.5, 11, 8.5);
      ctx.stroke();

      // Bead of nervous sweat
      ctx.fillStyle = '#c8e4f5';
      ctx.strokeStyle = '#22313f';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.quadraticCurveTo(-8.5, 1.5, -6, 3);
      ctx.quadraticCurveTo(-3.5, 1.5, -6, -3);
      ctx.fill();
      ctx.stroke();

      // Wrapped burnt-orange turban headwrap
      const wg = ctx.createLinearGradient(-r, -r - 8, r, -2);
      wg.addColorStop(0, '#eb7f44');
      wg.addColorStop(1, '#a94822');
      ctx.beginPath();
      ctx.moveTo(-r - 2, -2);
      ctx.quadraticCurveTo(-r - 3, -r - 9, 2, -r - 7);
      ctx.quadraticCurveTo(r + 4, -r - 6, r + 1, -3);
      ctx.quadraticCurveTo(0, -9, -r - 2, -2);
      ctx.closePath();
      fillWithInkTexture(ctx, wg, '#18100c', 2.2, 0.55);
      ctx.strokeStyle = 'rgba(22, 12, 8, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.quadraticCurveTo(2, -16, 13, -8);
      ctx.moveTo(-9, -7);
      ctx.quadraticCurveTo(4, -12, 14, -5);
      ctx.stroke();
    } else if (this.role === 'trainer') {
      // Half-lidded composed eyes + cheek scar + ash-gray hair lock + lower face mask + dark turban!
      ctx.strokeStyle = '#181b22';
      ctx.lineWidth = 1.7;
      ctx.fillStyle = '#15181e';
      ctx.beginPath();
      ctx.ellipse(9, -1.5, 2.0, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(5.5, -4);
      ctx.lineTo(13, -3.5);
      ctx.stroke();
      // Vertical scar
      ctx.strokeStyle = 'rgba(92, 54, 48, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(10, 1.5);
      ctx.lineTo(9.5, 6);
      ctx.stroke();

      // Lower face dark cloth mask
      ctx.beginPath();
      ctx.arc(0, 0, r + 0.5, 0.12, Math.PI - 0.12);
      ctx.quadraticCurveTo(2, 1, r + 0.5, 0.12);
      ctx.closePath();
      fillWithInkTexture(ctx, '#1e2530', '#0c0f15', 2.0, 0.5);

      // Swept ash-gray hair bangs covering back/left eye
      ctx.fillStyle = '#b4b8bd';
      ctx.strokeStyle = '#181a1f';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-10, -8);
      ctx.quadraticCurveTo(0, -10, 5, 3);
      ctx.lineTo(-1, 0);
      ctx.lineTo(-3, 5);
      ctx.quadraticCurveTo(-13, 0, -10, -8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dark indigo turban wrap
      const tg = ctx.createLinearGradient(-r, -r - 8, r, -2);
      tg.addColorStop(0, '#364354');
      tg.addColorStop(1, '#1a222d');
      ctx.beginPath();
      ctx.moveTo(-r - 2, -3);
      ctx.quadraticCurveTo(-r - 2, -r - 9, 2, -r - 7);
      ctx.quadraticCurveTo(r + 4, -r - 5, r + 1, -4);
      ctx.quadraticCurveTo(0, -9, -r - 2, -3);
      ctx.closePath();
      fillWithInkTexture(ctx, tg, '#0e131a', 2.2, 0.55);
    } else if (this.role === 'recruit_a') {
      // Confident half-smirk + raised eyebrow + terracotta headband wrap
      ctx.fillStyle = '#161312';
      ctx.beginPath();
      ctx.ellipse(4, 0, 1.8, 2.0, 0, 0, Math.PI * 2);
      ctx.ellipse(11, 0, 1.8, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#161312';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(1, -4.5);
      ctx.lineTo(6.5, -3);
      ctx.moveTo(8.5, -5.2);
      ctx.lineTo(14, -4);
      ctx.moveTo(4, 6.5);
      ctx.quadraticCurveTo(9, 8.2, 12.5, 5.5);
      ctx.stroke();

      const rg = ctx.createLinearGradient(-r, -r - 6, r, -2);
      rg.addColorStop(0, '#c65a44');
      rg.addColorStop(1, '#8c3626');
      ctx.beginPath();
      ctx.moveTo(-r - 2, -3);
      ctx.quadraticCurveTo(-r - 2, -r - 7, 1, -r - 5);
      ctx.quadraticCurveTo(r + 3, -r - 5, r + 1, -4);
      ctx.quadraticCurveTo(0, -8, -r - 2, -3);
      ctx.closePath();
      fillWithInkTexture(ctx, rg, '#18100c', 2.1, 0.55);
    } else if (this.role === 'recruit_b') {
      // Thick scowl + dark bandana + chin stubble/beard!
      ctx.fillStyle = 'rgba(46, 38, 30, 0.55)';
      for (let sx = -4; sx <= 12; sx += 3.2) {
        ctx.fillRect(sx, 7.5 + (sx % 2), 1.4, 3.2);
      }
      ctx.fillStyle = '#151312';
      ctx.beginPath();
      ctx.ellipse(4, -0.5, 2.0, 2.2, 0, 0, Math.PI * 2);
      ctx.ellipse(11.5, -0.5, 2.0, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#151312';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(0.5, -4.5);
      ctx.lineTo(7, -2.2);
      ctx.moveTo(9, -2.2);
      ctx.lineTo(14.5, -4.5);
      ctx.moveTo(3, 7.2);
      ctx.lineTo(11, 6.4);
      ctx.stroke();

      // Charcoal headband + tied tail
      const bg = ctx.createLinearGradient(-r, -r - 4, r, -2);
      bg.addColorStop(0, '#4a4740');
      bg.addColorStop(1, '#262420');
      ctx.beginPath();
      ctx.arc(0, -1, r + 0.8, Math.PI * 1.05, -0.15, false);
      ctx.quadraticCurveTo(0, -7, -r - 0.8, -1);
      ctx.closePath();
      fillWithInkTexture(ctx, bg, '#12110e', 2.0, 0.55);
      ctx.fillStyle = '#262420';
      ctx.beginPath();
      ctx.moveTo(-r + 1, -2);
      ctx.lineTo(-r - 9, -6);
      ctx.lineTo(-r - 6, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Soldier: determined eyes + riveted steel kettle helm with nasal bar!
      ctx.fillStyle = '#151312';
      ctx.beginPath();
      ctx.ellipse(4, 1, 1.8, 2.0, 0, 0, Math.PI * 2);
      ctx.ellipse(11, 1, 1.8, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();

      const hg = ctx.createLinearGradient(-r, -r - 4, r, 0);
      hg.addColorStop(0, '#9ba5b2');
      hg.addColorStop(0.6, '#656e7a');
      hg.addColorStop(1, '#3b424d');
      ctx.beginPath();
      ctx.arc(0, -3, r + 2.2, Math.PI * 0.98, 0.08, false);
      ctx.closePath();
      fillWithInkTexture(ctx, hg, '#14171c', 2.2, 0.4);

      ctx.fillStyle = '#4e5662';
      ctx.beginPath();
      ctx.ellipse(0, -3, r + 6.5, 4.8, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#707985';
      ctx.fillRect(5.5, -3, 3.2, 8.5);
      ctx.strokeRect(5.5, -3, 3.2, 8.5);
    }

    ctx.restore();
  }

  private drawRoleWeapon(
    ctx: CanvasRenderingContext2D,
    hand: Vec2,
    angle: number,
    time: number,
    wallMode: boolean
  ): void {
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(angle);

    if (wallMode || this.role === 'recruit_a' || this.role === 'soldier') {
      // War Spear (Recruit A gets cloth tassel below iron blade!)
      ctx.fillStyle = '#6f4b2e';
      ctx.strokeStyle = '#18100a';
      ctx.lineWidth = 1.9;
      ctx.fillRect(-38, -3, 118, 6);
      ctx.strokeRect(-38, -3, 118, 6);

      if (this.role === 'recruit_a') {
        const sw = Math.sin(time * 6.5) * 4;
        ctx.fillStyle = '#b4926c';
        ctx.beginPath();
        ctx.moveTo(76, 3);
        ctx.quadraticCurveTo(68, 12 + sw, 60, 18 + sw * 0.6);
        ctx.lineTo(72, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(80, -3.5);
      ctx.lineTo(94, -7);
      ctx.lineTo(122, 0);
      ctx.lineTo(94, 7);
      ctx.lineTo(80, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (this.role === 'recruit_b') {
      // Massive rectangular two-handed warhammer (recruit_B.png!)
      ctx.fillStyle = '#6c492d';
      ctx.strokeStyle = '#18100a';
      ctx.lineWidth = 2.0;
      ctx.fillRect(-26, -3.5, 92, 7);
      ctx.strokeRect(-26, -3.5, 92, 7);

      const hg = ctx.createLinearGradient(54, -20, 82, 20);
      hg.addColorStop(0, '#9fa8b4');
      hg.addColorStop(1, '#525a66');
      ctx.beginPath();
      ctx.roundRect(54, -20, 26, 40, 3);
      fillWithInkTexture(ctx, hg, '#14171c', 2.2, 0.45);
      ctx.strokeStyle = '#20242c';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(58, -16, 18, 32);
    } else if (this.role === 'trainer') {
      // Long worn hardwood quarterstaff with cream cloth center wrap
      ctx.fillStyle = '#795533';
      ctx.strokeStyle = '#1c120b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.roundRect(-72, -4, 166, 8, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#d3c2a3';
      ctx.fillRect(-13, -5, 26, 10);
      ctx.strokeRect(-13, -5, 26, 10);
    } else {
      // Protagonist's chipped curved mortal talwar!
      ctx.fillStyle = '#5c4028';
      ctx.strokeStyle = '#181310';
      ctx.lineWidth = 1.8;
      ctx.fillRect(-16, -3.5, 15, 7);
      ctx.strokeRect(-16, -3.5, 15, 7);
      ctx.fillStyle = '#7c7872';
      ctx.fillRect(-2, -10, 5, 20);
      ctx.strokeRect(-2, -10, 5, 20);

      const bg = ctx.createLinearGradient(3, -6, 70, 6);
      bg.addColorStop(0, '#cbd5e1');
      bg.addColorStop(1, '#94a3b8');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(3, -4.5);
      ctx.lineTo(44, -6.5);
      ctx.lineTo(47, -2.5);
      ctx.lineTo(52, -5.8);
      ctx.lineTo(74, 0.5);
      ctx.lineTo(58, 6);
      ctx.lineTo(3, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawRoundShield(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    ang: number,
    s = 1,
    blk = false,
    isParry = false
  ): void {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.scale(s, s);
    if (blk || isParry) {
      ctx.shadowColor = isParry ? '#fff0a8' : '#f5d076';
      ctx.shadowBlur = isParry ? 20 : 12;
    }
    ctx.fillStyle = '#7e4f32';
    ctx.strokeStyle = isParry ? '#fff2cc' : blk ? '#f5d076' : '#241711';
    ctx.lineWidth = isParry ? 3.2 : 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#6c737d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14.5, 21.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#9aa3af';
    ctx.beginPath();
    ctx.ellipse(2, 0, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e1b18';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  private drawSunOvalShield(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale = 1,
    brace = 0
  ): void {
    ctx.save();
    ctx.translate(x + brace * 4, y);
    ctx.scale(scale, scale);
    if (brace > 0.35) {
      ctx.shadowColor = '#f5d076';
      ctx.shadowBlur = 12 * brace;
    }
    const rx = 23;
    const ry = 46;
    const wg = ctx.createLinearGradient(-rx, -ry, rx, ry);
    wg.addColorStop(0, '#8a5733');
    wg.addColorStop(1, '#5a361d');
    ctx.fillStyle = wg;
    ctx.strokeStyle = brace > 0.45 ? '#f5d076' : '#1b120c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#c49746';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx - 4, ry - 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#d9a441';
    ctx.strokeStyle = '#2d1c10';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.16) * 7, Math.sin(a - 0.16) * 11);
      ctx.lineTo(Math.cos(a) * 18, Math.sin(a) * 26);
      ctx.lineTo(Math.cos(a + 0.16) * 7, Math.sin(a + 0.16) * 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#f5d076';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d1c10';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
}
