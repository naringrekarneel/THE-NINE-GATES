/**
 * THE NINE GATES — Unified 2D Skeletal Animation, 2-Bone IK & Secondary Physics Engine
 *
 * Hierarchy:
 *   Root -> Hips -> Spine -> Chest -> Neck -> Head
 *   Chest -> L_Shoulder -> L_Elbow -> L_Wrist -> L_Hand (+ L_Socket)
 *   Chest -> R_Shoulder -> R_Elbow -> R_Wrist -> R_Hand (+ R_Socket)
 *   Hips -> L_Hip -> L_Knee -> L_Ankle -> L_Foot
 *   Hips -> R_Hip -> R_Knee -> R_Ankle -> R_Foot
 *   + Secondary Verlet chains for cloth strips, scarves, demon tails, lantern chains & accessories.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export type RigAction =
  | 'IDLE'
  | 'WALK'
  | 'RUN'
  | 'TURN'
  | 'JUMP'
  | 'ATTACK'
  | 'ATTACK_2'
  | 'ATTACK_3'
  | 'AIM'
  | 'SLAM'
  | 'BLOCK'
  | 'PARRY'
  | 'DODGE'
  | 'HURT'
  | 'STAGGER'
  | 'DEAD';

export interface SkeletonJoints {
  root: Vec2;
  hips: Vec2;
  spine: Vec2;
  chest: Vec2;
  neck: Vec2;
  head: Vec2;
  headAngle: number;
  chestAngle: number;
  hipsAngle: number;

  lShoulder: Vec2;
  lElbow: Vec2;
  lHand: Vec2;
  lHandAngle: number;

  rShoulder: Vec2;
  rElbow: Vec2;
  rHand: Vec2;
  rHandAngle: number;

  lHip: Vec2;
  lKnee: Vec2;
  lAnkle: Vec2;
  lFootAngle: number;

  rHip: Vec2;
  rKnee: Vec2;
  rAnkle: Vec2;
  rFootAngle: number;
}

export interface LocomotionProfile {
  strideLen: number;
  stepHeight: number;
  cycleRate: number;
  bobAmp: number;
  hipDrop: number;
  forwardLean: number;
  armSwing: number;
  hunch: number;
  baseStanceHalf: number;
  upperLegLen: number;
  lowerLegLen: number;
  upperArmLen: number;
  lowerArmLen: number;
  torsoLen: number;
  neckLen: number;
}

export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const lerpV = (a: Vec2, b: Vec2, t: number): Vec2 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
});
export const distV = (a: Vec2, b: Vec2): number => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * Analytical 2-Bone Inverse Kinematics solver.
 * Guarantees limbs stay physically connected without rubbery stretching or popping.
 * `bendDir`: +1 or -1 controls knee/elbow hinge orientation in local (+X = facing) space.
 */
export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDir: 1 | -1
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const maxReach = (len1 + len2) * 0.994;
  const minReach = Math.abs(len1 - len2) + 0.5;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const d = clamp(rawDist, minReach, maxReach);

  const dirX = dx / rawDist;
  const dirY = dy / rawDist;
  const clampedEnd: Vec2 =
    rawDist > maxReach || rawDist < minReach
      ? { x: root.x + dirX * d, y: root.y + dirY * d }
      : { x: target.x, y: target.y };

  const cosA = clamp((d * d + len1 * len1 - len2 * len2) / (2 * d * len1), -1, 1);
  const baseAng = Math.atan2(dirY, dirX);
  const ang1 = baseAng + bendDir * Math.acos(cosA);

  return {
    mid: {
      x: root.x + Math.cos(ang1) * len1,
      y: root.y + Math.sin(ang1) * len1,
    },
    end: clampedEnd,
  };
}

/**
 * Real Foot-Locking Locomotion Solver.
 * Maintains world-space stance phase so planted feet lock cleanly onto the floor
 * with zero sliding while the swing leg arches forward and plants with ankle articulation.
 */
