/**
 * Full articulated 2D stickman skeletal rigs for Chapter 1: The First Courtyard Battle.
 * Architecture matches combatRig.ts & trainerRig.ts:
 * - Articulated hip -> knee -> foot & shoulder -> elbow -> hand bones
 * - Hand-socketed weapons aligned to arm rotation (never floating!)
 * - Exact GitHub character-sheet transparent HEAD cutouts (zero white paper pockets!)
 * - Distinct per-unit walk cycles, idle breathing, windups, lunges, blocks, dodges, staggers & death collapses!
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
  keeperHead: HTMLImageElement;
  recruitAHead: HTMLImageElement;
  recruitBHead: HTMLImageElement;
  scoutHead: HTMLImageElement;
  spearmanHead: HTMLImageElement;
  archerHead: HTMLImageElement;
  guardHead: HTMLImageElement;
}

export function loadCourtyardSprites(): CourtyardSprites {
  const mk = (src: string) => {
    const img = new Image();
    img.src = src;
    return img;
  };
  return {
    keeperHead: mk('./assets/sprites/ashen_keeper_head.webp'),
    recruitAHead: mk('./assets/sprites/recruit_a_head.webp'),
    recruitBHead: mk('./assets/sprites/recruit_b_head.webp'),
    scoutHead: mk('./assets/sprites/demon_scout_head.webp'),
    spearmanHead: mk('./assets/sprites/demon_spearman_head.webp'),
    archerHead: mk('./assets/sprites/demon_archer_head.webp'),
    guardHead: mk('./assets/sprites/demon_guard_head.webp'),
  };
}

interface Pt {
  x: number;
  y: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Two-bone hand-inked stickman limb with optional wrist/boot wrap & rim highlight */
