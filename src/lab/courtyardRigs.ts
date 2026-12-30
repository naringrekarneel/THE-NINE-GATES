/**
 * Realistic illustrated-asset rendering & 2D physics transform system for Chapter 1: The First Courtyard Battle.
 * Uses spotless zero-pocket transparent WEBP sprites extracted directly from the GitHub character-design sheets:
 * - ashen_keeper_front.webp / ashen_keeper_combat.webp (charactersdesign/ashen_keeper.jpg)
 * - recruit_a_sprite.webp (charactersdesign/recruit_A.png)
 * - recruit_b_sprite.webp (charactersdesign/recruit_B.png)
 * - demon_scout_sprite.webp, demon_spearman_sprite.webp, demon_archer_sprite.webp, demon_guard_sprite.webp
 *   (charactersdesign/demon_soldiers.jpg)
 *
 * Brings every illustrated sprite to life with anchored foot-planted squash/stretch, physical shear/skew weight leaning,
 * spring-driven recoil, dynamic weapon smears, fiery glows, and gravity-driven collapses — zero flat cartoon shapes!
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
  keeperFront: HTMLImageElement;
  keeperCombat: HTMLImageElement;
  recruitA: HTMLImageElement;
  recruitB: HTMLImageElement;
  scout: HTMLImageElement;
  spearman: HTMLImageElement;
  archer: HTMLImageElement;
  guard: HTMLImageElement;
}

export function loadCourtyardSprites(): CourtyardSprites {
  const mk = (src: string) => {
    const img = new Image();
    img.src = src;
    return img;
  };
  return {
    keeperFront: mk('./assets/sprites/ashen_keeper_front.webp'),
    keeperCombat: mk('./assets/sprites/ashen_keeper_combat.webp'),
    recruitA: mk('./assets/sprites/recruit_a_sprite.webp'),
    recruitB: mk('./assets/sprites/recruit_b_sprite.webp'),
    scout: mk('./assets/sprites/demon_scout_sprite.webp'),
    spearman: mk('./assets/sprites/demon_spearman_sprite.webp'),
    archer: mk('./assets/sprites/demon_archer_sprite.webp'),
    guard: mk('./assets/sprites/demon_guard_sprite.webp'),
  };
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

  ctx.fillStyle = damaged ? '#4c2f1c' : '#7a4b2b';
  ctx.strokeStyle = brace > 0.45 ? '#f5d076' : '#1b120c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(26,15,9,0.45)';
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
  ctx.fillRect(-38, -3.5, 118, 7);
  ctx.strokeRect(-38, -3.5, 118, 7);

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

/** Ordinary helmeted royal defender for filler slots inside the formation wall */
export function renderRoyalDefender(opts: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  time: number;
  stagger?: number;
  spearThrust?: number;
  shieldBrace?: number;
}): void {
  const { ctx, x, y, time, stagger = 0, spearThrust = 0, shieldBrace = 0 } = opts;
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(time * 2.5 + x * 0.04) * -1.4;
  const leanX = -stagger * 14 + spearThrust * 12;
  const hipY = -50 + bob;
  const shY = -102 + bob;

  ctx.fillStyle = 'rgba(12, 8, 6, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 28, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0c0c10';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leanX * 0.3, hipY);
  ctx.lineTo(-14, -24);
  ctx.lineTo(-22, 0);
  ctx.stroke();

  ctx.fillStyle = '#4f443c';
  ctx.strokeStyle = '#16110d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(leanX - 15, shY);
  ctx.lineTo(leanX + 15, shY);
  ctx.lineTo(leanX + 18, hipY + 18);
  ctx.lineTo(leanX - 18, hipY + 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(leanX - 14, shY + 2, 28, 8);
  ctx.strokeRect(leanX - 14, shY + 2, 28, 8);

  ctx.beginPath();
  ctx.moveTo(leanX * 0.3, hipY);
  ctx.lineTo(14, -24);
  ctx.lineTo(18, 0);
  ctx.stroke();

  ctx.save();
  ctx.translate(leanX + 2, shY - 11);
  ctx.fillStyle = '#f2ece0';
  ctx.strokeStyle = '#141111';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -18, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#161414';
  ctx.beginPath();
  ctx.arc(5, -19, 2.2, 0, Math.PI * 2);
  ctx.arc(12, -19, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#161414';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(5, -11);
  ctx.lineTo(12, -12);
  ctx.stroke();
  ctx.fillStyle = '#5a6370';
  ctx.beginPath();
  ctx.arc(0, -22, 20.5, Math.PI * 0.96, Math.PI * 0.08, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#434a54';
  ctx.fillRect(-22, -23, 44, 5);
  ctx.strokeRect(-22, -23, 44, 5);
  ctx.restore();

  drawFormationSpear(ctx, leanX + 22, -74 + bob, -0.02 + stagger * 0.16, spearThrust * 52, spearThrust > 0.25);
  drawSunOvalShield(ctx, leanX + 20 + shieldBrace * 6, -64 + bob, 0.94, shieldBrace);
  ctx.restore();
}

/**
 * Renders the EXACT spotless illustrated Recruit A or Recruit B sprite with lively 2D physics transforms!
 * Uses grounded foot-planted squash/stretch, shear/skew leaning, spring recoil & breathing!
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

  // Soft grounded contact shadow
  ctx.fillStyle = 'rgba(10, 7, 5, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 3, height * 0.22, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const walkWave = walk ? Math.sin(time * 13) : 0;
  const breath = Math.sin(time * 2.8 + x * 0.03) * 0.018;
  const hopY = walk ? -Math.abs(walkWave) * 9 : 0;

  // Foot-planted physical shear/skew (lean torso forward while running/lunging, snap back on hit/recoil!)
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
 * Renders the REAL, MASSIVE, terrifying illustrated Demon I — The Ashen Keeper!
 * Uses spotless upscaled cutouts directly from charactersdesign/ashen_keeper.jpg (NO flat cartoon shapes!)
 * Enhanced with pulsing lantern light bloom, blazing magma aura, swirling cast vortex, breathing/skew physics & throw lunge!
 */
export function renderRealisticAshenKeeper(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  x: number;
  y: number;
  height?: number;
  time: number;
  castCharge?: number;
  throwProg?: number;
}): void {
  const { ctx, sprites, x, y, height = 318, time, castCharge = 0, throwProg = 0 } = opts;
  const img = castCharge > 0.04 || throwProg > 0.02 ? sprites.keeperCombat : sprites.keeperFront;

  ctx.save();
  ctx.translate(x, y);

  // Dark ominous burning aura pulsing behind him
  const auraR = height * 0.62 + castCharge * 145;
  const aura = ctx.createRadialGradient(0, -height * 0.56, 14, 0, -height * 0.56, auraR);
  aura.addColorStop(0, `rgba(255, 118, 36, ${0.32 + castCharge * 0.45})`);
  aura.addColorStop(0.48, `rgba(170, 32, 18, ${0.24 + castCharge * 0.26})`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -height * 0.56, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Solid grounded shadow on the fortress balcony parapet
  ctx.fillStyle = 'rgba(8, 4, 5, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 4, height * 0.24, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle living hover/breathing + menacing forward cast skew & throw lunge!
  const hover = Math.sin(time * 2.0) * 4.5;
  const breath = Math.sin(time * 2.4) * 0.02;
  const castSkew = -castCharge * 0.09 + throwProg * 0.2;
  ctx.translate(-throwProg * 28, hover - castCharge * 14);
  ctx.transform(1, 0, castSkew, 1, 0, 0);
  ctx.scale(1 - breath * 0.3, 1 + breath);

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * height;
    ctx.drawImage(img, -w * 0.5, -height, w, height);
  }

  // Flickering warm bloom synchronized onto his hanging iron lantern!
  const lanX = height * 0.22;
  const lanY = -height * 0.23;
  const lanR = 46 + Math.sin(time * 11) * 9;
  const lanG = ctx.createRadialGradient(lanX, lanY, 4, lanX, lanY, lanR);
  lanG.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
  lanG.addColorStop(0.45, 'rgba(255, 112, 32, 0.34)');
  lanG.addColorStop(1, 'rgba(255, 64, 18, 0)');
  ctx.fillStyle = lanG;
  ctx.beginPath();
  ctx.arc(lanX, lanY, lanR, 0, Math.PI * 2);
  ctx.fill();

  // Swirling molten meteor orb gathering above his clawed ember hand during Scene 3!
  if (castCharge > 0.04) {
    const ox = -height * 0.34;
    const oy = -height * 0.62;
    const r = 14 + castCharge * 54;
    ctx.save();
    ctx.shadowColor = '#ff5a24';
    ctx.shadowBlur = 50;
    const og = ctx.createRadialGradient(ox, oy, 4, ox, oy, r);
    og.addColorStop(0, '#fffce0');
    og.addColorStop(0.32, '#ffb838');
    og.addColorStop(0.68, '#ff481a');
    og.addColorStop(1, 'rgba(140, 18, 8, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();

    // Swirling magma energy arcs
    ctx.strokeStyle = `rgba(255, 232, 160, ${0.45 + castCharge * 0.5})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ox, oy, r * 0.82, time * 8, time * 8 + Math.PI * 1.15);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders the EXACT spotless illustrated Demon Soldier sprite (Scout, Spearman, Archer, Guard, Alpha Scout)
 * with rich foot-planted 2D physics: squash/stretch, shear/skew leaning, spring recoil, arcs, block glow & collapse!
 */
export function renderRealisticDemonSprite(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  type: DemonUnitType;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: DemonPoseKind;
  poseProg: number;
  time: number;
  alpha?: number;
  telegraph?: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM';
  flash?: number;
  recoil?: number; // spring-driven horizontal hit jolt (-1..1)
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
    alpha = 1,
    telegraph = '',
    flash = 0,
    recoil = 0,
    deathProg = 0,
  } = opts;

  const img =
    type === 'spearman'
      ? sprites.spearman
      : type === 'archer'
      ? sprites.archer
      : type === 'guard'
      ? sprites.guard
      : sprites.scout;

  const baseH =
    type === 'guard'
      ? 236
      : type === 'spearman'
      ? 196
      : type === 'archer'
      ? 184
      : type === 'alpha_scout'
      ? 176
      : 162;

  // Spearman natively holds spear on left side; flip so weapon always aims toward Tether!
  const spriteFace = type === 'spearman' ? -facing : facing;

  const isScout = type === 'scout' || type === 'alpha_scout';
  const isGuard = type === 'guard';
  const isArcher = type === 'archer';

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Soft grounded contact shadow
  const shadowW = baseH * (pose === 'dead' ? 0.44 : 0.24);
  ctx.fillStyle = 'rgba(10, 6, 5, 0.54)';
  ctx.beginPath();
  ctx.ellipse(0, 3, shadowW, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  let dy = 0;
  let rot = 0;
  let skewX = 0;
  let sx = 1;
  let sy = 1;

  const walkFreq = isScout ? 17 : isGuard ? 8 : isArcher ? 14 : 11;
  const walkS = pose === 'run' ? Math.sin(time * walkFreq) : 0;

  if (pose === 'run') {
    dy = -Math.abs(walkS) * (isScout ? 11 : isGuard ? 7.5 : 8);
    skewX = (isScout ? 0.2 : isGuard ? 0.08 : 0.14) * facing + walkS * 0.07;
    sy = 1 - Math.abs(walkS) * (isGuard ? 0.045 : 0.03);
    sx = 1 + Math.abs(walkS) * (isGuard ? 0.045 : 0.025);
  } else if (pose === 'windup' || pose === 'slam_windup') {
    const p = Math.min(1, poseProg);
    skewX = -0.22 * p * facing;
    sy = 1 + 0.08 * p;
    sx = 1 - 0.06 * p;
    dy = pose === 'slam_windup' ? -18 * p : 0;
  } else if (pose === 'attack' || pose === 'slam_active') {
    skewX = (pose === 'slam_active' ? 0.28 : 0.24) * facing;
    sy = pose === 'slam_active' ? 0.88 : 0.94;
    sx = pose === 'slam_active' ? 1.14 : 1.09;
    dy = pose === 'slam_active' ? 4 : -6;
  } else if (pose === 'block') {
    skewX = -0.1 * facing;
    sy = 0.94;
    sx = 1.05;
  } else if (pose === 'dodge') {
    dy = -22 * Math.sin(poseProg * Math.PI);
    skewX = -0.34 * facing;
    sy = 0.88;
    sx = 1.06;
  } else if (pose === 'hurt' || pose === 'stagger') {
    skewX = -0.26 * facing;
    sy = 0.92;
    sx = 1.08;
  } else if (pose === 'aim') {
    skewX = -0.06 * facing;
    sy = 0.99;
  } else if (pose === 'dead') {
    const e = 1 - Math.pow(1 - Math.min(1, deathProg), 2.3);
    rot = e * 1.48 * -facing;
    dy = e * -14;
    sy = 1 - e * 0.12;
  } else {
    const br = Math.sin(time * 2.8 + x * 0.04) * 0.022;
    sy = 1 + br;
    sx = 1 - br * 0.4;
  }

  // Layer dynamic spring hit-recoil skew on top of animation!
  skewX += -recoil * 0.3 * facing;
  sy -= Math.abs(recoil) * 0.06;

  ctx.translate(0, dy);
  ctx.rotate(rot);
  ctx.transform(1, 0, skewX, 1, 0, 0);
  ctx.scale(spriteFace * sx, sy);

  if (telegraph) {
    ctx.shadowColor =
      telegraph === 'THRUST' ? '#38bdf8' : telegraph === 'SLAM' ? '#ff3b24' : '#ff7b39';
    ctx.shadowBlur = 22;
  }
  if (flash > 0) {
    ctx.shadowColor = '#fff6cc';
    ctx.shadowBlur = 26;
  }

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * baseH;
    ctx.drawImage(img, -w * 0.5, -baseH, w, baseH);
  }

  // Alpha Scout subtle fiery ember aura to distinguish from regular Scout while preserving exact artwork!
  if (type === 'alpha_scout' && pose !== 'dead') {
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(0, -baseH * 0.58, 8, 0, -baseH * 0.58, baseH * 0.46);
    ag.addColorStop(0, 'rgba(255, 86, 36, 0.28)');
    ag.addColorStop(1, 'rgba(255, 50, 10, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -baseH * 0.58, baseH * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Dynamic weapon slash smear on active melee attacks!
  if (pose === 'attack' || pose === 'slam_active') {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);
    ctx.strokeStyle = pose === 'slam_active' ? '#ff7b39' : type === 'spearman' ? '#7dd3fc' : '#f5d076';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = 16;
    ctx.lineWidth = pose === 'slam_active' ? 14 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (pose === 'slam_active') ctx.arc(28, -88, 128, -1.3, 0.72);
    else if (type === 'spearman') {
      ctx.moveTo(28, -90);
      ctx.lineTo(156, -90);
    } else ctx.arc(22, -88, 92, -1.0, 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp glowing guard barrier when blocking!
  if (pose === 'block') {
    ctx.save();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4.5;
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(x + facing * 38, y - baseH * 0.5, 42, -1.0, 1.0);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp bright impact flash
  if (flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(x, y - baseH * 0.54, 6, x, y - baseH * 0.54, baseH * 0.4);
    fg.addColorStop(0, `rgba(255, 245, 210, ${Math.min(0.65, flash * 4)})`);
    fg.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(x, y - baseH * 0.54, baseH * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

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