export class FootLockSolver {
  phase = 0; // 0..1 continuous gait phase (0..0.5 L stance / R swing, 0.5..1.0 R stance / L swing)
  private blend = 0; // 0 = idle planted, 1 = full stride

  update(dt: number, vx: number, facing: 1 | -1, profile: LocomotionProfile, running = false): void {
    const absVx = Math.abs(vx);
    const speedNorm = clamp(absVx / 160, 0, 1.35);
    const moving = absVx > 8;
    const rate = profile.cycleRate * (running ? 1.28 : 1.0) * (0.45 + 0.65 * speedNorm);
    const moveDir = vx * facing >= 0 ? 1 : -1;

    if (moving) {
      this.blend = Math.min(1, this.blend + dt * 9);
      this.phase = (this.phase + moveDir * rate * dt + 10) % 1;
    } else {
      this.blend = Math.max(0, this.blend - dt * 10);
    }
  }

  sampleFeet(
    profile: LocomotionProfile,
    running = false
  ): {
    lFoot: Vec2;
    rFoot: Vec2;
    lPitch: number;
    rPitch: number;
    hipBob: number;
    hipShiftX: number;
    lean: number;
    armSwing: number;
  } {
    const stride = profile.strideLen * (running ? 1.32 : 1.0) * this.blend;
    const liftH = profile.stepHeight * (running ? 1.25 : 1.0) * this.blend;

    // Evaluate one foot given half-cycle offset (0 for Left, 0.5 for Right)
    const evalFoot = (p: number, idleX: number): { pos: Vec2; pitch: number; planted: boolean } => {
      const cyc = (p + 1) % 1;
      if (cyc < 0.5) {
        // STANCE PHASE: foot planted firmly on ground (y = 0), sweeping linearly from +stride -> -stride
        const u = cyc / 0.5;
        const x = lerp(idleX + stride, idleX - stride, u);
        // Subtle heel raise right before toe-off
        const liftOff = u > 0.78 ? ((u - 0.78) / 0.22) : 0;
        return {
          pos: { x, y: -liftOff * 4 * this.blend },
          pitch: liftOff * 0.38 * this.blend,
          planted: true,
        };
      } else {
        // SWING PHASE: foot lifts cleanly off ground, bends knee, swings forward to heel strike
        const u = (cyc - 0.5) / 0.5;
        const smoothU = u * u * (3 - 2 * u);
        const x = lerp(idleX - stride, idleX + stride, smoothU);
        const y = -Math.sin(u * Math.PI) * liftH;
        const pitch = lerp(0.38, -0.26, u) * this.blend;
        return { pos: { x, y }, pitch, planted: false };
      }
    };

    const left = evalFoot(this.phase, -profile.baseStanceHalf * 0.55);
    const right = evalFoot((this.phase + 0.5) % 1, profile.baseStanceHalf * 0.75);

    // Weight shifts lower at mid-stance (double support dip), rises slightly on passing leg
    const doubleSupportDip = Math.cos(this.phase * Math.PI * 4);
    const hipBob = (-profile.bobAmp * (0.5 - 0.5 * doubleSupportDip)) * this.blend;
    const armSwing = Math.sin(this.phase * Math.PI * 2) * profile.armSwing * this.blend;

    return {
      lFoot: left.pos,
      rFoot: right.pos,
      lPitch: left.pitch,
      rPitch: right.pitch,
      hipBob,
      hipShiftX: Math.sin(this.phase * Math.PI * 2) * 3.5 * this.blend,
      lean: profile.forwardLean * (running ? 1.35 : 0.85) * this.blend,
      armSwing,
    };
  }
}

/**
 * Multi-node Verlet Rope/Cloth/Chain Solver for belts, tails, scarves, cloaks & lantern chains.
 * Produces smooth physical momentum & lag without bouncy rubber jitter.
 */
export class VerletChain {
  nodes: Array<{ x: number; y: number; px: number; py: number }> = [];
  readonly linkLen: number;
  readonly gravity: number;
  readonly damping: number;

  constructor(count: number, linkLen: number, startX = 0, startY = 0, gravity = 920, damping = 0.92) {
    this.linkLen = linkLen;
    this.gravity = gravity;
    this.damping = damping;
    this.reset(count, startX, startY);
  }

