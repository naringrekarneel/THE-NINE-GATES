/**
 * High-craft 2D character rigs for Chapter 1: The First Courtyard Battle.
 * - Demons: Exact spotless upper-body GitHub sprites (demon_*_upper.webp) mounted LIVE on articulated
 *   two-bone bending/walking legs (zero frozen legs, zero white smears, zero paper cutouts!).
 * - Demon I — The Ashen Keeper: Crisp native HiDPI hand-inked cel-shaded character rig faithfully matching
 *   charactersdesign/ashen_keeper.jpg (zero JPEG pixelation!), with swaying broken temple-wheel halo,
 *   pendulum bronze bells, layered torn robes, chain-linked burning lantern, flexing ember claws,
 *   and ominous pacing legs!
 * - Royal Defenders (formation fillers): Detailed riveted kettle-helm, quilted gambeson, steel pauldrons,
 *   bracers, laced boots & sun-emblem shield matching Recruit A, Recruit B & Tether!
 */

export type DemonUnitType = 'scout' | 'spearman' | 'archer' | 'guard' | 'alpha_scout';

export type DemonPoseKind =
  | 'idle'
  | 'run'
  | 'windup'
  | 'attack'
  | 'block'
  | 'dodge'
  | 'hurt'
  | 'stagger'
  | 'slam_windup'
  | 'slam_active'
  | 'aim'
  | 'dead';

export interface CourtyardSprites {
  recruitA: HTMLImageElement;
  recruitB: HTMLImageElement;
  scoutUpper: HTMLImageElement;
  spearmanUpper: HTMLImageElement;
  archerUpper: HTMLImageElement;
  guardUpper: HTMLImageElement;
}

export function loadCourtyardSprites(): CourtyardSprites {
  const mk = (src: string) => {
    const img = new Image();
    img.src = src;
    return img;
  };
  return {
    recruitA: mk('./assets/sprites/recruit_a_sprite.webp'),
    recruitB: mk('./assets/sprites/recruit_b_sprite.webp'),
    scoutUpper: mk('./assets/sprites/demon_scout_upper.webp'),
    spearmanUpper: mk('./assets/sprites/demon_spearman_upper.webp'),
    archerUpper: mk('./assets/sprites/demon_archer_upper.webp'),
    guardUpper: mk('./assets/sprites/demon_guard_upper.webp'),
  };
}

