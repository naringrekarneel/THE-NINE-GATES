import {
  drawCachedPart,
  getProtagonistChestPart,
  getRecruitAChestPart,
  getRecruitBChestPart,
  getSoldierChestPart,
  getTrainerChestPart,
  traceOrganicHead,
} from './PartAtlas';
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
  drawSculptedHand,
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
    strideLen: 22,
    stepHeight: 13,
    cycleRate: 2.35,
    bobAmp: 4.0,
    hipDrop: 3,
    forwardLean: 7,
    armSwing: 14,
    hunch: 5,
    baseStanceHalf: 15,
    upperLegLen: 41,
    lowerLegLen: 41,
    upperArmLen: 29,
    lowerArmLen: 28,
    torsoLen: 63,
    neckLen: 8,
  },
  trainer: {
    strideLen: 25,
    stepHeight: 11,
    cycleRate: 1.95,
    bobAmp: 2.4,
    hipDrop: 2,
    forwardLean: 4,
    armSwing: 10,
    hunch: 0,
    baseStanceHalf: 16,
    upperLegLen: 46,
    lowerLegLen: 46,
    upperArmLen: 31,
    lowerArmLen: 30,
    torsoLen: 68,
    neckLen: 9,
  },
  recruit_a: {
    strideLen: 27,
    stepHeight: 15,
    cycleRate: 2.55,
    bobAmp: 4.2,
    hipDrop: 3,
    forwardLean: 8,
    armSwing: 16,
    hunch: 2,
    baseStanceHalf: 17,
    upperLegLen: 43,
    lowerLegLen: 43,
    upperArmLen: 30,
    lowerArmLen: 29,
    torsoLen: 64,
    neckLen: 8,
  },
  recruit_b: {
    strideLen: 23,
    stepHeight: 11,
    cycleRate: 1.85,
    bobAmp: 5.0,
    hipDrop: 4,
    forwardLean: 9,
    armSwing: 12,
    hunch: 3,
    baseStanceHalf: 20,
    upperLegLen: 42,
    lowerLegLen: 42,
    upperArmLen: 31,
    lowerArmLen: 30,
    torsoLen: 66,
    neckLen: 7,
  },
  soldier: {
    strideLen: 23,
    stepHeight: 12,
    cycleRate: 2.1,
    bobAmp: 3.5,
    hipDrop: 3,
    forwardLean: 6,
    armSwing: 12,
    hunch: 2,
    baseStanceHalf: 16,
    upperLegLen: 42,
    lowerLegLen: 42,
    upperArmLen: 29,
    lowerArmLen: 28,
    torsoLen: 64,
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

    // Muscular sleeved & trousered human proportions (ZERO thin black stick limbs!)
    const thighW = this.role === 'recruit_b' ? 16.0 : this.role === 'trainer' ? 13.5 : 12.2;
    const calfW = this.role === 'recruit_b' ? 11.8 : this.role === 'trainer' ? 9.8 : 8.8;
    const bicepW = this.role === 'recruit_b' ? 13.8 : this.role === 'trainer' ? 11.8 : 10.4;
    const forearmW = this.role === 'recruit_b' ? 11.0 : 8.4;

    const skinTone = this.role === 'protagonist' ? '#cba387' : this.role === 'trainer' ? '#b08b72' : '#c0987c';
    const pantCol =
      this.role === 'trainer'
        ? '#202b38'
        : this.role === 'recruit_b'
        ? '#453b2d'
        : this.role === 'soldier'
        ? '#35404f'
        : '#362d28';
    const sleeveCol =
      this.role === 'protagonist'
        ? '#a44735'
        : this.role === 'trainer'
        ? '#273545'
        : this.role === 'recruit_a'
        ? '#9c4030'
        : this.role === 'recruit_b'
        ? '#69593e'
        : '#5e503d';

    // 1. Back Leg & Sculpted Leather War Boot
    drawConnectedLimb(ctx, lHip, lLegIK.mid, lLegIK.end, {
      upperWidth: thighW,
      lowerWidth: calfW,
      upperColor: pantCol,
      lowerColor: pantCol,
      highlightColor: '#4c423b',
      textureKind: 'cloth',
      kneeGuardColor: this.role === 'recruit_b' || this.role === 'soldier' ? '#6c7582' : undefined,
      bootColor: this.role === 'recruit_b' ? '#362519' : '#4a3222',
    });
    drawArticulatedFoot(ctx, lLegIK.end, lFootPitch, 16, 6.2, this.role === 'recruit_b' ? '#362519' : '#452e1e');

    // Shield worn on back for Recruit B when not blocking/walling!
    if (this.role === 'recruit_b' && !wallMode && !isBlocking && action !== 'BLOCK') {
      this.drawRoundShield(ctx, chestX - 18, chestY + 20, -0.35, 1.02, false, false);
    }

    // 2. Back Weapon Arm & Weapon + Warm Skin/Gauntlet Grip Hand!
    drawConnectedLimb(ctx, rShoulder, rArmIK.mid, rArmIK.end, {
      upperWidth: bicepW,
      lowerWidth: forearmW,
      upperColor: sleeveCol,
      lowerColor: skinTone,
      highlightColor: '#dab89e',
      textureKind: 'cloth',
      wrapColor: this.role === 'trainer' ? '#cfc0a3' : undefined,
      ironBracerColor: this.role === 'recruit_b' ? '#6e7885' : undefined,
      wristCordColor: this.role === 'protagonist' ? '#eb6e2d' : undefined,
    });
    this.drawRoleWeapon(ctx, rArmIK.end, weaponAngle + this.weaponSpring.value * 0.25, time, wallMode);
    drawSculptedHand(
      ctx,
      rArmIK.end,
      weaponAngle,
      this.role === 'recruit_b' ? 5.2 : 4.4,
      false,
      this.role === 'recruit_b' ? '#4a505a' : skinTone
    );

    // 3. Torso / Garment / Armour (exact reference sheets!)
    this.drawTorso(ctx, hipX, hipY, chestX, chestY, time);

    // 4. Front Leg & Boot
    drawConnectedLimb(ctx, rHip, rLegIK.mid, rLegIK.end, {
      upperWidth: thighW,
      lowerWidth: calfW,
      upperColor: pantCol,
      lowerColor: pantCol,
      highlightColor: '#564b44',
      textureKind: 'cloth',
      kneeGuardColor: this.role === 'recruit_b' || this.role === 'soldier' ? '#7a8492' : undefined,
      bootColor: this.role === 'recruit_b' ? '#3f2b1d' : '#523726',
    });
    drawArticulatedFoot(ctx, rLegIK.end, rFootPitch, 16, 6.2, this.role === 'recruit_b' ? '#3f2b1d' : '#4d3423');

    // 5. Anatomical Neck & Semi-Realistic Sculpted Head!
    drawConnectedLimb(ctx, { x: chestX, y: chestY }, neck, headPos, {
      upperWidth: this.role === 'recruit_b' ? 12 : 9.5,
      lowerWidth: this.role === 'recruit_b' ? 11 : 8.8,
      upperColor: skinTone,
      lowerColor: skinTone,
      highlightColor: '#dfb99e',
    });
    this.drawRoleHead(ctx, headPos, headPitch, action, isBlocking || isParry);

    // 6. Front Arm + Sculpted Hand + Shield (if carrying shield)
    drawConnectedLimb(ctx, lShoulder, lArmIK.mid, lArmIK.end, {
      upperWidth: bicepW,
      lowerWidth: forearmW,
      upperColor: sleeveCol,
      lowerColor: skinTone,
      highlightColor: '#dab89e',
      textureKind: 'cloth',
      wrapColor: this.role === 'trainer' ? '#cfc0a3' : this.role === 'soldier' ? '#6b482e' : undefined,
      ironBracerColor: this.role === 'recruit_b' ? '#6e7885' : undefined,
    });
    drawSculptedHand(
      ctx,
      lArmIK.end,
      0.2,
      this.role === 'recruit_b' ? 5.2 : 4.4,
      false,
      this.role === 'recruit_b' ? '#4a505a' : skinTone
    );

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
    const midX = (cx + hx) * 0.5;
    const midY = (cy + hy) * 0.5;
    const spineTilt = Math.atan2(cx - hx, hy - cy) * 0.85;
    const part =
      this.role === 'protagonist'
        ? getProtagonistChestPart()
        : this.role === 'trainer'
        ? getTrainerChestPart()
        : this.role === 'recruit_a'
        ? getRecruitAChestPart()
        : this.role === 'recruit_b'
        ? getRecruitBChestPart()
        : getSoldierChestPart();

    // Seamless hip/pelvis join bridge so striding legs never reveal a gap under the tunic skirt
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(spineTilt);
    ctx.fillStyle = this.role === 'trainer' ? '#1c2432' : this.role === 'recruit_b' ? '#3f352b' : '#2c2420';
    ctx.strokeStyle = '#140c09';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.ellipse(0, -1, 13.5, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    drawCachedPart(ctx, part, midX, midY + 3, spineTilt, 1.08, 1.22);
    void time;
  }

  private drawRoleHead(
    ctx: CanvasRenderingContext2D,
    pos: Vec2,
    pitch: number,
    action: RigAction,
    bracing: boolean
  ): void {
    // Semi-realistic ~7.2-head warrior cranium proportion (with nose bridge, eye sockets, ear & jaw!)
    const r = this.role === 'recruit_b' ? 14.5 : this.role === 'trainer' ? 13.6 : 13.2;
    const skinBase = this.role === 'protagonist' ? '#d4ac90' : this.role === 'trainer' ? '#ba967c' : '#c79f83';
    const skinShadow = this.role === 'protagonist' ? '#9e755a' : '#85644d';

    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(pitch);

    // Ear silhouette on back jaw
    ctx.fillStyle = skinShadow;
    ctx.strokeStyle = '#18100c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-r * 0.72, 2, 2.8, 4.2, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sculpted semi-realistic cranium + cheekbones + jawline
    const sg = ctx.createRadialGradient(r * 0.2, -r * 0.25, 2, 0, 0, r * 1.1);
    sg.addColorStop(0, '#e6c2a8');
    sg.addColorStop(0.65, skinBase);
    sg.addColorStop(1, skinShadow);
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#160e0b';
    ctx.lineWidth = 2.4;
    traceOrganicHead(ctx, 0, 0, r * 0.94, r * 1.08, 0.79);
    ctx.fill();
    ctx.save();
    ctx.clip();
    // Orbital brow shadow & cheek hollow shading
    ctx.fillStyle = 'rgba(72, 38, 24, 0.26)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.48, r * 0.14, r * 0.56, r * 1.06, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-r, -6, r * 2, 4.5);
    ctx.restore();
    ctx.stroke();

    // Sculpted nose bridge & tip shadow (semi-realistic facial landmark!)
    ctx.strokeStyle = 'rgba(64, 34, 22, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(7.2, -2);
    ctx.lineTo(9.8, 3.8);
    ctx.lineTo(7.4, 4.8);
    ctx.stroke();

    if (this.role === 'protagonist') {
      // Expressive nervous -> fierce Tether eyes (sclera + dark iris) & curved brows
      const intense = action === 'PARRY' || action === 'ATTACK' || action === 'ATTACK_3' || bracing;
      [2.2, 9.6].forEach((ex) => {
        ctx.fillStyle = '#f5eee6';
        ctx.beginPath();
        ctx.ellipse(ex, -0.8, 2.3, intense ? 1.5 : 1.9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1e1612';
        ctx.beginPath();
        ctx.arc(ex + 0.5, -0.8, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#1b110c';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      if (intense) {
        ctx.moveTo(-0.5, -4);
        ctx.lineTo(5.5, -2.5);
        ctx.moveTo(7.5, -2.5);
        ctx.lineTo(12.2, -4);
      } else {
        ctx.moveTo(-0.5, -2.6);
        ctx.lineTo(4.8, -4.8);
        ctx.moveTo(7.5, -4.8);
        ctx.lineTo(12, -2.6);
      }
      ctx.moveTo(3.2, 8.2);
      ctx.quadraticCurveTo(6.8, intense ? 7.2 : 6.4, 9.8, 8.2);
      ctx.stroke();

      // Grit/bruise & sweat bead
      ctx.fillStyle = '#c8e4f5';
      ctx.strokeStyle = '#22313f';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(-5.5, -1.5);
      ctx.quadraticCurveTo(-7.5, 2.4, -5.5, 3.8);
      ctx.quadraticCurveTo(-3.5, 2.4, -5.5, -1.5);
      ctx.fill();
      ctx.stroke();

      // Thick bulbous wrapped burnt-orange headwrap covering crown & forehead cleanly!
      ctx.fillStyle = '#d96534';
      ctx.strokeStyle = '#140c09';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r - 3, 1);
      ctx.bezierCurveTo(-r - 5, -r - 11, 0, -r - 12, r + 3, -4);
      ctx.quadraticCurveTo(r + 2, -1, 0, -5.5);
      ctx.quadraticCurveTo(-r * 0.5, -6, -r - 3, 1);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(84, 24, 10, 0.34)';
      ctx.fillRect(-r - 6, -r - 12, r + 1, r + 14);
      ctx.restore();
      ctx.stroke();
      ctx.strokeStyle = '#140c09';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, -12);
      ctx.quadraticCurveTo(2, -15, 14, -7);
      ctx.moveTo(-10, -7);
      ctx.quadraticCurveTo(3, -10, 14, -4.5);
      ctx.stroke();
    } else if (this.role === 'trainer') {
      // Battle-hardened eye (sclera + dark iris) + cheek scar + ash-gray hair lock + tall wrapped face mask + dark turban!
      ctx.fillStyle = '#eee6dd';
      ctx.beginPath();
      ctx.ellipse(9.2, -1.6, 2.3, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#12151c';
      ctx.beginPath();
      ctx.arc(9.6, -1.6, 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#12151c';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(5.2, -4.5);
      ctx.lineTo(13.2, -3.8);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(92, 54, 48, 0.78)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(10, 0.5);
      ctx.lineTo(9.4, 5.2);
      ctx.stroke();

      // Snug dark wrapped cloth mask high over nose bridge & chin
      ctx.fillStyle = '#1c2430';
      ctx.strokeStyle = '#0c0f15';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(-r - 1, -0.5);
      ctx.quadraticCurveTo(4, -2.5, r + 1.2, 0.5);
      ctx.arc(0, 0, r + 1, 0.05, Math.PI - 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sweeping ash-gray hair lock shading left eye
      ctx.fillStyle = '#b4b8bd';
      ctx.strokeStyle = '#14171d';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-11, -7);
      ctx.quadraticCurveTo(1, -11, 5.5, 2.5);
      ctx.lineTo(-1, -0.5);
      ctx.lineTo(-3, 4.5);
      ctx.quadraticCurveTo(-14, -1, -11, -7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Thick folded indigo turban wrap
      ctx.fillStyle = '#2d3b4d';
      ctx.strokeStyle = '#0d1118';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r - 3, -1);
      ctx.bezierCurveTo(-r - 4, -r - 11, 2, -r - 11, r + 3, -3.5);
      ctx.quadraticCurveTo(0, -8.5, -r - 3, -1);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(10, 14, 22, 0.36)';
      ctx.fillRect(-r - 6, -r - 12, r + 1, r + 14);
      ctx.restore();
      ctx.stroke();
      ctx.strokeStyle = '#0d1118';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-11, -12);
      ctx.quadraticCurveTo(2, -15, 14, -7);
      ctx.stroke();
    } else if (this.role === 'recruit_a') {
      // Confident half-smirk + raised eyebrow + sclera/iris + folded terracotta headwrap
      [3.6, 10.6].forEach((ex) => {
        ctx.fillStyle = '#f3ece4';
        ctx.beginPath();
        ctx.ellipse(ex, -0.4, 2.1, 1.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b130e';
        ctx.beginPath();
        ctx.arc(ex + 0.5, -0.4, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#140d0a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0.8, -4.2);
      ctx.lineTo(6.2, -3.0);
      ctx.moveTo(8.2, -5.0);
      ctx.lineTo(13.2, -3.8);
      ctx.moveTo(3.6, 7.6);
      ctx.quadraticCurveTo(8.4, 9.0, 11.4, 6.4);
      ctx.stroke();

      ctx.fillStyle = '#bf513c';
      ctx.strokeStyle = '#140c09';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r - 2.5, -0.5);
      ctx.bezierCurveTo(-r - 3.5, -r - 9.5, 1, -r - 9.5, r + 2.5, -3);
      ctx.quadraticCurveTo(0, -8, -r - 2.5, -0.5);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(42, 12, 8, 0.32)';
      ctx.fillRect(-r - 5, -r - 10, r, r + 12);
      ctx.restore();
      ctx.stroke();
    } else if (this.role === 'recruit_b') {
      // Heavy beard & jaw stubble + furious scowl + sclera/iris + thick charcoal tied bandana
      ctx.fillStyle = 'rgba(42, 34, 28, 0.72)';
      for (let sx = -4; sx <= 12; sx += 2.6) {
        ctx.fillRect(sx, 7.8 + (Math.abs(sx) % 2), 1.6, 4.4);
      }
      [3.8, 11.0].forEach((ex) => {
        ctx.fillStyle = '#f2eae1';
        ctx.beginPath();
        ctx.ellipse(ex, -0.8, 2.1, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#160e0b';
        ctx.beginPath();
        ctx.arc(ex + 0.5, -0.8, 1.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.strokeStyle = '#140d0a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0.5, -4.6);
      ctx.lineTo(6.8, -2.0);
      ctx.moveTo(8.6, -2.0);
      ctx.lineTo(13.8, -4.6);
      ctx.moveTo(3, 7.6);
      ctx.lineTo(10.8, 6.8);
      ctx.stroke();

      ctx.fillStyle = '#38342e';
      ctx.strokeStyle = '#12100d';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(-r - 2, 0);
      ctx.bezierCurveTo(-r - 2, -r - 8, 1, -r - 8, r + 2, -2);
      ctx.quadraticCurveTo(0, -7, -r - 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#24211d';
      ctx.beginPath();
      ctx.moveTo(-r + 1, -2);
      ctx.lineTo(-r - 10, -6.5);
      ctx.lineTo(-r - 6, 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Royal Soldier: Domed riveted iron kettle-helm + brim + nasal guard + resolute sclera/iris
      [3.8, 10.6].forEach((ex) => {
        ctx.fillStyle = '#efe8df';
        ctx.beginPath();
        ctx.ellipse(ex, 0.6, 1.9, 1.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#140e0b';
        ctx.beginPath();
        ctx.arc(ex + 0.4, 0.6, 1.1, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = '#7e8896';
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -2, r + 2.5, Math.PI * 0.98, 0.06, false);
      ctx.closePath();
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(20, 24, 32, 0.35)';
      ctx.fillRect(-r - 4, -r - 6, r + 1, r + 8);
      ctx.restore();
      ctx.stroke();

      ctx.fillStyle = '#58606d';
      ctx.beginPath();
      ctx.ellipse(0, -2, r + 7, 4.8, -0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#757e8c';
      ctx.fillRect(6, -2, 3.4, 9.5);
      ctx.strokeRect(6, -2, 3.4, 9.5);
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
