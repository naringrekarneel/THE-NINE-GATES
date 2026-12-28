export type TrainerAction =
  | 'IDLE'
  | 'WALK'
  | 'JUMP'
  | 'HIGH_SWING'
  | 'LOW_SWEEP'
  | 'THRUST'
  | 'DEFLECT'
  | 'BACKSTEP'
  | 'STAGGER';

export type TrainerPhase = 'NEUTRAL' | 'TELEGRAPH' | 'ACTIVE' | 'RECOVERY' | 'GUARD' | 'IFRAME';

interface Vec2 {
  x: number;
  y: number;
}

export interface TrainerPose {
  hip: Vec2;
  shoulder: Vec2;
  headAngle: number;
  backElbow: Vec2;
  backHand: Vec2;
  frontElbow: Vec2;
  frontHand: Vec2;
  staffAngle: number; // radians, 0 = horizontal right, -PI/2 = vertical up
  staffShift: number; // slide grip along staff (-1..+1)
  frontKnee: Vec2;
  frontFoot: Vec2;
  backKnee: Vec2;
  backFoot: Vec2;
  scaleY: number;
  squashX: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lv = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
});

export function lerpTrainerPose(a: TrainerPose, b: TrainerPose, t: number): TrainerPose {
  const e = Math.max(0, Math.min(1, t));
  return {
    hip: lv(a.hip, b.hip, e),
    shoulder: lv(a.shoulder, b.shoulder, e),
    headAngle: lerp(a.headAngle, b.headAngle, e),
    backElbow: lv(a.backElbow, b.backElbow, e),
    backHand: lv(a.backHand, b.backHand, e),
    frontElbow: lv(a.frontElbow, b.frontElbow, e),
    frontHand: lv(a.frontHand, b.frontHand, e),
    staffAngle: lerp(a.staffAngle, b.staffAngle, e),
    staffShift: lerp(a.staffShift, b.staffShift, e),
    frontKnee: lv(a.frontKnee, b.frontKnee, e),
    frontFoot: lv(a.frontFoot, b.frontFoot, e),
    backKnee: lv(a.backKnee, b.backKnee, e),
    backFoot: lv(a.backFoot, b.backFoot, e),
    scaleY: lerp(a.scaleY, b.scaleY, e),
    squashX: lerp(a.squashX, b.squashX, e),
  };
}