  reset(count: number, startX: number, startY: number): void {
    this.nodes = [];
    for (let i = 0; i < count; i++) {
      this.nodes.push({
        x: startX,
        y: startY + i * this.linkLen,
        px: startX,
        py: startY + i * this.linkLen,
      });
    }
  }

  impulseTip(ix: number, iy: number): void {
    if (this.nodes.length < 2) return;
    const n = this.nodes[this.nodes.length - 1];
    n.px -= ix;
    n.py -= iy;
  }

  update(dt: number, anchorX: number, anchorY: number, windX = 0): void {
    const safeDt = Math.min(dt, 0.04);
    if (safeDt <= 0 || this.nodes.length === 0) return;

    // Teleport safety check so instant scene jumps never explode the chain
    const dxAnchor = Math.abs(anchorX - this.nodes[0].x);
    const dyAnchor = Math.abs(anchorY - this.nodes[0].y);
    if (dxAnchor > 180 || dyAnchor > 180) {
      this.reset(this.nodes.length, anchorX, anchorY);
      return;
    }

    this.nodes[0].x = anchorX;
    this.nodes[0].y = anchorY;
    this.nodes[0].px = anchorX;
    this.nodes[0].py = anchorY;

    for (let i = 1; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      const vx = clamp((n.x - n.px) * this.damping, -28, 28);
      const vy = clamp((n.y - n.py) * this.damping, -28, 28);
      n.px = n.x;
      n.py = n.y;
      n.x += vx + windX * safeDt * safeDt;
      n.y += vy + this.gravity * safeDt * safeDt;
    }

    for (let iter = 0; iter < 5; iter++) {
      this.nodes[0].x = anchorX;
      this.nodes[0].y = anchorY;
      for (let i = 1; i < this.nodes.length; i++) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const diff = (d - this.linkLen) / d;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.3;
          a.y += dy * diff * 0.3;
          b.x -= dx * diff * 0.7;
          b.y -= dy * diff * 0.7;
        }
      }
    }
  }
}

/** Damped spring-damper for weapons, robes, halos & bells */
export class SpringValue {
  value = 0;
  vel = 0;

  impulse(dv: number): void {
    this.vel += dv;
  }

  update(dt: number, target: number, stiffness = 36, damping = 5.2, limit = 1.2): number {
    const safeDt = Math.min(dt, 0.04);
    const force = (target - this.value) * stiffness - this.vel * damping;
    this.vel += force * safeDt;
    this.value = clamp(this.value + this.vel * safeDt, -limit, limit);
    return this.value;
  }
}

// =========================================================================
// ILLUSTRATED 2D ART RENDERING PRIMITIVES (UNIFIED INK & PAPER GRAIN STYLE)
// =========================================================================

let cachedInkPattern: CanvasPattern | null = null;
export function getInkGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (cachedInkPattern) return cachedInkPattern;
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = 48;
  off.height = 48;
  const octx = off.getContext('2d');
  if (!octx) return null;
  // Subtle organic dark-fantasy cross-hatch & cloth weave texture
  octx.clearRect(0, 0, 48, 48);
  octx.strokeStyle = 'rgba(12, 8, 8, 0.14)';
  octx.lineWidth = 1;
  for (let i = -48; i < 96; i += 8) {
    octx.beginPath();
    octx.moveTo(i, 0);
    octx.lineTo(i + 24, 48);
    octx.stroke();
  }
  octx.fillStyle = 'rgba(255, 240, 220, 0.045)';
  for (let y = 2; y < 48; y += 6) {
    for (let x = (y * 7) % 6; x < 48; x += 6) {
      octx.fillRect(x, y, 1.5, 1.5);
    }
  }
  cachedInkPattern = ctx.createPattern(off, 'repeat');
  return cachedInkPattern;
}

export type MaterialTexKind = 'cloth' | 'metal' | 'leather' | 'bone';