interface Pt {
  x: number;
  y: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Crisp two-bone articulated leg/arm with ink rim highlight, wrap/boot & planted foot */
function drawArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  hip: Pt,
  knee: Pt,
  foot: Pt,
  width: number,
  options?: {
    color?: string;
    wrapColor?: string;
    wrapStart?: number;
    bootColor?: string;
    ironCuff?: boolean;
    flamingAnkle?: boolean;
    time?: number;
  }
): void {
  const color = options?.color ?? '#0f0c0e';
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Main black ink bone
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(knee.x, knee.y);
  ctx.lineTo(foot.x, foot.y);
  ctx.stroke();

  // Subtle directional highlight matching illustrated stickman style
  ctx.strokeStyle = 'rgba(255, 232, 204, 0.2)';
  ctx.lineWidth = Math.max(1.2, width * 0.22);
  ctx.beginPath();
  ctx.moveTo(hip.x - 1, hip.y - 1);
  ctx.lineTo(knee.x - 1, knee.y - 1);
  ctx.stroke();

  // Shin wrap / fur boot / leather boot
  if (options?.wrapColor) {
    const t0 = options.wrapStart ?? 0.35;
    ctx.strokeStyle = options.wrapColor;
    ctx.lineWidth = width + 3.2;
    ctx.beginPath();
    ctx.moveTo(lerp(knee.x, foot.x, t0), lerp(knee.y, foot.y, t0));
    ctx.lineTo(lerp(knee.x, foot.x, 0.88), lerp(knee.y, foot.y, 0.88));
    ctx.stroke();

    ctx.strokeStyle = '#19110c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lerp(knee.x, foot.x, t0 + 0.14) - 4, lerp(knee.y, foot.y, t0 + 0.14));
    ctx.lineTo(lerp(knee.x, foot.x, t0 + 0.14) + 4, lerp(knee.y, foot.y, t0 + 0.14));
    ctx.stroke();
  }

  if (options?.bootColor) {
    ctx.strokeStyle = options.bootColor;
    ctx.lineWidth = width + 3.8;
    ctx.beginPath();
    ctx.moveTo(lerp(knee.x, foot.x, 0.42), lerp(knee.y, foot.y, 0.42));
    ctx.lineTo(foot.x, foot.y - 1);
    ctx.stroke();
  }

  if (options?.ironCuff) {
    const cx = lerp(knee.x, foot.x, 0.72);
    const cy = lerp(knee.y, foot.y, 0.72);
    ctx.fillStyle = '#5c6672';
    ctx.strokeStyle = '#13161b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, width * 0.76, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Grounded elongated foot silhouette
  ctx.fillStyle = options?.bootColor ?? color;
  ctx.strokeStyle = '#0d090a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(foot.x + 5, foot.y - 1, width * 1.15, width * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Animated blazing ankle flames for Demon Archer!
  if (options?.flamingAnkle) {
    const t = options.time ?? 0;
    const fl = Math.sin(t * 17 + foot.x * 0.1) * 3.5;
    ctx.save();
    ctx.shadowColor = '#ff6a24';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff7b28';
    ctx.beginPath();
    ctx.moveTo(foot.x - 8, foot.y - 2);
    ctx.quadraticCurveTo(foot.x - 10, foot.y - 18 + fl, foot.x, foot.y - 25 + fl);
    ctx.quadraticCurveTo(foot.x + 12, foot.y - 16 - fl * 0.5, foot.x + 10, foot.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe285';
    ctx.beginPath();
    ctx.moveTo(foot.x - 4, foot.y - 2);
    ctx.quadraticCurveTo(foot.x, foot.y - 14 + fl * 0.6, foot.x + 5, foot.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Large oval wooden sun-emblem shield for royal defenders & formation wall */
export function drawSunOvalShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  brace = 0,
  damaged = false,
  tilt = 0
): void {
  ctx.save();
  ctx.translate(x + brace * 6, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  if (brace > 0.35) {
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 12 * brace;
  }

  const rx = 25;
  const ry = 49;

  const woodGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  woodGrad.addColorStop(0, damaged ? '#593722' : '#8a5733');
  woodGrad.addColorStop(1, damaged ? '#3b2416' : '#5e381f');
  ctx.fillStyle = woodGrad;
  ctx.strokeStyle = brace > 0.45 ? '#f5d076' : '#1b120c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(26,15,9,0.48)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -ry + 6);
  ctx.lineTo(-10, ry - 6);
  ctx.moveTo(10, -ry + 6);
  ctx.lineTo(10, ry - 6);
  ctx.stroke();

  ctx.strokeStyle = '#c49746';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 4, ry - 5, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#d9a441';
  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a - 0.16) * 8, Math.sin(a - 0.16) * 12);
    ctx.lineTo(Math.cos(a) * 19, Math.sin(a) * 28);
    ctx.lineTo(Math.cos(a + 0.16) * 8, Math.sin(a + 0.16) * 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#f5d076';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (damaged) {
    ctx.strokeStyle = '#120b07';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(-2, -4);
    ctx.lineTo(10, 12);
    ctx.lineTo(18, 28);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawFormationSpear(
  ctx: CanvasRenderingContext2D,
  handX: number,
  handY: number,
  angle: number,
  thrustOffset = 0,
  glint = false
): void {
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  ctx.translate(thrustOffset, 0);

  if (glint) {
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 16;
  }

  ctx.fillStyle = '#6f4b2e';
  ctx.strokeStyle = '#18100a';
  ctx.lineWidth = 2;
  ctx.fillRect(-42, -3.5, 122, 7);
  ctx.strokeRect(-42, -3.5, 122, 7);

  ctx.fillStyle = '#5c6672';
  ctx.fillRect(76, -4.5, 10, 9);

  ctx.fillStyle = glint ? '#fff8d6' : '#cbd5e1';
  ctx.strokeStyle = '#141921';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, -5);
  ctx.lineTo(98, -8);
  ctx.lineTo(128, 0);
  ctx.lineTo(98, 8);
  ctx.lineTo(84, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Upgraded Royal Defender (filler soldiers in the shield-wall) crafted to MATCH the exact
 * hand-inked illustrated quality of Recruit A, Recruit B & Tether!
 * - Riveted steel kettle-helm with nasal guard & brow shading
 * - Quilted olive-brown gambeson + slate under-tunic + riveted steel pauldrons + belt buckle
 * - Two-bone articulated legs with laced brown boots
 * - Forearm bracers, spear & oval sun-emblem shield
 */
export function renderRoyalDefender(opts: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  time: number;
  stagger?: number;
  spearThrust?: number;
  shieldBrace?: number;
  variant?: 0 | 1;
}): void {
  const { ctx, x, y, time, stagger = 0, spearThrust = 0, shieldBrace = 0, variant = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);

  // Soft contact shadow
  ctx.fillStyle = 'rgba(12, 8, 6, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = Math.sin(time * 2.6 + x * 0.04) * -1.8;
  const leanX = -stagger * 14 + spearThrust * 13;
  const hip: Pt = { x: leanX * 0.35, y: -52 + bob };
  const sh: Pt = { x: leanX, y: -104 + bob };

  // Articulated two-bone legs with laced leather boots
  drawArticulatedLeg(ctx, hip, { x: hip.x - 12, y: -26 }, { x: hip.x - 20, y: 0 }, 7.2, {
    bootColor: '#4c3525',
  });

  // Spear behind front shield
  drawFormationSpear(ctx, leanX + 20, -76 + bob, -0.02 + stagger * 0.16, spearThrust * 54, spearThrust > 0.25);

  // Slate-blue under-tunic skirt
  ctx.fillStyle = variant === 0 ? '#425166' : '#5c3f34';
  ctx.strokeStyle = '#14100d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(hip.x - 15, hip.y + 4);
  ctx.lineTo(hip.x + 15, hip.y + 4);
  ctx.lineTo(hip.x + 20, hip.y + 24);
  ctx.lineTo(hip.x + 6, hip.y + 18);
  ctx.lineTo(hip.x - 6, hip.y + 24);
  ctx.lineTo(hip.x - 20, hip.y + 19);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cel-shaded quilted gambeson torso
  const armorGrad = ctx.createLinearGradient(sh.x - 16, sh.y, sh.x + 16, hip.y);
  armorGrad.addColorStop(0, variant === 0 ? '#74634c' : '#655a4c');
  armorGrad.addColorStop(1, variant === 0 ? '#4b3f30' : '#403830');
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.moveTo(sh.x - 16, sh.y + 2);
  ctx.lineTo(sh.x + 16, sh.y + 2);
  ctx.lineTo(hip.x + 17, hip.y + 6);
  ctx.lineTo(hip.x - 17, hip.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Quilted vertical stitching & steel chest strap
  ctx.strokeStyle = 'rgba(20,14,10,0.52)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sh.x - 6, sh.y + 4);
  ctx.lineTo(hip.x - 6, hip.y + 2);
  ctx.moveTo(sh.x + 6, sh.y + 4);
  ctx.lineTo(hip.x + 6, hip.y + 2);
  ctx.stroke();
  ctx.strokeStyle = '#604129';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(sh.x - 13, sh.y + 4);
  ctx.lineTo(hip.x + 11, hip.y - 2);
  ctx.stroke();

  // Leather belt + bronze buckle
  ctx.fillStyle = '#3f2a1c';
  ctx.strokeStyle = '#140f0b';
  ctx.lineWidth = 2;
  ctx.fillRect(hip.x - 17, hip.y - 5, 34, 9);
  ctx.strokeRect(hip.x - 17, hip.y - 5, 34, 9);
  ctx.fillStyle = '#c49746';
  ctx.fillRect(hip.x - 4, hip.y - 4, 8, 7);

  // Shaded riveted steel shoulder pauldrons
  const pGrad = ctx.createLinearGradient(sh.x - 18, sh.y - 6, sh.x + 18, sh.y + 12);
  pGrad.addColorStop(0, '#96a0ac');
  pGrad.addColorStop(1, '#4b535e');
  ctx.fillStyle = pGrad;
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(sh.x - 14, sh.y + 6, 11, 8, -0.35, 0, Math.PI * 2);
  ctx.ellipse(sh.x + 14, sh.y + 6, 11, 8, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front articulated leg with laced boot
  drawArticulatedLeg(ctx, hip, { x: hip.x + 13, y: -26 }, { x: hip.x + 18, y: 0 }, 7.2, {
    bootColor: '#4c3525',
  });

  // Neck + Hand-inked illustrated face + riveted steel kettle-helm!
  ctx.strokeStyle = '#0e0c0d';
  ctx.lineWidth = 6.8;
  ctx.beginPath();
  ctx.moveTo(sh.x, sh.y + 2);
  ctx.lineTo(sh.x + 2, sh.y - 12);
  ctx.stroke();

  ctx.save();
  ctx.translate(sh.x + 2, sh.y - 10);
  ctx.rotate(-stagger * 0.2);

  // Shaded cream face (matches Recruit A/B/Tether shading!)
  const fGrad = ctx.createRadialGradient(-4, -22, 4, 0, -19, 22);
  fGrad.addColorStop(0, '#faf6ee');
  fGrad.addColorStop(1, '#d9d0c0');
  ctx.fillStyle = fGrad;
  ctx.strokeStyle = '#151210';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -19, 20.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Determined brows, eyes & subtle stubble on variant 1
  ctx.fillStyle = '#161414';
  ctx.beginPath();
  ctx.ellipse(5, -18, 2.3, 2.6, 0, 0, Math.PI * 2);
  ctx.ellipse(13, -18, 2.3, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#161414';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(1, -24);
  ctx.lineTo(9, -21);
  ctx.moveTo(10, -21);
  ctx.lineTo(17, -23);
  ctx.moveTo(4, -10);
  ctx.lineTo(12, -11);
  ctx.stroke();

  if (variant === 1) {
    ctx.fillStyle = 'rgba(42,36,30,0.45)';
    for (let s = -4; s <= 12; s += 4) {
      ctx.fillRect(s, -7, 1.5, 2.5);
    }
  }

  // Chinstrap
  ctx.strokeStyle = '#4c3525';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-14, -18);
  ctx.quadraticCurveTo(-8, -2, 2, -1);
  ctx.stroke();

  // Shaded iron kettle-helm dome + broad brim + rivets + nasal guard!
  const hGrad = ctx.createLinearGradient(-22, -46, 22, -20);
  hGrad.addColorStop(0, '#9aa4b0');
  hGrad.addColorStop(0.55, '#646d7a');
  hGrad.addColorStop(1, '#3b424d');
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, -23, 22.5, Math.PI * 0.98, Math.PI * 0.06, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Broad riveted brim
  ctx.fillStyle = '#4e5662';
  ctx.beginPath();
  ctx.ellipse(0, -23, 27, 6.2, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rivets across helmet band
  ctx.fillStyle = '#c8d0da';
  [-12, -4, 5, 13].forEach((rx) => {
    ctx.beginPath();
    ctx.arc(rx, -27, 1.6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Nasal bar
  ctx.fillStyle = '#707985';
  ctx.fillRect(7, -23, 4, 11);
  ctx.strokeRect(7, -23, 4, 11);
  ctx.restore();

  // Front arm with leather bracer gripping shield
  drawArticulatedLeg(ctx, sh, { x: sh.x + 12, y: sh.y + 20 }, { x: sh.x + 24 + shieldBrace * 6, y: sh.y + 30 }, 6.8, {
    wrapColor: '#69492f',
    wrapStart: 0.42,
  });

  drawSunOvalShield(ctx, sh.x + 21 + shieldBrace * 6, -64 + bob, 0.94, shieldBrace);
  ctx.restore();
}

/**
 * Renders the EXACT spotless illustrated Recruit A or Recruit B sprite with lively 2D physics transforms!
 */
export function renderRealisticAllySprite(opts: {
  ctx: CanvasRenderingContext2D;
  img: HTMLImageElement;
  x: number;
  y: number;
  facing: 1 | -1;
  height: number;
  time: number;
  walk?: boolean;
  stagger?: number;
  lunge?: number;
  recoil?: number;
  kneeling?: boolean;
  showShieldOverlay?: boolean;
  shieldBrace?: number;
  showSpearOverlay?: boolean;
  spearThrust?: number;
  swingFlash?: number;
  alpha?: number;
}): void {
  const {
    ctx,
    img,
    x,
    y,
    facing,
    height,
    time,
    walk = false,
    stagger = 0,
    lunge = 0,
    recoil = 0,
    kneeling = false,
    showShieldOverlay = false,
    shieldBrace = 0,
    showSpearOverlay = false,
    spearThrust = 0,
    swingFlash = 0,
    alpha = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  ctx.fillStyle = 'rgba(10, 7, 5, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 3, height * 0.22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const walkWave = walk ? Math.sin(time * 13) : 0;
  const breath = Math.sin(time * 2.8 + x * 0.03) * 0.018;
  const hopY = walk ? -Math.abs(walkWave) * 9 : 0;
  const skew =
    (walk ? 0.08 + walkWave * 0.04 : 0) +
    lunge * 0.24 -
    stagger * 0.2 -
    recoil * 0.22 +
    (kneeling ? -0.18 : 0);
  const sy = (kneeling ? 0.78 : 1 + breath) - (walk ? Math.abs(walkWave) * 0.03 : 0) - lunge * 0.05;
  const sx = 1 / Math.sqrt(Math.max(0.65, sy));

  ctx.translate(-stagger * 10 + lunge * 16 - recoil * 12, hopY);
  ctx.transform(1, 0, skew * facing, 1, 0, 0);
  ctx.scale(facing * sx, sy);

  if (swingFlash > 0) {
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 22;
  }

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * height;
    ctx.drawImage(img, -w * 0.48, -height, w, height);
  }

  if (showSpearOverlay) {
    drawFormationSpear(ctx, 28, -76, -0.02 + stagger * 0.14, spearThrust * 58, spearThrust > 0.25);
  }
  if (showShieldOverlay) {
    drawSunOvalShield(ctx, 26 + shieldBrace * 6, -64, 0.94, shieldBrace);
  }

  ctx.restore();
}

/**
 * RAZOR-SHARP, CRISP, HAND-INKED CEL-SHADED Demon I — The Ashen Keeper!
 * ZERO JPEG pixelation! Faithfully matches every detail of charactersdesign/ashen_keeper.jpg:
 * - Beveled iron-bound broken temple-wheel halo with rivets & tapered wooden spokes
 * - Independently pendulum-swinging bronze temple bells with inner clappers
 * - Cracked ivory skull, crimson forehead flame sigil, fierce glowing red eyes, roaring side skull flame
 * - Layered torn ash-brown & crimson robes with gold belt ring & glowing diamond hem sigil
 * - Articulated pacing stickman legs with proper knee bending & foot planting!
 * - Chained hexagonal ornate burning iron lantern swinging on linked chain physics!
 * - Elongated ember-red clawed right hand raising & flexing during meteor throw!
 */
export function renderCrispAshenKeeper(opts: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  scale?: number;
  time: number;
  walkPhase?: number; // non-zero when pacing menacingly!
  castCharge?: number;
  throwProg?: number;
}): void {
  const { ctx, x, y, scale = 1.18, time, walkPhase = 0, castCharge = 0, throwProg = 0 } = opts;

  ctx.save();
  ctx.translate(x, y);

  // Dark commanding ember aura behind him
  const auraR = 135 * scale + castCharge * 155;
  const aura = ctx.createRadialGradient(0, -155 * scale, 14, 0, -155 * scale, auraR);
  aura.addColorStop(0, `rgba(255, 118, 36, ${0.3 + castCharge * 0.46})`);
  aura.addColorStop(0.5, `rgba(170, 32, 18, ${0.22 + castCharge * 0.25})`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -155 * scale, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Solid grounded shadow on fortress balcony parapet
  ctx.fillStyle = 'rgba(8, 4, 5, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 48 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(scale, scale);

  // Real pacing walk cycle!
  const pacing = Math.abs(Math.sin(walkPhase));
  const stride = Math.sin(walkPhase);
  const liftF = Math.max(0, -Math.cos(walkPhase)) * 12;
  const liftB = Math.max(0, Math.cos(walkPhase)) * 12;
  const bob = -pacing * 5.5 + Math.sin(time * 2.1) * 2.5 - castCharge * 10;
  const robeSway = Math.sin(time * 3.1) * 9 + stride * 7 + castCharge * 10;

  const hip: Pt = { x: -throwProg * 8, y: -76 + bob };
  const sh: Pt = { x: -throwProg * 18, y: -156 + bob };

  // Articulated stalking legs (smoothly bend & plant!)
  const bKnee: Pt = { x: hip.x - 16 - stride * 18, y: -38 - liftB * 0.4 };
  const bFoot: Pt = { x: hip.x - 24 - stride * 24, y: -liftB };
  const fKnee: Pt = { x: hip.x + 16 + stride * 18, y: -38 - liftF * 0.4 };
  const fFoot: Pt = { x: hip.x + 24 + stride * 24, y: -liftF };
  drawArticulatedLeg(ctx, hip, bKnee, bFoot, 7.6, { color: '#0d090b' });
  drawArticulatedLeg(ctx, hip, fKnee, fFoot, 7.6, { color: '#0d090b' });

  // ===== BROKEN TEMPLE-WHEEL HALO (beveled shaded wood & dark iron ink!) =====
  ctx.save();
  ctx.translate(sh.x, sh.y - 38);
  ctx.rotate(Math.sin(time * 1.15) * 0.045);

  const rimGrad = ctx.createLinearGradient(-72, -72, 72, 72);
  rimGrad.addColorStop(0, '#c28d5b');
  rimGrad.addColorStop(0.55, '#8c5d3c');
  rimGrad.addColorStop(1, '#4f3322');

  // Tapered radial spikes (drawn behind wheel rims)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.36;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = rimGrad;
    ctx.strokeStyle = '#180f0c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(42, -5.5);
    ctx.lineTo(94, -2);
    ctx.lineTo(98, 0);
    ctx.lineTo(94, 2);
    ctx.lineTo(42, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Thick double broken wheel arcs (jagged gap at top matching ashen_keeper.jpg!)
  const drawArcBar = (r: number, thick: number, a0: number, a1: number) => {
    ctx.strokeStyle = '#160d0a';
    ctx.lineWidth = thick + 5;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a1);
    ctx.stroke();
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a1);
    ctx.stroke();
  };
  drawArcBar(68, 9, 0.22, Math.PI * 0.85);
  drawArcBar(68, 9, Math.PI * 1.05, Math.PI * 1.43);
  drawArcBar(68, 9, -Math.PI * 0.43, -0.05);
  drawArcBar(48, 6.5, 0, Math.PI * 2);

  // Two independently swinging ornate bronze temple bells!
  [-68, 68].forEach((bx, i) => {
    const bellSwing = Math.sin(time * 2.6 + i * 2.1) * 0.16 + stride * 0.08;
    ctx.save();
    ctx.translate(bx, 18);
    ctx.rotate(bellSwing);
    ctx.strokeStyle = '#241712';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 24);
    ctx.stroke();

    const bGrad = ctx.createLinearGradient(-10, 24, 10, 44);
    bGrad.addColorStop(0, '#c99762');
    bGrad.addColorStop(1, '#6b472d');
    ctx.fillStyle = bGrad;
    ctx.strokeStyle = '#180f0c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-11, 46);
    ctx.quadraticCurveTo(-10, 24, 0, 23);
    ctx.quadraticCurveTo(10, 24, 11, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Bell lip & clapper
    ctx.fillStyle = '#3b2416';
    ctx.beginPath();
    ctx.arc(0, 47, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();

  // ===== LAYERED TORN BURNED ASH-BROWN & CRIMSON ROBES =====
  // Back tattered cloak silhouette
  const cloakGrad = ctx.createLinearGradient(sh.x - 35, sh.y, hip.x + 48, hip.y + 52);
  cloakGrad.addColorStop(0, '#4d3632');
  cloakGrad.addColorStop(0.6, '#2e1f1e');
  cloakGrad.addColorStop(1, '#1a1112');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#10090a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sh.x - 30, sh.y + 2);
  ctx.quadraticCurveTo(sh.x, sh.y - 12, sh.x + 30, sh.y + 2);
  ctx.lineTo(hip.x + 50 + robeSway * 0.7, hip.y + 44);
  ctx.lineTo(hip.x + 30 + robeSway * 0.45, hip.y + 32);
  ctx.lineTo(hip.x + 18 + robeSway * 0.5, hip.y + 58);
  ctx.lineTo(hip.x + 2, hip.y + 30);
  ctx.lineTo(hip.x - 16 - robeSway * 0.3, hip.y + 56);
  ctx.lineTo(hip.x - 34 + robeSway * 0.25, hip.y + 32);
  ctx.lineTo(hip.x - 52 + robeSway * 0.4, hip.y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Draped torn crimson hood cowl over shoulders
  ctx.fillStyle = '#5c3c36';
  ctx.beginPath();
  ctx.moveTo(sh.x - 28, sh.y + 4);
  ctx.quadraticCurveTo(sh.x, sh.y + 36, sh.x + 28, sh.y + 4);
  ctx.lineTo(sh.x + 18, sh.y - 10);
  ctx.lineTo(sh.x - 18, sh.y - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center torn crimson tabard + glowing diamond flame sigil!
  const tabGrad = ctx.createLinearGradient(0, sh.y + 18, 0, hip.y + 52);
  tabGrad.addColorStop(0, '#9e3326');
  tabGrad.addColorStop(1, '#5e1a16');
  ctx.fillStyle = tabGrad;
  ctx.beginPath();
  ctx.moveTo(sh.x - 11, sh.y + 18);
  ctx.lineTo(sh.x + 11, sh.y + 18);
  ctx.lineTo(hip.x + 15 + robeSway * 0.35, hip.y + 34);
  ctx.lineTo(hip.x + 1 + robeSway * 0.4, hip.y + 54);
  ctx.lineTo(hip.x - 14 + robeSway * 0.35, hip.y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing ember diamond sigil
  ctx.save();
  ctx.shadowColor = '#ff7b28';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ff9d3c';
  ctx.beginPath();
  ctx.moveTo(hip.x + robeSway * 0.2, hip.y + 12);
  ctx.lineTo(hip.x + 6 + robeSway * 0.2, hip.y + 24);
  ctx.lineTo(hip.x + robeSway * 0.2, hip.y + 36);
  ctx.lineTo(hip.x - 6 + robeSway * 0.2, hip.y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ornate bronze circular belt buckle
  ctx.fillStyle = '#b6854d';
  ctx.strokeStyle = '#180f0b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(hip.x, hip.y - 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3b2416';
  ctx.beginPath();
  ctx.arc(hip.x, hip.y - 2, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // ===== LEFT ARM — INDIVIDUAL CHAIN LINKS + ORNATE HEXAGONAL BURNING LANTERN =====
  const lHand: Pt = { x: sh.x - 58, y: sh.y + 42 };
  drawArticulatedLeg(ctx, { x: sh.x - 22, y: sh.y + 8 }, { x: sh.x - 46, y: sh.y + 24 }, lHand, 7.2, {
    color: '#0e0a0c',
  });
  const lanSwing = Math.sin(time * 2.5) * 0.16 + stride * 0.1 + castCharge * 0.12;
  ctx.save();
  ctx.translate(lHand.x, lHand.y);
  ctx.rotate(lanSwing);
  // 4 visible linked iron chain ovals!
  ctx.strokeStyle = '#2d201c';
  ctx.lineWidth = 2.8;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.ellipse(0, 5 + i * 8, i % 2 === 0 ? 3.5 : 1.6, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Ornate bronze cap & glass lantern housing with animated inner fire!
  ctx.save();
  ctx.translate(0, 36);
  ctx.shadowColor = '#ff7b39';
  ctx.shadowBlur = 32;
  const fGlow = ctx.createRadialGradient(0, 18, 2, 0, 18, 26);
  fGlow.addColorStop(0, '#fffce0');
  fGlow.addColorStop(0.55, '#ffaa38');
  fGlow.addColorStop(1, 'rgba(255, 76, 18, 0.3)');
  ctx.fillStyle = fGlow;
  ctx.fillRect(-13, 4, 26, 32);

  // Inner flickering flame tongue
  const flk = Math.sin(time * 15) * 3;
  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.moveTo(-6, 30);
  ctx.quadraticCurveTo(0, 4 + flk, 6, 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Iron cage bars + peaked roof cap + bottom finial
  ctx.fillStyle = '#473026';
  ctx.strokeStyle = '#140c0a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-18, 40);
  ctx.lineTo(0, 26);
  ctx.lineTo(18, 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeRect(-14, 40, 28, 32);
  ctx.beginPath();
  ctx.moveTo(-5, 40);
  ctx.lineTo(-5, 72);
  ctx.moveTo(5, 40);
  ctx.lineTo(5, 72);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-12, 72);
  ctx.lineTo(0, 82);
  ctx.lineTo(12, 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // ===== RIGHT ARM — ELONGATED EMBER-RED CLAWED HAND (flexes & throws meteor!) =====
  const raiseY = -castCharge * 94 + throwProg * 48;
  const reachX = 68 - throwProg * 126;
  const rElbow: Pt = { x: sh.x + 42 - throwProg * 58, y: sh.y + 8 + raiseY * 0.65 };
  const rHand: Pt = { x: sh.x + reachX, y: sh.y + 24 + raiseY };
  drawArticulatedLeg(ctx, { x: sh.x + 22, y: sh.y + 8 }, rElbow, rHand, 7.6, {
    color: '#2d0f0d',
    wrapColor: '#d94828',
    wrapStart: 0.38,
  });
  // Four tapered flexing ember claws!
  ctx.save();
  ctx.translate(rHand.x, rHand.y);
  ctx.strokeStyle = '#ff5a26';
  ctx.lineCap = 'round';
  [-0.55, -0.18, 0.18, 0.55].forEach((ang, idx) => {
    const flex = Math.sin(time * 7.5 + idx) * 0.14 + castCharge * 0.32;
    ctx.lineWidth = 3.2 - idx * 0.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(
      Math.cos(ang - 1.1) * 12,
      Math.sin(ang - 1.1) * 12,
      Math.cos(ang - 1.15 + flex) * 24,
      Math.sin(ang - 1.15 + flex) * 24
    );
    ctx.stroke();
  });

  if (castCharge > 0.04) {
    const orbR = 14 + castCharge * 46;
    ctx.shadowColor = '#ff5a24';
    ctx.shadowBlur = 48;
    const og = ctx.createRadialGradient(0, -18, 3, 0, -18, orbR);
    og.addColorStop(0, '#fffce0');
    og.addColorStop(0.32, '#ffb838');
    og.addColorStop(0.68, '#ff481a');
    og.addColorStop(1, 'rgba(140, 18, 8, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(0, -18, orbR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ===== CRISP HAND-INKED SKULL HEAD + SIGIL + ROARING SIDE FLAME =====
  ctx.save();
  ctx.translate(sh.x, sh.y - 34);

  // Roaring animated side skull flame (exact ashen_keeper.jpg placement!)
  const fl = Math.sin(time * 14) * 6;
  ctx.save();
  ctx.shadowColor = '#ff5a22';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ff5a22';
  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.quadraticCurveTo(46, -52 + fl, 24, -84 + fl * 0.7);
  ctx.quadraticCurveTo(8, -56, 2, -68 + fl * 0.4);
  ctx.quadraticCurveTo(-4, -46, -4, -22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.moveTo(8, -16);
  ctx.quadraticCurveTo(30, -44 + fl, 18, -62);
  ctx.quadraticCurveTo(6, -38, 2, -20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Smooth shaded bone skull (NO JPEG artifacts!)
  const skGrad = ctx.createRadialGradient(-8, -8, 4, 0, 0, 32);
  skGrad.addColorStop(0, '#f4eae0');
  skGrad.addColorStop(0.7, '#d9cbbd');
  skGrad.addColorStop(1, '#a69382');
  ctx.fillStyle = skGrad;
  ctx.strokeStyle = '#150e0c';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fine dark skull crack lines
  ctx.strokeStyle = 'rgba(42, 24, 20, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(14, -22);
  ctx.lineTo(10, -10);
  ctx.lineTo(16, -4);
  ctx.stroke();

  // Glowing crimson forehead flame sigil!
  ctx.save();
  ctx.shadowColor = '#ff3824';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#e63922';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(7, -12, 0, -4);
  ctx.quadraticCurveTo(-7, -12, 0, -24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Fierce dark-rimmed glowing red eyes
  ctx.fillStyle = '#1b0b0a';
  ctx.beginPath();
  ctx.ellipse(-10, 4, 8, 5.2, 0.25, 0, Math.PI * 2);
  ctx.ellipse(10, 4, 8, 5.2, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = '#ff3824';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#ff4224';
  ctx.beginPath();
  ctx.ellipse(-10, 4, 5.2, 3.3, 0.25, 0, Math.PI * 2);
  ctx.ellipse(10, 4, 5.2, 3.3, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Stern downturned mouth line
  ctx.strokeStyle = '#241412';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-7, 16);
  ctx.quadraticCurveTo(0, 12, 7, 16);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/**
 * HYBRID LIVING DEMON RENDERER!
 * Mounts each spotless EXACT upper-body GitHub sprite (demon_*_upper.webp) directly onto
 * LIVE articulated two-bone walking, running, knee-bending, foot-planting legs!
 * - ZERO frozen legs!
 * - ZERO faint white floor smears!
 * - 100% EXACT original GitHub artwork for every skull, armor, rib, weapon, shield, bow & mace!
 */
export function renderWalkingDemon(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  type: DemonUnitType;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: DemonPoseKind;
  poseProg: number;
  time: number;
  walkPhase?: number; // live leg cycle phase!
  alpha?: number;
  telegraph?: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM';
  flash?: number;
  recoil?: number;
  deathProg?: number;
}): void {
  const {
    ctx,
    sprites,
    type,
    x,
    y,
    facing,
    pose,
    poseProg,
    time,
    walkPhase,
    alpha = 1,
    telegraph = '',
    flash = 0,
    recoil = 0,
    deathProg = 0,
  } = opts;

  const isScout = type === 'scout' || type === 'alpha_scout';
  const isSpearman = type === 'spearman';
  const isArcher = type === 'archer';
  const isGuard = type === 'guard';
  const isAlpha = type === 'alpha_scout';

  const img = isSpearman
    ? sprites.spearmanUpper
    : isArcher
    ? sprites.archerUpper
    : isGuard
    ? sprites.guardUpper
    : sprites.scoutUpper;

  // Height of the whole standing demon (legs + upper body!)
  const totalH = isGuard ? 236 : isSpearman ? 202 : isArcher ? 186 : isAlpha ? 178 : 164;
  const hipY = isGuard ? -64 : isSpearman ? -58 : isArcher ? -56 : -50;
  const legW = isGuard ? 8.8 : isSpearman ? 6.8 : 6.0;
  const upperH = isGuard ? 176 : isSpearman ? 156 : isArcher ? 136 : isAlpha ? 132 : 122;

  // Face direction of native artwork
  const spriteFace = isSpearman ? -facing : facing;

  const isMoving = pose === 'run';
  const phase = walkPhase ?? time * (isScout ? 14 : isGuard ? 7.2 : isArcher ? 12 : 9.8);
  const stride = isMoving ? Math.sin(phase) : pose === 'dodge' ? -0.9 : 0;
  const strideAmp = isScout ? 28 : isGuard ? 22 : isArcher ? 22 : 24;
  const liftF = isMoving ? Math.max(0, -Math.cos(phase)) * (isScout ? 20 : isGuard ? 13 : 15) : 0;
  const liftB = isMoving ? Math.max(0, Math.cos(phase)) * (isScout ? 20 : isGuard ? 13 : 15) : 0;
  const bob = isMoving ? -Math.abs(stride) * (isGuard ? 7 : 5.5) : Math.sin(time * 2.8 + x * 0.04) * -2;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Soft grounded contact shadow
  ctx.fillStyle = 'rgba(10, 6, 5, 0.54)';
  ctx.beginPath();
  ctx.ellipse(0, 3, (isGuard ? 46 : 34) * (pose === 'dead' ? 1.5 : 1), 9, 0, 0, Math.PI * 2);
  ctx.fill();

  let dy = 0;
  let rot = 0;
  let skewX = 0;
  let sy = 1;
  let sx = 1;

  if (pose === 'run') {
    skewX = (isScout ? 0.14 : isGuard ? 0.06 : 0.1) * facing;
  } else if (pose === 'windup' || pose === 'slam_windup') {
    const p = Math.min(1, poseProg);
    skewX = -0.22 * p * facing;
    sy = 1 + 0.07 * p;
    dy = pose === 'slam_windup' ? -16 * p : 0;
  } else if (pose === 'attack' || pose === 'slam_active') {
    skewX = (pose === 'slam_active' ? 0.28 : 0.22) * facing;
    sy = pose === 'slam_active' ? 0.88 : 0.94;
    sx = pose === 'slam_active' ? 1.1 : 1.06;
  } else if (pose === 'block') {
    skewX = -0.09 * facing;
    sy = 0.94;
  } else if (pose === 'dodge') {
    dy = -22 * Math.sin(poseProg * Math.PI);
    skewX = -0.3 * facing;
    sy = 0.9;
  } else if (pose === 'hurt' || pose === 'stagger') {
    skewX = -0.26 * facing;
    sy = 0.92;
  } else if (pose === 'dead') {
    const e = 1 - Math.pow(1 - Math.min(1, deathProg), 2.3);
    rot = e * 1.48 * -facing;
    dy = e * -14;
    sy = 1 - e * 0.12;
  }

  skewX += -recoil * 0.28 * facing;
  ctx.translate(0, dy);
  ctx.rotate(rot);

  // ===== 1. LIVE ARTICULATED BACK & FRONT LEGS (drawn in facing space!) =====
  ctx.save();
  ctx.scale(facing, 1);

  const hY = hipY + bob + (pose === 'attack' || pose === 'slam_active' ? 6 : pose === 'block' ? 6 : 0);
  const fKnee: Pt = { x: 10 + stride * strideAmp * 0.65, y: hY * 0.48 - liftF * 0.4 };
  const fFoot: Pt = { x: (isScout ? 16 : 14) + stride * strideAmp, y: pose === 'dead' ? -4 : -liftF };
  const bKnee: Pt = { x: -12 - stride * strideAmp * 0.65, y: hY * 0.48 - liftB * 0.4 };
  const bFoot: Pt = { x: (isScout ? -18 : -16) - stride * strideAmp, y: pose === 'dead' ? -5 : -liftB };

  const legOpts = isSpearman
    ? { bootColor: '#7c5d41' } // exact fur-trimmed boots!
    : isScout
    ? { wrapColor: '#705842', wrapStart: 0.42 } // agile shin wraps!
    : isArcher
    ? { flamingAnkle: true, time } // blazing flaming feet!
    : { ironCuff: true }; // heavy Guard spiked iron cuffs!

  drawArticulatedLeg(ctx, { x: -6, y: hY }, bKnee, bFoot, legW, legOpts);
  drawArticulatedLeg(ctx, { x: 6, y: hY }, fKnee, fFoot, legW, legOpts);
  ctx.restore();

  // ===== 2. EXACT SPOTLESS UPPER-BODY GITHUB SPRITE (mounted cleanly onto hip joint!) =====
  ctx.save();
  ctx.translate(0, bob);
  ctx.transform(1, 0, skewX, 1, 0, 0);
  ctx.scale(spriteFace * sx, sy);

  if (telegraph) {
    ctx.shadowColor =
      telegraph === 'THRUST' ? '#38bdf8' : telegraph === 'SLAM' ? '#ff3b24' : '#ff7b39';
    ctx.shadowBlur = 20;
  }
  if (flash > 0) {
    ctx.shadowColor = '#fff6cc';
    ctx.shadowBlur = 24;
  }

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * upperH;
    // Align waist/loincloth bottom seamlessly onto the animated hip joint!
    const anchorY = isSpearman ? hY + 62 : isGuard ? hY + 28 : isArcher ? hY + 24 : hY + 26;
    ctx.drawImage(img, -w * 0.5, anchorY - upperH, w, upperH);
  }

  if (isAlpha && pose !== 'dead') {
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(0, -totalH * 0.65, 8, 0, -totalH * 0.65, totalH * 0.42);
    ag.addColorStop(0, 'rgba(255, 86, 36, 0.25)');
    ag.addColorStop(1, 'rgba(255, 50, 10, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -totalH * 0.65, totalH * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();

  // Weapon slash smear & block glow
  if (pose === 'attack' || pose === 'slam_active') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.strokeStyle = pose === 'slam_active' ? '#ff7b39' : isSpearman ? '#7dd3fc' : '#f5d076';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.lineWidth = pose === 'slam_active' ? 14 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (pose === 'slam_active') ctx.arc(28, -88, 128, -1.3, 0.72);
    else if (isSpearman) {
      ctx.moveTo(28, -90);
      ctx.lineTo(156, -90);
    } else ctx.arc(22, -88, 92, -1.0, 0.55);
    ctx.stroke();
    ctx.restore();
  }

  if (pose === 'block') {
    ctx.save();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4.5;
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(x + facing * 38, y - totalH * 0.5, 42, -1.0, 1.0);
    ctx.stroke();
    ctx.restore();
  }

  if (flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(x, y - totalH * 0.54, 6, x, y - totalH * 0.54, totalH * 0.38);
    fg.addColorStop(0, `rgba(255, 245, 210, ${Math.min(0.65, flash * 4)})`);
    fg.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(x, y - totalH * 0.54, totalH * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

import { webglFire } from '../vfx/WebGLFireShader';

/** Massive supernatural molten meteoroid launched by The Ashen Keeper! */
export function drawMeteorFireball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  time: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tailLen = 290 + Math.sin(time * 28) * 34;
  const tailGrad = ctx.createLinearGradient(-tailLen, 0, 52, 0);
  tailGrad.addColorStop(0, 'rgba(32, 12, 8, 0)');
  tailGrad.addColorStop(0.28, 'rgba(210, 48, 18, 0.48)');
  tailGrad.addColorStop(0.68, 'rgba(255, 138, 36, 0.9)');
  tailGrad.addColorStop(1, 'rgba(255, 248, 200, 0.98)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(50, 0);
  ctx.quadraticCurveTo(-tailLen * 0.35, -60 + Math.sin(time * 24) * 12, -tailLen, -16);
  ctx.lineTo(-tailLen, 16);
  ctx.quadraticCurveTo(-tailLen * 0.35, 60 - Math.cos(time * 24) * 12, 50, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Layer turbulent WebGL2 volumetric flame plumes along the meteor body & wake
  webglFire.drawFirePlume(ctx, -20, 0, 96, 175, time, 0.35, 1.45, 3.1, -Math.PI * 0.5);
  webglFire.drawFirePlume(ctx, 18, 0, 72, 115, time + 0.5, 0.2, 1.65, 6.2, -Math.PI * 0.5);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 168, 0.6)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(8, 0, 78, -1.05, 1.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 140, 62, 0.36)';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(-6, 0, 98, -0.95, 0.95);
  ctx.stroke();
  ctx.restore();

  const bloom = ctx.createRadialGradient(0, 0, 12, 0, 0, 110);
  bloom.addColorStop(0, 'rgba(255, 252, 218, 0.96)');
  bloom.addColorStop(0.32, 'rgba(255, 132, 32, 0.9)');
  bloom.addColorStop(0.68, 'rgba(204, 38, 12, 0.48)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#2d1612';
  ctx.strokeStyle = '#ff9836';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  const pts = 11;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = 46 + ((i * 37) % 15) - 6;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#fff3b8';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-20, -16);
  ctx.lineTo(4, -2);
  ctx.lineTo(28, -14);
  ctx.moveTo(4, -2);
  ctx.lineTo(14, 24);
  ctx.moveTo(4, -2);
  ctx.lineTo(-24, 18);
  ctx.stroke();

  const heart = ctx.createRadialGradient(12, 0, 3, 10, 0, 30);
  heart.addColorStop(0, '#ffffff');
  heart.addColorStop(0.55, '#ffe07d');
  heart.addColorStop(1, 'rgba(255, 118, 28, 0)');
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(10, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Persistent cracked molten-lava crater left permanently after meteor impact */
export function drawMoltenCrater(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ageSeconds: number,
  time: number
): void {
  const cool = Math.min(1, ageSeconds / 24);
  const glow = 1 - cool * 0.58;

  ctx.save();
  ctx.translate(x, y);

  const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 165);
  halo.addColorStop(0, 'rgba(18, 10, 8, 0.96)');
  halo.addColorStop(0.58, 'rgba(28, 16, 12, 0.72)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, 2, 165, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1b110d';
  ctx.strokeStyle = '#3c2418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 2, 92, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const pulse = 0.85 + Math.sin(time * 3.8) * 0.15;
  const pool = ctx.createRadialGradient(0, 2, 4, 0, 2, 72);
  pool.addColorStop(0, `rgba(255, 224, 120, ${0.84 * glow * pulse})`);
  pool.addColorStop(0.42, `rgba(255, 92, 24, ${0.8 * glow * pulse})`);
  pool.addColorStop(0.75, `rgba(145, 28, 14, ${0.56 * glow})`);
  pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(0, 2, 72, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.strokeStyle = `rgba(255, 118, 36, ${0.92 * glow * pulse})`;
  ctx.shadowColor = '#ff5a1e';
  ctx.shadowBlur = 12 * glow;
  ctx.lineWidth = 2.8;
  const cracks = [
    [0, 2, -66, -6, -118, -14],
    [0, 2, -52, 10, -104, 22],
    [0, 2, 58, -8, 126, -16],
    [0, 2, 72, 8, 134, 18],
    [0, 2, -16, 16, -24, 28],
    [0, 2, 22, -14, 48, -24],
  ];
  cracks.forEach(([x0, y0, x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });
  ctx.restore();

  const heat = ctx.createRadialGradient(0, -18, 4, 0, -18, 98);
  heat.addColorStop(0, `rgba(255, 120, 42, ${0.28 * glow * pulse})`);
  heat.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = heat;
  ctx.beginPath();
  ctx.arc(0, -18, 98, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