export const TRAINER_POSES = {
  idle: {
    hip: { x: 0, y: -64 },
    shoulder: { x: 2, y: -124 },
    headAngle: 0.02,
    backElbow: { x: -20, y: -96 },
    backHand: { x: -16, y: -74 },
    frontElbow: { x: 22, y: -94 },
    frontHand: { x: 34, y: -80 },
    staffAngle: 1.24,
    staffShift: -0.1,
    frontKnee: { x: 18, y: -32 },
    frontFoot: { x: 20, y: 0 },
    backKnee: { x: -16, y: -32 },
    backFoot: { x: -24, y: 0 },
    scaleY: 1,
    squashX: 1,
  } as TrainerPose,

  // 1. High Staff Swing (telegraph high -> snapping downward cleave)
  highWind: {
    hip: { x: -8, y: -62 },
    shoulder: { x: -12, y: -124 },
    headAngle: -0.06,
    backElbow: { x: -32, y: -138 },
    backHand: { x: -24, y: -162 },
    frontElbow: { x: 18, y: -136 },
    frontHand: { x: 8, y: -158 },
    staffAngle: -2.05,
    staffShift: -0.45,
    frontKnee: { x: 18, y: -32 },
    frontFoot: { x: 26, y: 0 },
    backKnee: { x: -24, y: -30 },
    backFoot: { x: -34, y: 0 },
    scaleY: 1.04,
    squashX: 0.96,
  } as TrainerPose,

  highActive: {
    hip: { x: 12, y: -56 },
    shoulder: { x: 30, y: -108 },
    headAngle: 0.18,
    backElbow: { x: 28, y: -88 },
    backHand: { x: 38, y: -72 },
    frontElbow: { x: 46, y: -82 },
    frontHand: { x: 64, y: -66 },
    staffAngle: 0.56,
    staffShift: 0.35,
    frontKnee: { x: 32, y: -28 },
    frontFoot: { x: 46, y: 0 },
    backKnee: { x: -24, y: -26 },
    backFoot: { x: -42, y: 0 },
    scaleY: 0.92,
    squashX: 1.09,
  } as TrainerPose,

  // 2. Low Shin Sweep (iconic crouch sweeping ankles!)
  lowWind: {
    hip: { x: -4, y: -42 },
    shoulder: { x: 6, y: -90 },
    headAngle: 0.16,
    backElbow: { x: -24, y: -68 },
    backHand: { x: -42, y: -48 },
    frontElbow: { x: 14, y: -64 },
    frontHand: { x: -12, y: -42 },
    staffAngle: 2.86,
    staffShift: -0.35,
    frontKnee: { x: 28, y: -22 },
    frontFoot: { x: 36, y: 0 },
    backKnee: { x: -22, y: -18 },
    backFoot: { x: -40, y: 0 },
    scaleY: 0.88,
    squashX: 1.09,
  } as TrainerPose,

  lowActive: {
    hip: { x: 10, y: -38 },
    shoulder: { x: 28, y: -82 },
    headAngle: 0.2,
    backElbow: { x: 22, y: -56 },
    backHand: { x: 36, y: -32 },
    frontElbow: { x: 44, y: -52 },
    frontHand: { x: 66, y: -26 },
    staffAngle: 0.08,
    staffShift: 0.42,
    frontKnee: { x: 34, y: -18 },
    frontFoot: { x: 48, y: 0 },
    backKnee: { x: -26, y: -16 },
    backFoot: { x: -48, y: 0 },
    scaleY: 0.84,
    squashX: 1.12,
  } as TrainerPose,

  // 3. Forward Staff Thrust (sharp piercing jab)
  thrustWind: {
    hip: { x: -12, y: -58 },
    shoulder: { x: -16, y: -116 },
    headAngle: 0.02,
    backElbow: { x: -36, y: -96 },
    backHand: { x: -46, y: -86 },
    frontElbow: { x: 6, y: -96 },
    frontHand: { x: -4, y: -86 },
    staffAngle: 0.0,
    staffShift: -0.45,
    frontKnee: { x: 14, y: -30 },
    frontFoot: { x: 22, y: 0 },
    backKnee: { x: -28, y: -28 },
    backFoot: { x: -42, y: 0 },
    scaleY: 0.96,
    squashX: 1.04,
  } as TrainerPose,

  thrustActive: {
    hip: { x: 16, y: -56 },
    shoulder: { x: 38, y: -110 },
    headAngle: 0.14,
    backElbow: { x: 28, y: -92 },
    backHand: { x: 46, y: -88 },
    frontElbow: { x: 60, y: -94 },
    frontHand: { x: 82, y: -88 },
    staffAngle: 0.0,
    staffShift: 0.52,
    frontKnee: { x: 36, y: -28 },
    frontFoot: { x: 52, y: 0 },
    backKnee: { x: -20, y: -26 },
    backFoot: { x: -44, y: 0 },
    scaleY: 0.95,
    squashX: 1.1,
  } as TrainerPose,

  // 4. Guard Deflect (calm diagonal staff parry)
  deflect: {
    hip: { x: -4, y: -60 },
    shoulder: { x: 8, y: -118 },
    headAngle: -0.02,
    backElbow: { x: 14, y: -102 },
    backHand: { x: 28, y: -124 },
    frontElbow: { x: 28, y: -90 },
    frontHand: { x: 42, y: -66 },
    staffAngle: -1.16,
    staffShift: 0.0,
    frontKnee: { x: 24, y: -30 },
    frontFoot: { x: 30, y: 0 },
    backKnee: { x: -20, y: -30 },
    backFoot: { x: -32, y: 0 },
    scaleY: 0.98,
    squashX: 1.02,
  } as TrainerPose,

  // 5. Calm Veteran Backstep
  backstep: {
    hip: { x: -10, y: -68 },
    shoulder: { x: -18, y: -126 },
    headAngle: -0.1,
    backElbow: { x: -26, y: -102 },
    backHand: { x: -30, y: -82 },
    frontElbow: { x: 16, y: -98 },
    frontHand: { x: 28, y: -86 },
    staffAngle: 1.0,
    staffShift: 0,
    frontKnee: { x: 20, y: -42 },
    frontFoot: { x: 14, y: -14 },
    backKnee: { x: -22, y: -38 },
    backFoot: { x: -34, y: -12 },
    scaleY: 1.04,
    squashX: 0.96,
  } as TrainerPose,

  // 6. Stagger recoil
  stagger: {
    hip: { x: -12, y: -58 },
    shoulder: { x: -26, y: -114 },
    headAngle: -0.22,
    backElbow: { x: -38, y: -88 },
    backHand: { x: -48, y: -66 },
    frontElbow: { x: 8, y: -86 },
    frontHand: { x: 16, y: -68 },
    staffAngle: 1.72,
    staffShift: -0.2,
    frontKnee: { x: 10, y: -29 },
    frontFoot: { x: 14, y: 0 },
    backKnee: { x: -26, y: -28 },
    backFoot: { x: -38, y: 0 },
    scaleY: 0.94,
    squashX: 1.05,
  } as TrainerPose,
};