const MATERIAL_IMAGES: Partial<Record<MaterialTexKind, HTMLImageElement>> = {};
const MATERIAL_PATTERNS: Partial<Record<MaterialTexKind, CanvasPattern>> = {};

export function getMaterialPattern(ctx: CanvasRenderingContext2D, kind: MaterialTexKind): CanvasPattern | null {
  if (MATERIAL_PATTERNS[kind]) return MATERIAL_PATTERNS[kind]!;
  if (typeof Image === 'undefined') return null;
  let img = MATERIAL_IMAGES[kind];
  if (!img) {
    const file =
      kind === 'cloth'
        ? 'cloth_weave.png'
        : kind === 'metal'
        ? 'metal_patina.png'
        : kind === 'leather'
        ? 'leather_scuff.png'
        : 'bone_grain.png';
    img = new Image();
    img.src = `./assets/textures/${file}`;
    MATERIAL_IMAGES[kind] = img;
  }
  if (img.complete && img.naturalWidth > 0) {
    const pat = ctx.createPattern(img, 'repeat');
    if (pat) {
      MATERIAL_PATTERNS[kind] = pat;
      return pat;
    }
  }
  return getInkGrainPattern(ctx);
}

export interface LimbRenderStyle {
  baseColor?: string;
  upperColor?: string;
  lowerColor?: string;
  highlightColor?: string;
  outlineColor?: string;
  rimColor?: string;
  upperWidth: number;
  lowerWidth: number;
  textureKind?: MaterialTexKind;
  wrapColor?: string;
  wrapRange?: [number, number];
  bootColor?: string;
  furTrimColor?: string;
  kneeGuardColor?: string;
  ironBracerColor?: string;
  ironCuff?: boolean;
  wristCordColor?: string;
  flamingAnkle?: boolean;
  time?: number;
}

