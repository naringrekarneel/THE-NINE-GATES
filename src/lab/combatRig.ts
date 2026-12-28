export type WarriorMode = 'mortal' | 'awakened';

export type ActionState =
  | 'IDLE'
  | 'RUN'
  | 'JUMP'
  | 'ATTACK_1'
  | 'ATTACK_2'
  | 'ATTACK_3'
  | 'BLOCK'
  | 'PARRY'
  | 'DODGE'
  | 'HURT';

export type FramePhase = 'NEUTRAL' | 'WINDUP' | 'ACTIVE' | 'RECOVERY' | 'GUARD' | 'IFRAME';

export interface Vec2 {
  x: number;
  y: number;
}

/** Local joint coordinates relative to feet-center origin (0, 0), facing right (+X). */
export interface RigPose {
  hip: Vec2;
  shoulder: Vec2;
  headAngle: number;
  swordElbow: Vec2;
  swordHand: Vec2;
  swordAngle: number; // radians, 0 = pointing right, -PI/2 = up, PI/2 = down
  shieldElbow: Vec2;
  shieldHand: Vec2;
  shieldRaise: number; // 0 = relaxed side, 1 = raised full guard
  frontKnee: Vec2;
  frontFoot: Vec2;
  backKnee: Vec2;
  backFoot: Vec2;
  bodyRoll: number; // radians for dodge roll spin
  scaleY: number;
  squashX: number;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec(a: Vec2, b: Vec2, t: number): Vec2 {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function lerpPose(a: RigPose, b: RigPose, t: number): RigPose {
  const e = Math.max(0, Math.min(1, t));
  return {
    hip: lerpVec(a.hip, b.hip, e),
    shoulder: lerpVec(a.shoulder, b.shoulder, e),
    headAngle: lerp(a.headAngle, b.headAngle, e),
    swordElbow: lerpVec(a.swordElbow, b.swordElbow, e),
    swordHand: lerpVec(a.swordHand, b.swordHand, e),
    swordAngle: lerp(a.swordAngle, b.swordAngle, e),
    shieldElbow: lerpVec(a.shieldElbow, b.shieldElbow, e),
    shieldHand: lerpVec(a.shieldHand, b.shieldHand, e),
    shieldRaise: lerp(a.shieldRaise, b.shieldRaise, e),
    frontKnee: lerpVec(a.frontKnee, b.frontKnee, e),
    frontFoot: lerpVec(a.frontFoot, b.frontFoot, e),
    backKnee: lerpVec(a.backKnee, b.backKnee, e),
    backFoot: lerpVec(a.backFoot, b.backFoot, e),
    bodyRoll: lerp(a.bodyRoll, b.bodyRoll, e),
    scaleY: lerp(a.scaleY, b.scaleY, e),
    squashX: lerp(a.squashX, b.squashX, e),
  };
}

export const POSES = {
  idle: {
    hip: { x: 0, y: -56 },
    shoulder: { x: 4, y: -112 },
    headAngle: 0.04,
    swordElbow: { x: -16, y: -86 },
    swordHand: { x: -10, y: -62 },
    swordAngle: 0.72,
    shieldElbow: { x: 22, y: -86 },
    shieldHand: { x: 26, y: -68 },
    shieldRaise: 0.25,
    frontKnee: { x: 18, y: -28 },
    frontFoot: { x: 20, y: 0 },
    backKnee: { x: -16, y: -28 },
    backFoot: { x: -24, y: 0 },
    bodyRoll: 0,
    scaleY: 1,
    squashX: 1,
  } as RigPose,

  // Attack 1: Horizontal Forehand Slash
  atk1Wind: {
    hip: { x: -6, y: -54 },
    shoulder: { x: -10, y: -108 },
    headAngle: -0.06,
    swordElbow: { x: -34, y: -100 },
    swordHand: { x: -50, y: -114 },
    swordAngle: -2.45,
    shieldElbow: { x: 18, y: -84 },
    shieldHand: { x: 12, y: -64 },
    shieldRaise: 0.35,
    frontKnee: { x: 20, y: -27 },
    frontFoot: { x: 26, y: 0 },
    backKnee: { x: -22, y: -26 },
    backFoot: { x: -34, y: 0 },
    bodyRoll: 0,
    scaleY: 0.96,
    squashX: 1.04,
  } as RigPose,

  atk1Active: {
    hip: { x: 10, y: -53 },
    shoulder: { x: 28, y: -104 },
    headAngle: 0.14,
    swordElbow: { x: 46, y: -92 },
    swordHand: { x: 64, y: -84 },
    swordAngle: 0.08,
    shieldElbow: { x: -2, y: -84 },
    shieldHand: { x: -16, y: -72 },
    shieldRaise: 0.15,
    frontKnee: { x: 30, y: -28 },
    frontFoot: { x: 40, y: 0 },
    backKnee: { x: -22, y: -25 },
    backFoot: { x: -40, y: 0 },
    bodyRoll: 0,
    scaleY: 0.95,
    squashX: 1.08,
  } as RigPose,

  // Attack 2: Rising Upward Cut
  atk2Wind: {
    hip: { x: 2, y: -48 },
    shoulder: { x: 10, y: -96 },
    headAngle: 0.12,
    swordElbow: { x: -16, y: -66 },
    swordHand: { x: -12, y: -38 },
    swordAngle: 1.95,
    shieldElbow: { x: 22, y: -78 },
    shieldHand: { x: 18, y: -56 },
    shieldRaise: 0.2,
    frontKnee: { x: 24, y: -24 },
    frontFoot: { x: 32, y: 0 },
    backKnee: { x: -18, y: -24 },
    backFoot: { x: -30, y: 0 },
    bodyRoll: 0,
    scaleY: 0.92,
    squashX: 1.06,
  } as RigPose,

  atk2Active: {
    hip: { x: 8, y: -58 },
    shoulder: { x: 22, y: -116 },
    headAngle: -0.04,
    swordElbow: { x: 40, y: -130 },
    swordHand: { x: 54, y: -148 },
    swordAngle: -1.18,
    shieldElbow: { x: -4, y: -90 },
    shieldHand: { x: -18, y: -76 },
    shieldRaise: 0.15,
    frontKnee: { x: 26, y: -29 },
    frontFoot: { x: 34, y: 0 },
    backKnee: { x: -16, y: -26 },
    backFoot: { x: -34, y: 0 },
    bodyRoll: 0,
    scaleY: 1.04,
    squashX: 0.97,
  } as RigPose,

  // Attack 3: Heavy Overhead Cleave
  atk3Wind: {
    hip: { x: -4, y: -62 },
    shoulder: { x: -8, y: -122 },
    headAngle: -0.14,
    swordElbow: { x: -18, y: -148 },
    swordHand: { x: -24, y: -168 },
    swordAngle: -2.05,
    shieldElbow: { x: 20, y: -102 },
    shieldHand: { x: 26, y: -88 },
    shieldRaise: 0.3,
    frontKnee: { x: 16, y: -32 },
    frontFoot: { x: 24, y: 0 },
    backKnee: { x: -18, y: -32 },
    backFoot: { x: -28, y: 0 },
    bodyRoll: 0,
    scaleY: 1.06,
    squashX: 0.95,
  } as RigPose,

  atk3Active: {
    hip: { x: 12, y: -44 },
    shoulder: { x: 32, y: -88 },
    headAngle: 0.24,
    swordElbow: { x: 54, y: -66 },
    swordHand: { x: 68, y: -42 },
    swordAngle: 0.78,
    shieldElbow: { x: -8, y: -78 },
    shieldHand: { x: -24, y: -68 },
    shieldRaise: 0.1,
    frontKnee: { x: 34, y: -22 },
    frontFoot: { x: 48, y: 0 },
    backKnee: { x: -22, y: -22 },
    backFoot: { x: -46, y: 0 },
    bodyRoll: 0,
    scaleY: 0.88,
    squashX: 1.12,
  } as RigPose,

  // Block: Low braced shield stance
  block: {
    hip: { x: -6, y: -48 },
    shoulder: { x: 2, y: -100 },
    headAngle: 0.1,
    swordElbow: { x: -22, y: -80 },
    swordHand: { x: -26, y: -60 },
    swordAngle: 1.05,
    shieldElbow: { x: 22, y: -88 },
    shieldHand: { x: 38, y: -84 },
    shieldRaise: 1,
    frontKnee: { x: 24, y: -24 },
    frontFoot: { x: 30, y: 0 },
    backKnee: { x: -22, y: -24 },
    backFoot: { x: -34, y: 0 },
    bodyRoll: 0,
    scaleY: 0.93,
    squashX: 1.05,
  } as RigPose,

  // Perfect Parry deflection pose
  parry: {
    hip: { x: 4, y: -52 },
    shoulder: { x: 18, y: -108 },
    headAngle: -0.05,
    swordElbow: { x: 26, y: -118 },
    swordHand: { x: 42, y: -124 },
    swordAngle: -0.7,
    shieldElbow: { x: 34, y: -96 },
    shieldHand: { x: 52, y: -98 },
    shieldRaise: 1,
    frontKnee: { x: 26, y: -26 },
    frontFoot: { x: 34, y: 0 },
    backKnee: { x: -20, y: -24 },
    backFoot: { x: -36, y: 0 },
    bodyRoll: 0,
    scaleY: 1.02,
    squashX: 1.02,
  } as RigPose,

  // Hurt recoil
  hurt: {
    hip: { x: -12, y: -52 },
    shoulder: { x: -28, y: -102 },
    headAngle: -0.26,
    swordElbow: { x: -38, y: -74 },
    swordHand: { x: -46, y: -52 },
    swordAngle: 1.65,
    shieldElbow: { x: 10, y: -76 },
    shieldHand: { x: 8, y: -56 },
    shieldRaise: 0.1,
    frontKnee: { x: 8, y: -26 },
    frontFoot: { x: 14, y: 0 },
    backKnee: { x: -24, y: -26 },
    backFoot: { x: -36, y: 0 },
    bodyRoll: 0,
    scaleY: 0.94,
    squashX: 1.05,
  } as RigPose,
};

export function sampleRunPose(cycleTime: number): RigPose {
  const s = Math.sin(cycleTime * 15);
  const c = Math.cos(cycleTime * 15);
  const bob = Math.abs(s) * -7;
  return {
    hip: { x: 4, y: -54 + bob },
    shoulder: { x: 22, y: -106 + bob },
    headAngle: 0.14,
    swordElbow: { x: -6 - s * 14, y: -82 + bob },
    swordHand: { x: -24 - s * 18, y: -62 + bob },
    swordAngle: 2.35 + s * 0.15,
    shieldElbow: { x: 26 + s * 14, y: -84 + bob },
    shieldHand: { x: 34 + s * 18, y: -68 + bob },
    shieldRaise: 0.35,
    frontKnee: { x: 6 + s * 22, y: -28 + Math.min(0, c * 8) },
    frontFoot: { x: s * 34, y: Math.min(0, c * 14) },
    backKnee: { x: 6 - s * 22, y: -28 + Math.min(0, -c * 8) },
    backFoot: { x: -s * 34, y: Math.min(0, -c * 14) },
    bodyRoll: 0,
    scaleY: 1,
    squashX: 1,
  };
}

export function sampleJumpPose(vy: number): RigPose {
  const rising = vy < 0;
  return {
    hip: { x: 0, y: -56 },
    shoulder: { x: rising ? 10 : 6, y: -110 },
    headAngle: rising ? -0.06 : 0.1,
    swordElbow: { x: -22, y: rising ? -114 : -92 },
    swordHand: { x: -34, y: rising ? -128 : -76 },
    swordAngle: rising ? -2.2 : 1.15,
    shieldElbow: { x: 22, y: -90 },
    shieldHand: { x: 30, y: -76 },
    shieldRaise: 0.3,
    frontKnee: { x: 22, y: -32 },
    frontFoot: { x: rising ? 6 : 16, y: rising ? -10 : -4 },
    backKnee: { x: -16, y: -28 },
    backFoot: { x: -26, y: rising ? -8 : -2 },
    bodyRoll: 0,
    scaleY: rising ? 1.06 : 0.98,
    squashX: rising ? 0.95 : 1.02,
  };
}

export function sampleDodgePose(progress: number): RigPose {
  // Low sleek evasive spin-dash roll!
  return {
    hip: { x: 0, y: -38 },
    shoulder: { x: 18, y: -64 },
    headAngle: 0.45,
    swordElbow: { x: -14, y: -54 },
    swordHand: { x: -28, y: -40 },
    swordAngle: 2.55,
    shieldElbow: { x: 20, y: -52 },
    shieldHand: { x: 28, y: -44 },
    shieldRaise: 0.5,
    frontKnee: { x: 20, y: -24 },
    frontFoot: { x: 4, y: -6 },
    backKnee: { x: -16, y: -22 },
    backFoot: { x: -28, y: -4 },
    bodyRoll: progress * Math.PI * 2,
    scaleY: 0.88,
    squashX: 1.1,
  };
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  c: Vec2,
  width: number,
  wrapColor?: string
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0c0c10';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();

  // Subtle rim highlight matching hand-inked stickman style
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(a.x - 1, a.y - 1);
  ctx.lineTo(b.x - 1, b.y - 1);
  ctx.stroke();

  if (wrapColor) {
    // Ankle / wrist wraps near joint end
    const wx = lerp(b.x, c.x, 0.58);
    const wy = lerp(b.y, c.y, 0.58);
    ctx.strokeStyle = wrapColor;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(lerp(b.x, c.x, 0.9), lerp(b.y, c.y, 0.9));
    ctx.stroke();
  }

  // Hand/foot bulb
  ctx.fillStyle = '#0c0c10';
  ctx.beginPath();
  ctx.arc(c.x, c.y, width * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSword(
  ctx: CanvasRenderingContext2D,
  hand: Vec2,
  angle: number,
  mode: WarriorMode,
  time: number
): void {
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(angle);

  if (mode === 'mortal') {
    // Chipped mortal curved talwar blade
    ctx.fillStyle = '#5c4028';
    ctx.strokeStyle = '#181310';
    ctx.lineWidth = 2;
    ctx.fillRect(-20, -4, 18, 8);
    ctx.strokeRect(-20, -4, 18, 8);

    // Crossguard
    ctx.fillStyle = '#7c7872';
    ctx.fillRect(-3, -13, 6, 26);
    ctx.strokeRect(-3, -13, 6, 26);

    // Chipped curved steel blade
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(3, -5.5);
    ctx.lineTo(52, -7.5);
    ctx.lineTo(56, -3); // notch chip
    ctx.lineTo(62, -6.5);
    ctx.lineTo(86, 1);
    ctx.lineTo(68, 7.5);
    ctx.lineTo(3, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Specular edge
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6, -3.5);
    ctx.lineTo(80, 0.5);
    ctx.stroke();
  } else {
    // Awakened Warrior: dark ornate crossguard blade with glowing gem & spiraling golden flames!
    ctx.save();
    ctx.shadowColor = '#ff8a34';
    ctx.shadowBlur = 18;

    // Hilt & pommel
    ctx.fillStyle = '#3b2416';
    ctx.strokeStyle = '#110d0b';
    ctx.lineWidth = 2;
    ctx.fillRect(-22, -4, 19, 8);
    ctx.strokeRect(-22, -4, 19, 8);

    // Ornate hooked crossguard with golden gem
    ctx.fillStyle = '#2d2926';
    ctx.beginPath();
    ctx.moveTo(-4, -18);
    ctx.quadraticCurveTo(8, -12, 6, 0);
    ctx.quadraticCurveTo(8, 12, -4, 18);
    ctx.lineTo(-1, 6);
    ctx.lineTo(-1, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffd45e';
    ctx.beginPath();
    ctx.arc(1, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Dark ember-etched blade
    ctx.fillStyle = '#3d342e';
    ctx.beginPath();
    ctx.moveTo(5, -6);
    ctx.lineTo(74, -5);
    ctx.lineTo(96, 0);
    ctx.lineTo(74, 6);
    ctx.lineTo(5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing rune edge down the spine
    ctx.strokeStyle = '#f5d076';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(90, 0);
    ctx.stroke();

    // Animated spiraling golden flames wrapping around blade
    ctx.strokeStyle = '#ff9a3c';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = 10; x <= 92; x += 4) {
      const y = Math.sin(x * 0.14 - time * 14) * (9 - (x / 100) * 3.5);
      if (x === 10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#fff1b8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let x = 12; x <= 92; x += 4) {
      const y = Math.sin(x * 0.14 - time * 14 + Math.PI) * (7 - (x / 100) * 3);
      if (x === 12) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawShield(
  ctx: CanvasRenderingContext2D,
  hand: Vec2,
  raise: number,
  isBlocking: boolean,
  isParry: boolean
): void {
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(lerp(-0.28, 0.04, raise));

  const w = lerp(16, 22, raise);
  const h = lerp(38, 48, raise);

  if (isBlocking || isParry) {
    ctx.shadowColor = isParry ? '#fff0a8' : '#f5d076';
    ctx.shadowBlur = isParry ? 26 : 14;
  }

  // Round battered wooden shield seen at fighting angle
  ctx.fillStyle = '#7e4f32';
  ctx.strokeStyle = isParry ? '#fff2cc' : isBlocking ? '#f5d076' : '#261a14';
  ctx.lineWidth = isParry ? 3.5 : 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, w, h * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iron rim & rivets
  ctx.strokeStyle = '#6c737d';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, w - 2.5, h * 0.56 - 2.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Central iron boss
  ctx.fillStyle = '#9aa3af';
  ctx.beginPath();
  ctx.ellipse(w * 0.12, 0, 6.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e1b18';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

export interface RenderRigOptions {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: RigPose;
  mode: WarriorMode;
  headImg: HTMLImageElement | null;
  time: number;
  alpha?: number;
  tintOverlay?: string;
  isBlocking?: boolean;
  isParry?: boolean;
  isIframe?: boolean;
  ghostMode?: boolean;
}

export function renderCombatRig(opts: RenderRigOptions): void {
  const {
    ctx,
    x,
    y,
    facing,
    pose,
    mode,
    headImg,
    time,
    alpha = 1,
    isBlocking = false,
    isParry = false,
    isIframe = false,
    ghostMode = false,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(facing * pose.squashX, pose.scaleY);

  if (pose.bodyRoll !== 0) {
    ctx.translate(0, -48);
    ctx.rotate(pose.bodyRoll);
    ctx.translate(0, 48);
  }

  // Subtle i-frame dodge shimmer
  if (isIframe && !ghostMode) {
    ctx.shadowColor = mode === 'awakened' ? '#ff9e42' : '#f5d076';
    ctx.shadowBlur = 18;
  }

  const wrapCol = mode === 'awakened' ? '#c2362a' : undefined;

  // Back leg
  drawLimb(ctx, pose.hip, pose.backKnee, pose.backFoot, 7.5, wrapCol);
  // Sword arm (behind torso during idle/windup)
  drawLimb(ctx, pose.shoulder, pose.swordElbow, pose.swordHand, 7, wrapCol);
  drawSword(ctx, pose.swordHand, pose.swordAngle, mode, time);

  // Back leg sash / tunic hem
  if (mode === 'mortal') {
    // Tattered rust-red & slate-blue tunic over stick torso
    ctx.fillStyle = '#a84f40';
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pose.shoulder.x - 16, pose.shoulder.y - 2);
    ctx.lineTo(pose.shoulder.x + 16, pose.shoulder.y - 2);
    ctx.lineTo(pose.hip.x + 22, pose.hip.y + 18);
    ctx.lineTo(pose.hip.x + 8, pose.hip.y + 12);
    ctx.lineTo(pose.hip.x - 2, pose.hip.y + 22);
    ctx.lineTo(pose.hip.x - 14, pose.hip.y + 13);
    ctx.lineTo(pose.hip.x - 24, pose.hip.y + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Slate-blue draped shoulder sash
    ctx.fillStyle = '#536278';
    ctx.beginPath();
    ctx.moveTo(pose.shoulder.x + 4, pose.shoulder.y - 2);
    ctx.lineTo(pose.shoulder.x + 16, pose.shoulder.y - 2);
    ctx.lineTo(pose.hip.x + 20, pose.hip.y + 14);
    ctx.lineTo(pose.hip.x - 12, pose.hip.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Awakened Warrior: white stick torso + crimson diagonal sash + dark dhoti-pants & demon mask on hip
    ctx.fillStyle = '#f4f1ea';
    ctx.strokeStyle = '#0e0c0c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pose.shoulder.x - 14, pose.shoulder.y);
    ctx.lineTo(pose.shoulder.x + 14, pose.shoulder.y);
    ctx.lineTo(pose.hip.x + 12, pose.hip.y);
    ctx.lineTo(pose.hip.x - 12, pose.hip.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson diagonal sash across chest
    ctx.fillStyle = '#c2362a';
    ctx.beginPath();
    ctx.moveTo(pose.shoulder.x - 14, pose.shoulder.y);
    ctx.lineTo(pose.shoulder.x - 2, pose.shoulder.y);
    ctx.lineTo(pose.hip.x + 14, pose.hip.y + 2);
    ctx.lineTo(pose.hip.x + 0, pose.hip.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Black/red waist dhoti skirt
    ctx.fillStyle = '#292425';
    ctx.beginPath();
    ctx.moveTo(pose.hip.x - 16, pose.hip.y - 2);
    ctx.lineTo(pose.hip.x + 16, pose.hip.y - 2);
    ctx.lineTo(pose.hip.x + 24, pose.hip.y + 24);
    ctx.lineTo(pose.hip.x + 10, pose.hip.y + 14);
    ctx.lineTo(pose.hip.x, pose.hip.y + 30);
    ctx.lineTo(pose.hip.x - 12, pose.hip.y + 14);
    ctx.lineTo(pose.hip.x - 24, pose.hip.y + 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson waist tie
    ctx.fillStyle = '#c2362a';
    ctx.fillRect(pose.hip.x - 16, pose.hip.y - 5, 32, 9);
    ctx.strokeRect(pose.hip.x - 16, pose.hip.y - 5, 32, 9);

    // Small horned demon mask hanging at hip
    ctx.save();
    ctx.translate(pose.hip.x - 18, pose.hip.y + 8);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#1b1718';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d9382b';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // Front leg
  drawLimb(ctx, pose.hip, pose.frontKnee, pose.frontFoot, 7.5, wrapCol);

  // Articulated neck + user's exact illustrated Stickman head cutout!
  ctx.strokeStyle = '#0c0c10';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(pose.shoulder.x, pose.shoulder.y);
  ctx.lineTo(pose.shoulder.x + 2, pose.shoulder.y - 16);
  ctx.stroke();

  ctx.save();
  ctx.translate(pose.shoulder.x + 2, pose.shoulder.y - 16);
  ctx.rotate(pose.headAngle);
  if (headImg && headImg.complete && headImg.naturalWidth > 0) {
    const targetH = mode === 'awakened' ? 66 : 74;
    const targetW = (headImg.naturalWidth / headImg.naturalHeight) * targetH;
    ctx.drawImage(headImg, -targetW * 0.52, -targetH * 0.86, targetW, targetH);
  } else {
    ctx.fillStyle = '#f8f5ef';
    ctx.strokeStyle = '#121010';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -24, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Front shield arm + shield (Mortal has battered round shield; Awakened braces bare fist/gauntlet)
  drawLimb(ctx, pose.shoulder, pose.shieldElbow, pose.shieldHand, 7, wrapCol);
  if (mode === 'mortal') {
    drawShield(ctx, pose.shieldHand, pose.shieldRaise, isBlocking, isParry);
  } else if (isBlocking || isParry) {
    // Awakened golden-ember barrier arc when blocking/parrying
    ctx.save();
    ctx.strokeStyle = isParry ? '#fff4c2' : '#f5d076';
    ctx.lineWidth = isParry ? 6 : 4;
    ctx.shadowColor = '#ff8a34';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(pose.shieldHand.x + 6, pose.shieldHand.y - 6, 34, -1.1, 1.0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