function drawBoneLimb(
  ctx: CanvasRenderingContext2D,
  a: Pt,
  b: Pt,
  c: Pt,
  width: number,
  color = '#0d0c10',
  wrapColor?: string,
  wrapFrom = 0.56
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();

  // Subtle rim highlight so limbs read crisply against dark courtyard stone
  ctx.strokeStyle = 'rgba(255, 240, 220, 0.14)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(a.x - 1, a.y - 1);
  ctx.lineTo(b.x - 1, b.y - 1);
  ctx.stroke();

  if (wrapColor) {
    ctx.strokeStyle = wrapColor;
    ctx.lineWidth = width + 2.2;
    ctx.beginPath();
    ctx.moveTo(lerp(b.x, c.x, wrapFrom), lerp(b.y, c.y, wrapFrom));
    ctx.lineTo(lerp(b.x, c.x, 0.92), lerp(b.y, c.y, 0.92));
    ctx.stroke();
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(c.x, c.y, width * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draws an exact transparent head cutout centered neatly on the neck socket */
function drawHeadSocket(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  neck: Pt,
  targetH: number,
  angle: number,
  flipX = false
): void {
  ctx.save();
  ctx.translate(neck.x, neck.y);
  ctx.rotate(angle);
  if (flipX) ctx.scale(-1, 1);
  if (img && img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * targetH;
    ctx.drawImage(img, -w * 0.5, -targetH * 0.86, w, targetH);
  } else {
    ctx.fillStyle = '#f2ede4';
    ctx.strokeStyle = '#121010';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -targetH * 0.42, targetH * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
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
  ctx.fillRect(-40, -3.5, 120, 7);
  ctx.strokeRect(-40, -3.5, 120, 7);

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

/** Articulated Royal Defender / Recruit A / Recruit B using exact head cutouts & hand-socketed weapons */
export function renderAllyDefender(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  variant: 'royal' | 'recruitA' | 'recruitB';
  x: number;
  y: number;
  facing: 1 | -1;
  time: number;
  walk?: boolean;
  stagger?: number;
  spearMode?: boolean;
  spearThrust?: number;
  shieldBrace?: number;
  showShield?: boolean;
  hammerSwing?: number; // 0..1 for Recruit B scripted assist!
  kneeling?: boolean;
}): void {
  const {
    ctx,
    sprites,
    variant,
    x,
    y,
    facing,
    time,
    walk = false,
    stagger = 0,
    spearMode = false,
    spearThrust = 0,
    shieldBrace = 0,
    showShield = true,
    hammerSwing = 0,
    kneeling = false,
  } = opts;

  ctx.save();
  ctx.translate(x, y);

  // Contact shadow
  ctx.fillStyle = 'rgba(12, 8, 6, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 30, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(facing, 1);

  const stride = walk ? Math.sin(time * 12) : 0;
  const liftF = walk ? Math.max(0, -Math.cos(time * 12)) * 12 : 0;
  const liftB = walk ? Math.max(0, Math.cos(time * 12)) * 12 : 0;
  const bob = walk ? -Math.abs(stride) * 4.5 : Math.sin(time * 2.6 + x * 0.04) * -1.8;
  const leanX = -stagger * 15 + spearThrust * 13 + (walk ? 8 : 0);

  const hip: Pt = { x: leanX * 0.35, y: (kneeling ? -30 : -52) + bob };
  const sh: Pt = { x: leanX, y: (kneeling ? -78 : -106) + bob };

  const fKnee: Pt = { x: hip.x + 12 + stride * 18, y: kneeling ? -18 : -26 - liftF * 0.4 };
  const fFoot: Pt = { x: hip.x + 14 + stride * 26, y: kneeling ? 0 : -liftF };
  const bKnee: Pt = { x: hip.x - 12 - stride * 18, y: kneeling ? -6 : -26 - liftB * 0.4 };
  const bFoot: Pt = { x: hip.x - 18 - stride * 26, y: kneeling ? 0 : -liftB };

  // Back leg
  drawBoneLimb(ctx, hip, bKnee, bFoot, 7.2);

  // Back weapon arm + spear
  if (spearMode) {
    const spHand: Pt = { x: sh.x + 24 + spearThrust * 34, y: sh.y + 30 };
    drawBoneLimb(ctx, sh, { x: sh.x + 8, y: sh.y + 20 }, spHand, 6.8);
    drawFormationSpear(ctx, spHand.x, spHand.y, -0.02 + stagger * 0.16, 18, spearThrust > 0.25);
  }

  // Recruit B carries his round wooden shield slung on his back during non-wall scenes!
  if (variant === 'recruitB' && !spearMode) {
    ctx.save();
    ctx.translate(sh.x - 14, sh.y + 24);
    ctx.rotate(-0.2);
    ctx.fillStyle = '#6e472a';
    ctx.strokeStyle = '#1b120b';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Body armor matching exact reference sheets!
  if (variant === 'recruitA') {
    // Terracotta tunic + patched iron chestplate + brown belt + slate-blue lower cloth
    ctx.fillStyle = '#a84f40';
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sh.x - 15, sh.y);
    ctx.lineTo(sh.x + 15, sh.y);
    ctx.lineTo(hip.x + 17, hip.y + 18);
    ctx.lineTo(hip.x - 17, hip.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Slate-blue skirt hem
    ctx.fillStyle = '#536d8a';
    ctx.fillRect(hip.x - 15, hip.y + 6, 30, 14);
    ctx.strokeRect(hip.x - 15, hip.y + 6, 30, 14);

    // Patched iron breastplate
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(sh.x - 13, sh.y + 2);
    ctx.lineTo(sh.x + 13, sh.y + 2);
    ctx.lineTo(hip.x + 11, hip.y - 4);
    ctx.lineTo(hip.x - 11, hip.y - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brown leather waist sash
    ctx.fillStyle = '#7a4829';
    ctx.fillRect(hip.x - 16, hip.y - 5, 32, 9);
    ctx.strokeRect(hip.x - 16, hip.y - 5, 32, 9);
  } else if (variant === 'recruitB') {
    // Olive-brown quilted armor + steel pauldrons + tucked dagger
    ctx.fillStyle = '#706247';
    ctx.strokeStyle = '#17130f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sh.x - 19, sh.y);
    ctx.lineTo(sh.x + 19, sh.y);
    ctx.lineTo(hip.x + 21, hip.y + 22);
    ctx.lineTo(hip.x - 21, hip.y + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Vertical quilted armor seams
    ctx.strokeStyle = 'rgba(22,18,12,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sh.x - 7, sh.y + 4);
    ctx.lineTo(hip.x - 8, hip.y + 18);
    ctx.moveTo(sh.x + 7, sh.y + 4);
    ctx.lineTo(hip.x + 8, hip.y + 18);
    ctx.stroke();

    // Steel shoulder pauldrons
    ctx.fillStyle = '#7b8594';
    ctx.strokeStyle = '#171516';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(sh.x - 16, sh.y + 5, 11, 8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(sh.x + 16, sh.y + 5, 11, 8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Ordinary Royal Defender
    ctx.fillStyle = '#53473d';
    ctx.strokeStyle = '#181310';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sh.x - 15, sh.y);
    ctx.lineTo(sh.x + 15, sh.y);
    ctx.lineTo(hip.x + 18, hip.y + 18);
    ctx.lineTo(hip.x - 18, hip.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6c7480';
    ctx.fillRect(sh.x - 14, sh.y + 2, 28, 8);
    ctx.strokeRect(sh.x - 14, sh.y + 2, 28, 8);
  }

  // Front leg
  drawBoneLimb(ctx, hip, fKnee, fFoot, 7.2);

  // Neck + EXACT head cutout!
  drawBoneLimb(ctx, sh, { x: sh.x + 1, y: sh.y - 6 }, { x: sh.x + 2, y: sh.y - 12 }, 6.8);
  if (variant === 'recruitA') {
    drawHeadSocket(ctx, sprites.recruitAHead, { x: sh.x + 2, y: sh.y - 10 }, 62, -stagger * 0.22);
  } else if (variant === 'recruitB') {
    drawHeadSocket(ctx, sprites.recruitBHead, { x: sh.x + 2, y: sh.y - 10 }, 60, -stagger * 0.22);
  } else {
    // Ordinary steel-helmeted royal soldier head
    ctx.save();
    ctx.translate(sh.x + 2, sh.y - 10);
    ctx.fillStyle = '#f2ece0';
    ctx.strokeStyle = '#141111';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -19, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#161414';
    ctx.beginPath();
    ctx.arc(5, -20, 2.2, 0, Math.PI * 2);
    ctx.arc(12, -20, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#161414';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(5, -12);
    ctx.lineTo(12, -13);
    ctx.stroke();
    ctx.fillStyle = '#5a6370';
    ctx.beginPath();
    ctx.arc(0, -23, 20.5, Math.PI * 0.96, Math.PI * 0.08, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#434a54';
    ctx.fillRect(-22, -24, 44, 5);
    ctx.strokeRect(-22, -24, 44, 5);
    ctx.restore();
  }

  // Recruit B heavy warhammer attached directly to hand socket!
  if (variant === 'recruitB' && !spearMode) {
    const swingAng = hammerSwing > 0 ? lerp(-1.95, 0.55, hammerSwing) : -0.45;
    const hHand: Pt =
      hammerSwing > 0
        ? { x: sh.x + lerp(-12, 42, hammerSwing), y: sh.y + lerp(-18, 36, hammerSwing) }
        : { x: sh.x + 18, y: sh.y + 18 };
    drawBoneLimb(ctx, sh, { x: sh.x + 10, y: sh.y + 14 }, hHand, 7.2, '#0d0c10', '#5e6672', 0.45);
    ctx.save();
    ctx.translate(hHand.x, hHand.y);
    ctx.rotate(swingAng);
    ctx.fillStyle = '#6c492a';
    ctx.strokeStyle = '#18110b';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-22, -4.5, 96, 9);
    ctx.strokeRect(-22, -4.5, 96, 9);
    ctx.fillStyle = '#758090';
    ctx.fillRect(62, -20, 26, 40);
    ctx.strokeRect(62, -20, 26, 40);
    ctx.restore();
  } else {
    // Front shield arm
    drawBoneLimb(ctx, sh, { x: sh.x + 14, y: sh.y + 22 }, { x: sh.x + 24 + shieldBrace * 6, y: sh.y + 30 }, 6.8);
  }

  if (showShield) {
    drawSunOvalShield(ctx, sh.x + 20 + shieldBrace * 6, -64 + bob, 0.94, shieldBrace);
  }

  ctx.restore();
}

/**
 * MASSIVE, imposing, FULLY ARTICULATED Demon I — The Ashen Keeper!
 * - Broken temple-wheel halo rotating/breathing slowly
 * - Two independently swinging hanging temple bells
 * - Flowing torn ash-brown/crimson robes with glowing diamond sigil
 * - Animated head flames + exact ashen_keeper_head.webp
 * - Chained burning iron lantern swinging on real pendulum physics
 * - Elongated ember-red clawed right hand raising & flexing during meteor fireball cast!
 */
export function renderArticulatedAshenKeeper(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  x: number;
  y: number;
  scale?: number;
  time: number;
  castCharge?: number; // 0..1 gathering meteor energy
  throwProg?: number;  // 0..1 powerful throwing motion!
}): void {
  const { ctx, sprites, x, y, scale = 1.18, time, castCharge = 0, throwProg = 0 } = opts;

  ctx.save();
  ctx.translate(x, y);

  // Dark commanding aura behind him
  const auraR = 115 + castCharge * 155;
  const aura = ctx.createRadialGradient(0, -145 * scale, 12, 0, -145 * scale, auraR);
  aura.addColorStop(0, `rgba(255, 118, 36, ${0.32 + castCharge * 0.45})`);
  aura.addColorStop(0.55, `rgba(170, 32, 18, ${0.22 + castCharge * 0.25})`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -145 * scale, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Solid contact shadow on fortress balcony
  ctx.fillStyle = 'rgba(8, 5, 6, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 48 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(scale, scale);

  const bob = Math.sin(time * 2.1) * 4;
  const robeSway = Math.sin(time * 3.0) * 10 + castCharge * 8;
  const hip: Pt = { x: 0, y: -74 + bob };
  const sh: Pt = { x: -throwProg * 14, y: -152 + bob };

  // Legs (imposing wide stance behind robes)
  drawBoneLimb(ctx, hip, { x: -24, y: -38 + bob * 0.4 }, { x: -32, y: 0 }, 8.5, '#0b080a');
  drawBoneLimb(ctx, hip, { x: 24, y: -38 + bob * 0.4 }, { x: 32, y: 0 }, 8.5, '#0b080a');

  // ===== BROKEN TEMPLE-WHEEL HALO (slow ominous sway!) =====
  ctx.save();
  ctx.translate(sh.x, sh.y - 36);
  ctx.rotate(Math.sin(time * 1.1) * 0.045);

  ctx.strokeStyle = '#7c5a42';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0.22, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 68, Math.PI * 1.05, Math.PI * 1.44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 68, -Math.PI * 0.44, -0.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();

  // Outer spikes
  ctx.strokeStyle = '#9c7150';
  ctx.lineWidth = 5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.36;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 50, Math.sin(a) * 50);
    ctx.lineTo(Math.cos(a) * 86, Math.sin(a) * 86);
    ctx.stroke();
  }

  // Two independently swinging hanging temple bells!
  [-66, 66].forEach((bx, i) => {
    const bellSwing = Math.sin(time * 2.5 + i * 2.1) * 0.16;
    ctx.save();
    ctx.translate(bx, 18);
    ctx.rotate(bellSwing);
    ctx.strokeStyle = '#4f3a2c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 24);
    ctx.stroke();
    ctx.fillStyle = '#a87d52';
    ctx.strokeStyle = '#241810';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-9, 44);
    ctx.quadraticCurveTo(-9, 24, 0, 24);
    ctx.quadraticCurveTo(9, 24, 9, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();

  // ===== TORN BURNED ASH-BROWN & CRIMSON ROBES =====
  ctx.fillStyle = '#332524';
  ctx.strokeStyle = '#0e0809';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(sh.x - 28, sh.y - 2);
  ctx.lineTo(sh.x + 28, sh.y - 2);
  ctx.lineTo(hip.x + 48 + robeSway * 0.65, hip.y + 42);
  ctx.lineTo(hip.x + 20 + robeSway * 0.3, hip.y + 26);
  ctx.lineTo(hip.x + 12 + robeSway * 0.4, hip.y + 56);
  ctx.lineTo(hip.x - 4, hip.y + 30);
  ctx.lineTo(hip.x - 22 - robeSway * 0.25, hip.y + 52);
  ctx.lineTo(hip.x - 44 + robeSway * 0.4, hip.y + 36);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Torn crimson center tabard with glowing ember diamond sigil
  ctx.fillStyle = '#8e2d24';
  ctx.beginPath();
  ctx.moveTo(sh.x - 12, sh.y + 16);
  ctx.lineTo(sh.x + 12, sh.y + 16);
  ctx.lineTo(hip.x + 16 + robeSway * 0.35, hip.y + 32);
  ctx.lineTo(hip.x + robeSway * 0.35, hip.y + 48);
  ctx.lineTo(hip.x - 16 + robeSway * 0.35, hip.y + 32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(hip.x + robeSway * 0.22, hip.y + 6);
  ctx.lineTo(hip.x + 7 + robeSway * 0.22, hip.y + 20);
  ctx.lineTo(hip.x + robeSway * 0.22, hip.y + 32);
  ctx.lineTo(hip.x - 7 + robeSway * 0.22, hip.y + 20);
  ctx.closePath();
  ctx.fill();

  // Gold belt buckle ring
  ctx.fillStyle = '#a87d45';
  ctx.beginPath();
  ctx.arc(hip.x, hip.y - 2, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ===== LEFT ARM — CHAINED BURNING LANTERN (pendulum physics!) =====
  const lHand: Pt = { x: sh.x - 62, y: sh.y + 42 };
  drawBoneLimb(ctx, { x: sh.x - 22, y: sh.y + 6 }, { x: sh.x - 48, y: sh.y + 22 }, lHand, 7.5, '#0d090a');
  const lanSwing = Math.sin(time * 2.6) * 0.16 + castCharge * 0.12;
  ctx.save();
  ctx.translate(lHand.x, lHand.y);
  ctx.rotate(lanSwing);
  ctx.strokeStyle = '#33241c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 32);
  ctx.stroke();
  ctx.shadowColor = '#ff7b39';
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#ffae3d';
  ctx.fillRect(-13, 32, 26, 34);
  ctx.fillStyle = '#fff6d0';
  ctx.beginPath();
  ctx.arc(0, 50, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241812';
  ctx.lineWidth = 3.2;
  ctx.strokeRect(-14, 32, 28, 34);
  ctx.restore();

  // ===== RIGHT ARM — ELONGATED CLAWED EMBER HAND (raises & throws meteor!) =====
  const raiseY = -castCharge * 92 + throwProg * 48;
  const reachX = 68 - throwProg * 124; // Swings forward LEFT toward the courtyard wall on throw!
  const rElbow: Pt = { x: sh.x + 42 - throwProg * 58, y: sh.y + 6 + raiseY * 0.65 };
  const rHand: Pt = { x: sh.x + reachX, y: sh.y + 24 + raiseY };
  drawBoneLimb(ctx, { x: sh.x + 22, y: sh.y + 6 }, rElbow, rHand, 7.8, '#30100e', '#d94828', 0.42);
  // Three flexing elongated ember claws
  ctx.save();
  ctx.translate(rHand.x, rHand.y);
  ctx.strokeStyle = '#ff5a26';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  [-0.45, 0, 0.45].forEach((ang, idx) => {
    const flex = Math.sin(time * 8 + idx) * 0.14 + castCharge * 0.35;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(ang - 1.2 + flex) * 22, Math.sin(ang - 1.2 + flex) * 22);
    ctx.stroke();
  });
  // Gathering molten meteor orb directly above his raised claws!
  if (castCharge > 0.04) {
    const orbR = 12 + castCharge * 42;
    ctx.shadowColor = '#ff5a24';
    ctx.shadowBlur = 46;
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

  // ===== HEAD + ROARING SIDE SKULL FLAME =====
  ctx.save();
  ctx.translate(sh.x, sh.y - 34);
  // Dynamic blazing flame burst off upper-right side of skull
  const flk = Math.sin(time * 15) * 6;
  ctx.fillStyle = '#ff5a22';
  ctx.beginPath();
  ctx.moveTo(10, -18);
  ctx.quadraticCurveTo(42, -52 + flk, 22, -78 + flk * 0.6);
  ctx.quadraticCurveTo(2, -50, -4, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.moveTo(10, -16);
  ctx.quadraticCurveTo(26, -42 + flk, 16, -58);
  ctx.quadraticCurveTo(6, -38, 2, -22);
  ctx.closePath();
  ctx.fill();
  drawHeadSocket(ctx, sprites.keeperHead, { x: 0, y: 28 }, 64, 0);
  ctx.restore();

  ctx.restore();
}

/**
 * FULL ARTICULATED 2D SKELETAL DEMON UNIT!
 * - Zero paper cutouts, zero white pockets, 100% solid opaque!
 * - Distinct posture, walk stride, knee bending, foot planting, weapon hand-sockets & death collapses!
 */
export function renderArticulatedDemon(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  type: DemonUnitType;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: DemonPoseKind;
  poseProg: number;
  time: number;
  telegraph?: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM';
  flash?: number;
  deathProg?: number;
  alpha?: number;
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
    telegraph = '',
    flash = 0,
    deathProg = 0,
    alpha = 1,
  } = opts;

  const isScout = type === 'scout' || type === 'alpha_scout';
  const isAlpha = type === 'alpha_scout';
  const isGuard = type === 'guard';
  const isArcher = type === 'archer';
  const isSpearman = type === 'spearman';

  const scale = isGuard ? 1.24 : isAlpha ? 1.07 : 1.0;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Contact shadow planted cleanly on stone floor
  ctx.fillStyle = 'rgba(10, 6, 6, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 3, (isGuard ? 46 : 34) * (pose === 'dead' ? 1.5 : 1), 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(facing * scale, scale);

  // Distinct movement personality frequencies & stride heights!
  const freq = isScout ? 16 : isGuard ? 7.5 : isArcher ? 13 : 10.5;
  const strideAmp = isScout ? 28 : isGuard ? 22 : isArcher ? 22 : 24;
  const walkS = pose === 'run' ? Math.sin(time * freq) : 0;
  const liftF = pose === 'run' ? Math.max(0, -Math.cos(time * freq)) * (isScout ? 18 : 13) : 0;
  const liftB = pose === 'run' ? Math.max(0, Math.cos(time * freq)) * (isScout ? 18 : 13) : 0;
  const walkBob = pose === 'run' ? -Math.abs(walkS) * (isGuard ? 6.5 : 5) : Math.sin(time * 3 + x * 0.04) * -2;

  // Natural pose offsets
  let hipX = 0;
  let hipY = -50 + walkBob;
  let shX = isScout ? 12 : 2;
  let shY = (isScout ? -98 : -106) + walkBob;
  let bodyRot = 0;
  let headAng = 0;

  if (pose === 'windup' || pose === 'slam_windup') {
    shX -= 16;
    shY -= 4;
    headAng = -0.14;
  } else if (pose === 'attack' || pose === 'slam_active') {
    hipX += 10;
    shX += isSpearman ? 26 : 22;
    shY += pose === 'slam_active' ? 16 : 4;
    hipY += pose === 'slam_active' ? 10 : 0;
    headAng = 0.16;
  } else if (pose === 'block') {
    hipY += 6;
    shX -= 4;
    shY += 8;
  } else if (pose === 'dodge') {
    hipY += 12;
    shX -= 20;
    shY += 16;
    headAng = -0.22;
  } else if (pose === 'hurt' || pose === 'stagger') {
    hipX -= 8;
    shX -= 22;
    headAng = -0.28;
  } else if (pose === 'dead') {
    // Natural knee-buckle collapse onto the ground right at impact spot!
    const d = Math.min(1, deathProg);
    const e = 1 - Math.pow(1 - d, 2.2);
    bodyRot = -e * 1.48;
    hipY = lerp(-50, -14, e);
    shY = lerp(-104, -22, e);
    headAng = -e * 0.35;
  }

  ctx.rotate(bodyRot);

  if (telegraph) {
    ctx.shadowColor =
      telegraph === 'THRUST' ? '#38bdf8' : telegraph === 'SLAM' ? '#ff3b24' : '#ff7b39';
    ctx.shadowBlur = 16;
  }
  if (flash > 0) {
    ctx.shadowColor = '#fff6cc';
    ctx.shadowBlur = 24;
  }

  const hip: Pt = { x: hipX, y: hipY };
  const sh: Pt = { x: shX, y: shY };

  const fKnee: Pt = { x: hip.x + 12 + walkS * strideAmp * 0.72, y: hip.y + 24 - liftF * 0.45 };
  const fFoot: Pt = { x: hip.x + 18 + walkS * strideAmp, y: pose === 'dead' ? -4 : -liftF };
  const bKnee: Pt = { x: hip.x - 14 - walkS * strideAmp * 0.72, y: hip.y + 24 - liftB * 0.45 };
  const bFoot: Pt = { x: hip.x - 22 - walkS * strideAmp, y: pose === 'dead' ? -6 : -liftB };

  // ===== 01. DEMON SCOUT / ALPHA SCOUT =====
  if (isScout) {
    // Animated whip tail with spade tip
    const tSway = Math.sin(time * 10) * 14;
    ctx.strokeStyle = '#121010';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(hip.x - 8, hip.y + 2);
    ctx.quadraticCurveTo(hip.x - 42, hip.y - 8 + tSway, hip.x - 52, hip.y - 36 + tSway * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#121010';
    ctx.beginPath();
    ctx.moveTo(hip.x - 52, hip.y - 36 + tSway * 0.6);
    ctx.lineTo(hip.x - 62, hip.y - 44 + tSway * 0.6);
    ctx.lineTo(hip.x - 48, hip.y - 49 + tSway * 0.6);
    ctx.closePath();
    ctx.fill();

    // Back leg
    drawBoneLimb(ctx, hip, bKnee, bFoot, 5.8);

    // Back dagger arm
    const bHand: Pt = pose === 'windup' ? { x: sh.x - 24, y: sh.y - 16 } : pose === 'attack' ? { x: sh.x + 36, y: sh.y + 18 } : { x: sh.x - 16, y: sh.y + 34 };
    drawBoneLimb(ctx, sh, { x: lerp(sh.x, bHand.x, 0.5), y: lerp(sh.y, bHand.y, 0.5) - 6 }, bHand, 5.5, '#0d0c10', '#705842');
    // Hand-socketed back dagger
    ctx.save();
    ctx.translate(bHand.x, bHand.y);
    ctx.rotate(pose === 'attack' ? 0.25 : 2.1);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(28, -4.5);
    ctx.lineTo(40, 0);
    ctx.lineTo(24, 4.5);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pale ribcage torso
    ctx.fillStyle = '#eae2d6';
    ctx.strokeStyle = '#161212';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sh.x - 11, sh.y + 4);
    ctx.lineTo(sh.x + 11, sh.y + 4);
    ctx.lineTo(hip.x + 8, hip.y);
    ctx.lineTo(hip.x - 8, hip.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#3b332d';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(lerp(sh.x, hip.x, 0.28 + r * 0.18) - 8, lerp(sh.y, hip.y, 0.28 + r * 0.18));
      ctx.lineTo(lerp(sh.x, hip.x, 0.28 + r * 0.18) + 8, lerp(sh.y, hip.y, 0.28 + r * 0.18));
      ctx.stroke();
    }

    // Ragged loincloth (crimson for Alpha Scout!)
    ctx.fillStyle = isAlpha ? '#7f1d1d' : '#6c4f37';
    ctx.strokeStyle = '#18120c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hip.x - 14, hip.y - 2);
    ctx.lineTo(hip.x + 14, hip.y - 2);
    ctx.lineTo(hip.x + 18, hip.y + 20);
    ctx.lineTo(hip.x + 4, hip.y + 13);
    ctx.lineTo(hip.x - 8, hip.y + 22);
    ctx.lineTo(hip.x - 16, hip.y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Skull shoulder pauldron
    ctx.fillStyle = '#ddd5c7';
    ctx.beginPath();
    ctx.arc(sh.x - 10, sh.y + 6, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front leg
    drawBoneLimb(ctx, hip, fKnee, fFoot, 5.8);

    // Exact Scout head cutout!
    drawBoneLimb(ctx, sh, { x: sh.x + 1, y: sh.y - 5 }, { x: sh.x + 2, y: sh.y - 11 }, 5.5);
    drawHeadSocket(ctx, sprites.scoutHead, { x: sh.x + 2, y: sh.y - 8 }, 62, headAng);

    // Front dagger arm & hand-socketed jagged dagger
    const fHand: Pt =
      pose === 'windup'
        ? { x: sh.x - 18, y: sh.y - 18 }
        : pose === 'attack'
        ? { x: sh.x + 44, y: sh.y + 18 }
        : pose === 'block'
        ? { x: sh.x + 28, y: sh.y + 4 }
        : { x: sh.x + 22, y: sh.y + 24 };
    drawBoneLimb(ctx, sh, { x: lerp(sh.x, fHand.x, 0.5) + 4, y: lerp(sh.y, fHand.y, 0.5) }, fHand, 5.5, '#0d0c10', '#705842');
    ctx.save();
    ctx.translate(fHand.x, fHand.y);
    ctx.rotate(pose === 'windup' ? -2.0 : pose === 'attack' ? 0.15 : pose === 'block' ? -1.1 : 0.65);
    ctx.fillStyle = isAlpha ? '#ffd2a6' : '#cbd5e1';
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(32, -5.5);
    ctx.lineTo(44, 0);
    ctx.lineTo(28, 5);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== 02. DEMON SPEARMAN =====
  if (isSpearman) {
    drawBoneLimb(ctx, hip, bKnee, bFoot, 6.4, '#0d0c10', '#7c5d41', 0.48);

    // Bronze chestplate
    ctx.fillStyle = '#6c4d3e';
    ctx.strokeStyle = '#17110d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sh.x - 16, sh.y + 2);
    ctx.lineTo(sh.x + 16, sh.y + 2);
    ctx.lineTo(hip.x + 14, hip.y);
    ctx.lineTo(hip.x - 14, hip.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Spiked left shoulder pauldron
    ctx.fillStyle = '#5f463a';
    ctx.beginPath();
    ctx.ellipse(sh.x - 15, sh.y + 6, 11, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crimson waist cloth + dark tattered skirt
    ctx.fillStyle = '#8b2f24';
    ctx.fillRect(hip.x - 16, hip.y - 5, 32, 11);
    ctx.strokeRect(hip.x - 16, hip.y - 5, 32, 11);
    ctx.fillStyle = '#3f3530';
    ctx.beginPath();
    ctx.moveTo(hip.x - 14, hip.y + 5);
    ctx.lineTo(hip.x + 14, hip.y + 5);
    ctx.lineTo(hip.x + 18, hip.y + 26);
    ctx.lineTo(hip.x, hip.y + 18);
    ctx.lineTo(hip.x - 18, hip.y + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawBoneLimb(ctx, hip, fKnee, fFoot, 6.4, '#0d0c10', '#7c5d41', 0.48);

    // Exact horned Viking helmet head!
    drawBoneLimb(ctx, sh, { x: sh.x + 1, y: sh.y - 5 }, { x: sh.x + 2, y: sh.y - 11 }, 6.0);
    drawHeadSocket(ctx, sprites.spearmanHead, { x: sh.x + 2, y: sh.y - 7 }, 68, headAng);

    // Spear arm + hand-socketed iron-tipped spear!
    const spHand: Pt =
      pose === 'windup'
        ? { x: sh.x - 26, y: sh.y + 22 }
        : pose === 'attack'
        ? { x: sh.x + 48, y: sh.y + 22 }
        : { x: sh.x + 20, y: sh.y + 24 };
    drawBoneLimb(ctx, sh, { x: sh.x + 4, y: sh.y + 22 }, spHand, 6.2);
    drawFormationSpear(ctx, spHand.x, spHand.y, pose === 'windup' ? -0.1 : pose === 'attack' ? 0.0 : 0.08, pose === 'attack' ? 18 : 0, telegraph === 'THRUST');

    // Front studded round wooden shield
    const shieldX = pose === 'block' ? sh.x + 26 : sh.x + 14;
    ctx.save();
    ctx.translate(shieldX, sh.y + 34);
    ctx.fillStyle = '#6b472b';
    ctx.strokeStyle = pose === 'block' ? '#93c5fd' : '#1d140c';
    ctx.lineWidth = pose === 'block' ? 3.2 : 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa3af';
    ctx.beginPath();
    ctx.ellipse(2, 0, 5.5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== 03. DEMON ARCHER =====
  if (isArcher) {
    // Flaming feet glow
    const fl = Math.sin(time * 18) * 3;
    ctx.fillStyle = 'rgba(255, 118, 42, 0.78)';
    ctx.beginPath();
    ctx.ellipse(bFoot.x, bFoot.y - 2, 10, 7 + fl * 0.4, 0, 0, Math.PI * 2);
    ctx.ellipse(fFoot.x, fFoot.y - 2, 10, 7 - fl * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    drawBoneLimb(ctx, hip, bKnee, bFoot, 5.8);

    // Quiver with blazing arrow fletchings
    ctx.save();
    ctx.translate(sh.x - 16, sh.y + 8);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#4a3222';
    ctx.strokeStyle = '#16100c';
    ctx.lineWidth = 2;
    ctx.fillRect(-6, -24, 12, 34);
    ctx.strokeRect(-6, -24, 12, 34);
    ctx.fillStyle = '#ff9a3c';
    ctx.beginPath();
    ctx.arc(-2, -28, 6, 0, Math.PI * 2);
    ctx.arc(4, -30, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Tattered dark charcoal cloak swaying with movement
    const sway = Math.sin(time * 5.2) * 8;
    ctx.fillStyle = '#25262b';
    ctx.strokeStyle = '#0e0f12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sh.x - 16, sh.y);
    ctx.lineTo(sh.x + 15, sh.y);
    ctx.lineTo(hip.x + 16, hip.y + 18);
    ctx.lineTo(hip.x - 4, hip.y + 12);
    ctx.lineTo(hip.x - 30 - sway, hip.y + 28);
    ctx.lineTo(sh.x - 22, sh.y + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    drawBoneLimb(ctx, hip, fKnee, fFoot, 5.8);

    // Exact hooded ember-horned Archer head!
    drawBoneLimb(ctx, sh, { x: sh.x + 1, y: sh.y - 5 }, { x: sh.x + 2, y: sh.y - 11 }, 5.6);
    drawHeadSocket(ctx, sprites.archerHead, { x: sh.x + 2, y: sh.y - 6 }, 70, headAng);

    // Hand-socketed curved bone bow & drawing string!
    const bowHand: Pt = { x: sh.x + 36, y: sh.y + 16 };
    drawBoneLimb(ctx, sh, { x: sh.x + 18, y: sh.y + 18 }, bowHand, 5.6);
    const drawBack = pose === 'aim' ? 12 + poseProg * 14 : 0;
    drawBoneLimb(ctx, sh, { x: sh.x - 4, y: sh.y + 14 }, { x: sh.x + 10 - drawBack, y: sh.y + 16 }, 5.4);
    ctx.save();
    ctx.translate(bowHand.x, bowHand.y);
    ctx.strokeStyle = '#d4c3aa';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.arc(-8, 0, 34, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -30);
    ctx.lineTo(8 - drawBack, 0);
    ctx.lineTo(8, 30);
    ctx.stroke();
    if (pose === 'aim') {
      ctx.shadowColor = '#ff7b39';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ffd275';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(8 - drawBack, 0);
      ctx.lineTo(54, 0);
      ctx.stroke();
      ctx.fillStyle = '#fff5c8';
      ctx.beginPath();
      ctx.moveTo(46, -5);
      ctx.lineTo(64, 0);
      ctx.lineTo(46, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== 04. DEMON GUARD (Heavy Brute with Flaming Spiked Mace!) =====
  drawBoneLimb(ctx, hip, bKnee, bFoot, 8.6);

  // Broad bare pale ribcage torso + crossed leather straps
  ctx.fillStyle = '#e5ddd2';
  ctx.strokeStyle = '#151212';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(sh.x - 22, sh.y);
  ctx.lineTo(sh.x + 22, sh.y);
  ctx.lineTo(hip.x + 16, hip.y);
  ctx.lineTo(hip.x - 16, hip.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(sh.x - 18, sh.y + 2);
  ctx.lineTo(hip.x + 14, hip.y - 2);
  ctx.moveTo(sh.x + 18, sh.y + 2);
  ctx.lineTo(hip.x - 14, hip.y - 2);
  ctx.stroke();

  // Spiked iron shoulder pauldrons
  [-20, 20].forEach((pxOff) => {
    ctx.fillStyle = '#4e5560';
    ctx.strokeStyle = '#14151a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(sh.x + pxOff, sh.y + 6, 14, 10, pxOff < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa3af';
    ctx.beginPath();
    ctx.moveTo(sh.x + pxOff - 3, sh.y - 2);
    ctx.lineTo(sh.x + pxOff + (pxOff < 0 ? -8 : 8), sh.y - 14);
    ctx.lineTo(sh.x + pxOff + 5, sh.y - 2);
    ctx.closePath();
    ctx.fill();
  });

  // Crimson loincloth + two skulls on belt
  ctx.fillStyle = '#852e23';
  ctx.beginPath();
  ctx.moveTo(hip.x - 20, hip.y - 2);
  ctx.lineTo(hip.x + 20, hip.y - 2);
  ctx.lineTo(hip.x + 22, hip.y + 26);
  ctx.lineTo(hip.x + 2, hip.y + 18);
  ctx.lineTo(hip.x - 20, hip.y + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e7dfd4';
  ctx.beginPath();
  ctx.arc(hip.x + 8, hip.y + 4, 6.5, 0, Math.PI * 2);
  ctx.arc(hip.x + 18, hip.y + 6, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawBoneLimb(ctx, hip, fKnee, fFoot, 8.6);

  // Exact bull-horned Demon Guard head!
  drawBoneLimb(ctx, sh, { x: sh.x + 1, y: sh.y - 5 }, { x: sh.x + 2, y: sh.y - 11 }, 8.0);
  drawHeadSocket(ctx, sprites.guardHead, { x: sh.x + 2, y: sh.y - 5 }, 76, headAng);

  // Massive two-handed flaming spiked mace socketed strictly to hand bone!
  const mHand: Pt =
    pose === 'slam_windup' || pose === 'windup'
      ? { x: sh.x - 8, y: sh.y - 42 }
      : pose === 'slam_active' || pose === 'attack'
      ? { x: sh.x + 48, y: sh.y + 58 }
      : pose === 'block'
      ? { x: sh.x + 28, y: sh.y + 8 }
      : { x: sh.x + 26, y: sh.y + 28 };
  const maceAng =
    pose === 'slam_windup' || pose === 'windup'
      ? -1.85
      : pose === 'slam_active' || pose === 'attack'
      ? 0.62
      : pose === 'block'
      ? -1.25
      : -0.25;
  drawBoneLimb(ctx, sh, { x: lerp(sh.x, mHand.x, 0.5) + 4, y: lerp(sh.y, mHand.y, 0.5) - 6 }, mHand, 7.6);
  ctx.save();
  ctx.translate(mHand.x, mHand.y);
  ctx.rotate(maceAng);
  ctx.fillStyle = '#5c3c24';
  ctx.strokeStyle = '#16100b';
  ctx.lineWidth = 2.4;
  ctx.fillRect(-20, -5, 96, 10);
  ctx.strokeRect(-20, -5, 96, 10);
  ctx.shadowColor = '#ff5e24';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff7b39';
  ctx.beginPath();
  ctx.arc(84, -10 + Math.sin(time * 16) * 4, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4f5763';
  ctx.beginPath();
  ctx.arc(84, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9aa3af';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(84 + Math.cos(a - 0.18) * 16, Math.sin(a - 0.18) * 16);
    ctx.lineTo(84 + Math.cos(a) * 28, Math.sin(a) * 28);
    ctx.lineTo(84 + Math.cos(a + 0.18) * 16, Math.sin(a + 0.18) * 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Massive supernatural molten meteoroid launched by The Ashen Keeper!
 */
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

  // Turbulent multi-layer flame & smoke tail
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tailLen = 280 + Math.sin(time * 28) * 32;
  const tailGrad = ctx.createLinearGradient(-tailLen, 0, 52, 0);
  tailGrad.addColorStop(0, 'rgba(32, 12, 8, 0)');
  tailGrad.addColorStop(0.28, 'rgba(210, 48, 18, 0.48)');
  tailGrad.addColorStop(0.68, 'rgba(255, 138, 36, 0.88)');
  tailGrad.addColorStop(1, 'rgba(255, 248, 200, 0.98)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(50, 0);
  ctx.quadraticCurveTo(-tailLen * 0.35, -58 + Math.sin(time * 24) * 12, -tailLen, -16);
  ctx.lineTo(-tailLen, 16);
  ctx.quadraticCurveTo(-tailLen * 0.35, 58 - Math.cos(time * 24) * 12, 50, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Pressure shockwave arcs
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 168, 0.6)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(8, 0, 78, -1.05, 1.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 140, 62, 0.35)';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.arc(-6, 0, 98, -0.95, 0.95);
  ctx.stroke();
  ctx.restore();

  // Intense outer bloom
  const bloom = ctx.createRadialGradient(0, 0, 12, 0, 0, 108);
  bloom.addColorStop(0, 'rgba(255, 252, 218, 0.96)');
  bloom.addColorStop(0.32, 'rgba(255, 132, 32, 0.9)');
  bloom.addColorStop(0.68, 'rgba(204, 38, 12, 0.48)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.fill();

  // Dark jagged partially-molten rock crust with magma fissures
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