/** Traces a tapered muscular segment polygon from point A to B with organic bicep/calf swell */
function traceTaperedSegment(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  wStart: number,
  wMid: number,
  wEnd: number
): { nx: number; ny: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 0.001;
  const nx = -dy / len;
  const ny = dx / len;
  const m1 = lerpV(a, b, 0.36);
  const m2 = lerpV(a, b, 0.68);
  const r0 = wStart * 0.5;
  const rM = wMid * 0.5;
  const r1 = wEnd * 0.5;

  ctx.beginPath();
  ctx.moveTo(a.x + nx * r0, a.y + ny * r0);
  ctx.quadraticCurveTo(m1.x + nx * rM, m1.y + ny * rM, m2.x + nx * lerp(rM, r1, 0.55), m2.y + ny * lerp(rM, r1, 0.55));
  ctx.lineTo(b.x + nx * r1, b.y + ny * r1);
  ctx.arc(b.x, b.y, r1, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
  ctx.lineTo(m2.x - nx * lerp(rM, r1, 0.55), m2.y - ny * lerp(rM, r1, 0.55));
  ctx.quadraticCurveTo(m1.x - nx * rM * 0.92, m1.y - ny * rM * 0.92, a.x - nx * r0, a.y - ny * r0);
  ctx.arc(a.x, a.y, r0, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
  ctx.closePath();
  return { nx, ny };
}

/**
 * Draws an anatomically tapered two-bone limb (sculpted thigh/calf or shoulder/forearm)
 * with muscular mid-belly taper, joint cap, directional shading, rim lighting, wraps, boots, or iron armor!
 */
export function drawConnectedLimb(
  ctx: CanvasRenderingContext2D,
  root: Vec2,
  mid: Vec2,
  end: Vec2,
  style: LimbRenderStyle
): void {
  const base = style.baseColor ?? '#1c1618';
  const upperCol = style.upperColor ?? base;
  const lowerCol = style.lowerColor ?? base;
  const hiCol = style.highlightColor ?? '#342b2e';
  const rim = style.rimColor ?? 'rgba(255, 224, 186, 0.24)';
  const outline = style.outlineColor ?? '#0d0908';

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Upper segment (deltoid->elbow or hip->knee) with anatomical muscle belly
  const seg1 = traceTaperedSegment(ctx, root, mid, style.upperWidth * 1.18, style.upperWidth * 1.28, style.upperWidth * 0.88);
  ctx.fillStyle = upperCol;
  ctx.fill();
  if (style.textureKind && style.upperWidth >= 10) {
    const tex = getMaterialPattern(ctx, style.textureKind);
    if (tex) {
      ctx.save();
      ctx.globalAlpha = 0.36;
      ctx.fillStyle = tex;
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.75;
  ctx.stroke();

  // Joint articulation cap or sculpted iron knee poleyn
  if (style.kneeGuardColor) {
    ctx.fillStyle = style.kneeGuardColor;
    ctx.beginPath();
    ctx.ellipse(mid.x + 1.5, mid.y, style.upperWidth * 0.56, style.upperWidth * 0.44, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.fillStyle = lowerCol;
    ctx.beginPath();
    ctx.arc(mid.x, mid.y, (style.upperWidth + style.lowerWidth) * 0.29, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Lower segment (calf / forearm) tapering cleanly into slender wrist / ankle
  const seg2 = traceTaperedSegment(ctx, mid, end, style.lowerWidth * 1.08, style.lowerWidth * 1.18, style.lowerWidth * 0.7);
  ctx.fillStyle = lowerCol;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Directional glossy ink highlight along lit edge
  ctx.strokeStyle = hiCol;
  ctx.lineWidth = Math.max(1.0, style.upperWidth * 0.16);
  ctx.beginPath();
  ctx.moveTo(root.x + seg1.nx * style.upperWidth * 0.24, root.y + seg1.ny * style.upperWidth * 0.24);
  ctx.lineTo(mid.x + seg1.nx * style.upperWidth * 0.2, mid.y + seg1.ny * style.upperWidth * 0.2);
  ctx.lineTo(end.x + seg2.nx * style.lowerWidth * 0.18, end.y + seg2.ny * style.lowerWidth * 0.18);
  ctx.stroke();
  void rim;

  // Optional cloth wrap (Trainer forearms, Demon Scout shins/wrists)
  if (style.wrapColor) {
    const [t0, t1] = style.wrapRange ?? [0.28, 0.86];
    const p0 = lerpV(mid, end, t0);
    const p1 = lerpV(mid, end, t1);
    traceTaperedSegment(ctx, p0, p1, style.lowerWidth + 3.6, style.lowerWidth + 3.4, style.lowerWidth + 2.2);
    ctx.fillStyle = style.wrapColor;
    ctx.fill();
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crisscross wrap creases
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.65)';
    ctx.lineWidth = 1.3;
    const dx = end.x - mid.x;
    const dy = end.y - mid.y;
    const nx = -dy / (Math.hypot(dx, dy) || 1);
    const ny = dx / (Math.hypot(dx, dy) || 1);
    const hw = (style.lowerWidth + 2.5) * 0.52;
    for (let u = t0 + 0.08; u < t1; u += 0.13) {
      const m = lerpV(mid, end, u);
      ctx.beginPath();
      ctx.moveTo(m.x - nx * hw, m.y - ny * hw);
      ctx.lineTo(m.x + nx * hw, m.y + ny * hw);
      ctx.stroke();
    }
  }

  // Optional iron forearm bracer (Recruit B / Demon Guard)
  if (style.ironBracerColor) {
    const p0 = lerpV(mid, end, 0.24);
    const p1 = lerpV(mid, end, 0.86);
    traceTaperedSegment(ctx, p0, p1, style.lowerWidth + 4.8, style.lowerWidth + 4.4, style.lowerWidth + 3.0);
    ctx.fillStyle = style.ironBracerColor;
    ctx.fill();
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Highlight ridge + rivets down steel vambrace
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  // Optional leather/fur boot (Demon Spearman)
  if (style.bootColor) {
    const p0 = lerpV(mid, end, 0.34);
    traceTaperedSegment(ctx, p0, end, style.lowerWidth + 4.2, style.lowerWidth + 3.8, style.lowerWidth + 2.2);
    ctx.fillStyle = style.bootColor;
    ctx.fill();
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    if (style.furTrimColor) {
      const hw = style.lowerWidth * 1.15;
      ctx.fillStyle = style.furTrimColor;
      ctx.strokeStyle = '#160e0a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p0.x - hw, p0.y - 3);
      ctx.lineTo(p0.x - hw * 0.4, p0.y - 6.5);
      ctx.lineTo(p0.x + hw * 0.1, p0.y - 4.5);
      ctx.lineTo(p0.x + hw * 0.65, p0.y - 6.5);
      ctx.lineTo(p0.x + hw, p0.y - 2);
      ctx.lineTo(p0.x + hw * 0.85, p0.y + 4);
      ctx.lineTo(p0.x, p0.y + 5.5);
      ctx.lineTo(p0.x - hw * 0.85, p0.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Spiked iron ankle cuff (Demon Guard)
  if (style.ironCuff) {
    const cp = lerpV(mid, end, 0.78);
    ctx.fillStyle = '#5e6672';
    ctx.strokeStyle = '#111419';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(cp.x, cp.y, style.lowerWidth * 0.92, style.lowerWidth * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Little iron spike
    ctx.fillStyle = '#9aa3af';
    ctx.beginPath();
    ctx.moveTo(cp.x - style.lowerWidth * 0.85, cp.y - 2);
    ctx.lineTo(cp.x - style.lowerWidth * 1.5, cp.y);
    ctx.lineTo(cp.x - style.lowerWidth * 0.85, cp.y + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Protagonist's sacred orange wrist cord with knotted ribbon tails
  if (style.wristCordColor) {
    const wp = lerpV(mid, end, 0.82);
    const dx = end.x - mid.x;
    const dy = end.y - mid.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    ctx.strokeStyle = '#180c08';
    ctx.lineWidth = style.lowerWidth + 4.4;
    ctx.beginPath();
    ctx.moveTo(wp.x, wp.y);
    ctx.lineTo(lerp(wp.x, end.x, 0.55), lerp(wp.y, end.y, 0.55));
    ctx.stroke();
    ctx.strokeStyle = style.wristCordColor;
    ctx.lineWidth = style.lowerWidth + 2.2;
    ctx.beginPath();
    ctx.moveTo(wp.x, wp.y);
    ctx.lineTo(lerp(wp.x, end.x, 0.55), lerp(wp.y, end.y, 0.55));
    ctx.stroke();
    // Two little dangling orange cord ends
    ctx.strokeStyle = style.wristCordColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(wp.x + nx * 2, wp.y + ny * 2);
    ctx.lineTo(wp.x + nx * 6 - 3, wp.y + ny * 6 + 5);
    ctx.moveTo(wp.x + nx * 2, wp.y + ny * 2);
    ctx.lineTo(wp.x + nx * 4 + 3, wp.y + ny * 4 + 6);
    ctx.stroke();
  }

  // Blazing fire around ankle/foot (Demon Archer) — crisp illustrated flame tongues + additive glow
  if (style.flamingAnkle) {
    const t = style.time ?? 0;
    const f1 = Math.sin(t * 15 + end.x * 0.2) * 3.5;
    const f2 = Math.cos(t * 18 + end.x * 0.15) * 3.0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(end.x, end.y - 8, 2, end.x, end.y - 8, 20);
    g.addColorStop(0, 'rgba(255, 238, 168, 0.85)');
    g.addColorStop(0.5, 'rgba(255, 110, 24, 0.58)');
    g.addColorStop(1, 'rgba(180, 24, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(end.x, end.y - 10, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = '#ff6b1e';
    ctx.strokeStyle = '#330c05';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(end.x - 9, end.y + 1);
    ctx.quadraticCurveTo(end.x - 12, end.y - 12, end.x - 6 + f1 * 0.4, end.y - 21 + f2);
    ctx.quadraticCurveTo(end.x - 2, end.y - 12, end.x, end.y - 25 - f1);
    ctx.quadraticCurveTo(end.x + 4, end.y - 13, end.x + 8 - f2 * 0.4, end.y - 19 + f1);
    ctx.quadraticCurveTo(end.x + 12, end.y - 9, end.x + 10, end.y + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffe588';
    ctx.beginPath();
    ctx.moveTo(end.x - 4, end.y);
    ctx.quadraticCurveTo(end.x - 2, end.y - 10, end.x + f1 * 0.25, end.y - 16 - f2 * 0.5);
    ctx.quadraticCurveTo(end.x + 3, end.y - 9, end.x + 5, end.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Articulated hand grip wrapping cleanly around weapon shafts or claws */
export function drawSculptedHand(
  ctx: CanvasRenderingContext2D,
  pos: Vec2,
  angle: number,
  size = 4.6,
  clawed = false,
  color = '#b88f74'
): void {
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#120a08';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.18, size * 0.88, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(size * 0.52, -size * 0.72, size * 0.54, size * 0.36, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (clawed) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    [-0.5, 0, 0.5].forEach((ky) => {
      ctx.beginPath();
      ctx.moveTo(size * 0.6, ky * size);
      ctx.lineTo(size * 1.85, ky * size * 1.18);
      ctx.stroke();
    });
  }
  ctx.restore();
}

/** Articulated planted leather boot or clawed demon foot with proper sole & ankle rotation */
export function drawArticulatedFoot(
  ctx: CanvasRenderingContext2D,
  ankle: Vec2,
  pitch: number,
  length: number,
  height: number,
  color = '#3a271c',
  clawed = false
): void {
  ctx.save();
  ctx.translate(ankle.x, ankle.y);
  ctx.rotate(pitch);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0d0807';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(-length * 0.3, -height * 0.6);
  ctx.quadraticCurveTo(length * 0.16, -height * 0.85, length * 0.84, -height * 0.12);
  ctx.quadraticCurveTo(length * 0.94, height * 0.28, length * 0.68, height * 0.36);
  ctx.lineTo(-length * 0.32, height * 0.36);
  ctx.quadraticCurveTo(-length * 0.44, height * 0.05, -length * 0.3, -height * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (clawed) {
    ctx.fillStyle = '#bfb3a2';
    ctx.beginPath();
    ctx.moveTo(length * 0.72, height * 0.05);
    ctx.lineTo(length * 1.1, height * 0.28);
    ctx.lineTo(length * 0.68, height * 0.34);
    ctx.closePath();
    ctx.fill();
  } else {
    // Boot sole line
    ctx.strokeStyle = 'rgba(18, 11, 7, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-length * 0.3, height * 0.24);
    ctx.lineTo(length * 0.72, height * 0.24);
    ctx.stroke();
  }
  ctx.restore();
}

/** Fills shape with base gradient + subtle paper/cloth ink hatching */
export function fillWithInkTexture(
  ctx: CanvasRenderingContext2D,
  fill: string | CanvasGradient,
  stroke = '#130e0c',
  lineWidth = 2.4,
  grainAlpha = 0.6
): void {
  ctx.fillStyle = fill;
  ctx.fill();
  const pat = getInkGrainPattern(ctx);
  if (pat) {
    ctx.save();
    ctx.globalAlpha = grainAlpha;
    ctx.fillStyle = pat;
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/** Draws a Verlet-simulated flexible ribbon/tail/chain strip */
export function drawVerletRibbon(
  ctx: CanvasRenderingContext2D,
  chain: VerletChain,
  startW: number,
  endW: number,
  fill: string,
  stroke = '#120c0a'
): void {
  if (chain.nodes.length < 2) return;
  const pts = chain.nodes;
  const leftPts: Vec2[] = [];
  const rightPts: Vec2[] = [];

  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d;
    const ny = dx / d;
    const w = lerp(startW, endW, i / (pts.length - 1)) * 0.5;
    leftPts.push({ x: pts[i].x + nx * w, y: pts[i].y + ny * w });
    rightPts.push({ x: pts[i].x - nx * w, y: pts[i].y - ny * w });
  }

  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(leftPts[0].x, leftPts[0].y);
  for (let i = 1; i < leftPts.length; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
  for (let i = rightPts.length - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