export function sampleTrainerWalk(time: number): TrainerPose {
  const s = Math.sin(time * 9.5);
  const c = Math.cos(time * 9.5);
  const bob = Math.abs(s) * -4.5;
  return {
    hip: { x: 2, y: -62 + bob },
    shoulder: { x: 10, y: -122 + bob },
    headAngle: 0.05,
    backElbow: { x: -14 - s * 8, y: -96 + bob },
    backHand: { x: -14 - s * 10, y: -76 + bob },
    frontElbow: { x: 24 + s * 8, y: -96 + bob },
    frontHand: { x: 34 + s * 10, y: -82 + bob },
    staffAngle: 1.18 + s * 0.08,
    staffShift: -0.05,
    frontKnee: { x: 6 + s * 18, y: -32 + Math.min(0, c * 6) },
    frontFoot: { x: s * 28, y: Math.min(0, c * 10) },
    backKnee: { x: 6 - s * 18, y: -32 + Math.min(0, -c * 6) },
    backFoot: { x: -s * 28, y: Math.min(0, -c * 10) },
    scaleY: 1,
    squashX: 1,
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
  ctx.strokeStyle = '#0c0e14';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();

  if (wrapColor) {
    // Cream forearm cloth wraps matching trainer.png!
    ctx.strokeStyle = wrapColor;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(lerp(b.x, c.x, 0.42), lerp(b.y, c.y, 0.42));
    ctx.lineTo(lerp(b.x, c.x, 0.88), lerp(b.y, c.y, 0.88));
    ctx.stroke();
  }

  ctx.fillStyle = '#0c0e14';
  ctx.beginPath();
  ctx.arc(c.x, c.y, width * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStaff(
  ctx: CanvasRenderingContext2D,
  hand: Vec2,
  angle: number,
  shift: number,
  telegraph?: '' | 'HIGH' | 'LOW' | 'THRUST',
  guarding?: boolean
): void {
  ctx.save();
  ctx.translate(hand.x, hand.y);
  ctx.rotate(angle);
  const offset = shift * 52;

  if (guarding) {
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 18;
  } else if (telegraph) {
    ctx.shadowColor = telegraph === 'LOW' ? '#ff7b39' : '#f5d076';
    ctx.shadowBlur = 22;
  }

  // Long worn wooden training staff
  ctx.fillStyle = '#7a5634';
  ctx.strokeStyle = '#20150d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-84 + offset, -5.5, 194, 11, 4);
  ctx.fill();
  ctx.stroke();

  // Wood grain highlight
  ctx.strokeStyle = 'rgba(235, 198, 148, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-76 + offset, -2);
  ctx.lineTo(100 + offset, -2);
  ctx.stroke();

  // Cream cloth grip wrap
  ctx.fillStyle = '#d3c2a3';
  ctx.fillRect(-16 + offset, -6.5, 32, 13);
  ctx.strokeRect(-16 + offset, -6.5, 32, 13);

  // Iron-reinforced striking tip glow during telegraph
  ctx.fillStyle = telegraph ? (telegraph === 'LOW' ? '#ff8a4c' : '#ffe082') : '#5d6572';
  ctx.fillRect(96 + offset, -6.5, 14, 13);
  ctx.strokeRect(96 + offset, -6.5, 14, 13);

  ctx.restore();
}

export function getTrainerStaffSegment(
  x: number,
  y: number,
  facing: 1 | -1,
  pose: TrainerPose
): { baseX: number; baseY: number; tipX: number; tipY: number } {
  const offset = pose.staffShift * 52;
  const cos = Math.cos(pose.staffAngle);
  const sin = Math.sin(pose.staffAngle);
  // Matches drawStaff() shaft geometry: hand-local x from (0 + offset) to (110 + offset)
  const localBaseX = (pose.frontHand.x + cos * Math.max(-10, offset - 12)) * pose.squashX;
  const localBaseY = (pose.frontHand.y + sin * Math.max(-10, offset - 12)) * pose.scaleY;
  const localTipX = (pose.frontHand.x + cos * (108 + offset)) * pose.squashX;
  const localTipY = (pose.frontHand.y + sin * (108 + offset)) * pose.scaleY;
  return {
    baseX: x + facing * localBaseX,
    baseY: y + localBaseY,
    tipX: x + facing * localTipX,
    tipY: y + localTipY,
  };
}

export interface RenderTrainerOptions {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: TrainerPose;
  headImg: HTMLImageElement | null;
  time: number;
  alpha?: number;
  telegraph?: '' | 'HIGH' | 'LOW' | 'THRUST';
  guarding?: boolean;
  iframe?: boolean;
}

export function renderTrainerRig(opts: RenderTrainerOptions): void {
  const {
    ctx,
    x,
    y,
    facing,
    pose,
    headImg,
    time,
    alpha = 1,
    telegraph = '',
    guarding = false,
    iframe = false,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(facing * pose.squashX, pose.scaleY);

  if (iframe) {
    ctx.shadowColor = '#7ea2cf';
    ctx.shadowBlur = 16;
  }

  // Flowing slate-indigo cloak/shawl tail behind back
  const sway = Math.sin(time * 3.8) * 10;
  ctx.fillStyle = '#1f2937';
  ctx.strokeStyle = '#0e131a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(pose.shoulder.x - 10, pose.shoulder.y - 2);
  ctx.quadraticCurveTo(
    pose.shoulder.x - 36 - sway * 0.4,
    pose.hip.y - 20,
    pose.hip.x - 42 - sway,
    pose.hip.y + 18
  );
  ctx.lineTo(pose.hip.x - 10, pose.hip.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back leg
  drawLimb(ctx, pose.hip, pose.backKnee, pose.backFoot, 8);
  // Back arm with cream cloth forearm wrap
  drawLimb(ctx, pose.shoulder, pose.backElbow, pose.backHand, 7.2, '#cfc0a5');

  // Deep slate-indigo layered mentor tunic
  ctx.fillStyle = '#2b394a';
  ctx.strokeStyle = '#0f141c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(pose.shoulder.x - 18, pose.shoulder.y - 2);
  ctx.lineTo(pose.shoulder.x + 18, pose.shoulder.y - 2);
  ctx.lineTo(pose.hip.x + 26, pose.hip.y + 30);
  ctx.lineTo(pose.hip.x + 4, pose.hip.y + 22);
  ctx.lineTo(pose.hip.x - 24, pose.hip.y + 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle gold trim along tunic border
  ctx.strokeStyle = 'rgba(218, 178, 112, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pose.shoulder.x - 12, pose.shoulder.y + 2);
  ctx.lineTo(pose.hip.x + 18, pose.hip.y + 26);
  ctx.stroke();

  // Patterned sash + twin tucked belt daggers
  ctx.fillStyle = '#6c5a44';
  ctx.strokeStyle = '#181410';
  ctx.lineWidth = 2;
  ctx.fillRect(pose.hip.x - 18, pose.hip.y - 6, 36, 11);
  ctx.strokeRect(pose.hip.x - 18, pose.hip.y - 6, 36, 11);

  // Twin dagger hilts
  ctx.fillStyle = '#8b95a5';
  ctx.fillRect(pose.hip.x - 6, pose.hip.y - 16, 4, 12);
  ctx.fillRect(pose.hip.x + 4, pose.hip.y - 15, 4, 11);

  // Rolled scroll tucked at waist
  ctx.fillStyle = '#d2bd96';
  ctx.beginPath();
  ctx.roundRect(pose.hip.x - 28, pose.hip.y - 2, 20, 8, 3);
  ctx.fill();
  ctx.stroke();

  // Front leg
  drawLimb(ctx, pose.hip, pose.frontKnee, pose.frontFoot, 8);

  // Long wooden training staff held across body
  drawStaff(ctx, pose.frontHand, pose.staffAngle, pose.staffShift, telegraph, guarding);

  // Front shoulder cowl drape
  ctx.fillStyle = '#24303e';
  ctx.strokeStyle = '#0f141c';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(pose.shoulder.x - 22, pose.shoulder.y - 4);
  ctx.quadraticCurveTo(pose.shoulder.x, pose.shoulder.y + 28, pose.shoulder.x + 22, pose.shoulder.y - 2);
  ctx.lineTo(pose.shoulder.x + 18, pose.shoulder.y - 12);
  ctx.lineTo(pose.shoulder.x - 18, pose.shoulder.y - 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Articulated neck + exact illustrated masked Trainer head cutout!
  ctx.save();
  ctx.translate(pose.shoulder.x + 1, pose.shoulder.y - 10);
  ctx.rotate(pose.headAngle);
  if (headImg && headImg.complete && headImg.naturalWidth > 0) {
    const th = 72;
    const tw = (headImg.naturalWidth / headImg.naturalHeight) * th;
    // Flip horizontally so the calm eye & scar face forward (+X)!
    ctx.scale(-1, 1);
    ctx.drawImage(headImg, -tw * 0.52, -th * 0.88, tw, th);
  }
  ctx.restore();

  // Front arm with cream cloth forearm wrap gripping the staff
  drawLimb(ctx, pose.shoulder, pose.frontElbow, pose.frontHand, 7.2, '#cfc0a5');

  // Subtle amber deflect glint when guarding
  if (guarding) {
    ctx.save();
    ctx.strokeStyle = '#f5d076';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(pose.frontHand.x + 8, pose.frontHand.y - 16, 40, -1.0, 0.9);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}
