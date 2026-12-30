/**
 * Faithful 2D hand-inked stickman rigs for Chapter 1: The First Courtyard Battle.
 * Strictly matches reference sheets in charactersdesign/:
 * - demon_soldiers.jpg (Scout, Spearman, Archer, Guard)
 * - ashen_keeper.jpg (Demon I — background commander ONLY)
 * - recruit_A.png / recruit_a.webp (terracotta headscarf, slate apron, leather straps)
 * - recruit_B.png / recruit_b.webp (dark bandana, stubble, steel pauldrons, warhammer)
 * - assets/* storyboards (overlapping sun-emblem oval shields & formation spears)
 */

export type DemonUnitType = 'scout' | 'spearman' | 'archer' | 'guard' | 'alpha_scout';

export type DemonPoseKind =
  | 'idle'
  | 'run'
  | 'windup'
  | 'attack'
  | 'hurt'
  | 'stagger'
  | 'slam_windup'
  | 'slam_active'
  | 'aim';

function drawStickLimb(
  ctx: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  width: number,
  color = '#0b0b0f',
  wrapColor?: string
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.lineTo(cx, cy);
  ctx.stroke();

  if (wrapColor) {
    ctx.strokeStyle = wrapColor;
    ctx.lineWidth = width + 2;
    ctx.beginPath();
    ctx.moveTo(bx + (cx - bx) * 0.48, by + (cy - by) * 0.48);
    ctx.lineTo(bx + (cx - bx) * 0.88, by + (cy - by) * 0.88);
    ctx.stroke();
  }

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, width * 0.68, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Large oval wooden sun-emblem shield from the courtyard defense storyboards */
export function drawSunOvalShield(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale = 1,
  brace = 0,
  damaged = false
): void {
  ctx.save();
  ctx.translate(x + brace * 6, y);
  ctx.scale(scale, scale);

  if (brace > 0.4) {
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 12 * brace;
  }

  const rx = 25;
  const ry = 48;

  // Outer wooden rim
  ctx.fillStyle = damaged ? '#593722' : '#7a4b2b';
  ctx.strokeStyle = brace > 0.5 ? '#f5d076' : '#1b120c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Plank grain lines
  ctx.strokeStyle = 'rgba(26,15,9,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-10, -ry + 6);
  ctx.lineTo(-10, ry - 6);
  ctx.moveTo(10, -ry + 6);
  ctx.lineTo(10, ry - 6);
  ctx.stroke();

  // Brass/gold border band
  ctx.strokeStyle = '#c49746';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx - 4, ry - 5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Sun-emblem rays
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

  // Central iron boss
  ctx.fillStyle = '#f5d076';
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2d1c10';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (damaged) {
    ctx.strokeStyle = '#120b07';
    ctx.lineWidth = 2.6;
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
  x: number,
  y: number,
  angle: number,
  thrustOffset = 0,
  glint = false
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(thrustOffset, 0);

  if (glint) {
    ctx.shadowColor = '#f5d076';
    ctx.shadowBlur = 16;
  }

  // Wooden shaft
  ctx.fillStyle = '#6f4b2e';
  ctx.strokeStyle = '#18100a';
  ctx.lineWidth = 2;
  ctx.fillRect(-52, -3.5, 134, 7);
  ctx.strokeRect(-52, -3.5, 134, 7);

  // Iron collar
  ctx.fillStyle = '#5c6672';
  ctx.fillRect(78, -4.5, 10, 9);

  // Sharp leaf-shaped iron spearhead
  ctx.fillStyle = glint ? '#fff7d6' : '#cbd5e1';
  ctx.strokeStyle = '#141921';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, -5);
  ctx.lineTo(100, -8);
  ctx.lineTo(126, 0);
  ctx.lineTo(100, 8);
  ctx.lineTo(86, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/** Royal Defender / Recruit A / Recruit B stickman fighter */
export function renderAllySoldier(opts: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  facing: 1 | -1;
  variant: 'royal' | 'recruitA' | 'recruitB';
  time: number;
  stagger?: number; // 0..1 lean backwards
  walk?: boolean;
  spearMode?: boolean;
  spearThrust?: number; // 0..1
  shieldBrace?: number; // 0..1
  hammerSwing?: number; // 0..1 for Recruit B assist
  showShield?: boolean;
  alpha?: number;
  headImg?: HTMLImageElement | null;
  kneeling?: boolean;
}): void {
  const {
    ctx,
    x,
    y,
    facing,
    variant,
    time,
    stagger = 0,
    walk = false,
    spearMode = false,
    spearThrust = 0,
    shieldBrace = 0,
    hammerSwing = 0,
    showShield = true,
    alpha = 1,
    headImg = null,
    kneeling = false,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(facing, 1);

  const bob = walk ? Math.abs(Math.sin(time * 12)) * -5 : Math.sin(time * 2.5 + x * 0.05) * -1.8;
  const stride = walk ? Math.sin(time * 12) * 20 : 0;
  const leanX = -stagger * 18 + (spearThrust * 14);
  const hipY = kneeling ? -30 : -52 + bob;
  const shY = kneeling ? -78 : -106 + bob;

  // Back leg
  drawStickLimb(ctx, leanX * 0.3, hipY, -12 - stride * 0.5, kneeling ? -6 : -26, -20 - stride, 0, 7);

  // Spear behind/through arm when in wall formation
  if (spearMode) {
    drawFormationSpear(
      ctx,
      20 + leanX,
      -80 + bob,
      -0.02 + stagger * 0.25,
      spearThrust * 58,
      spearThrust > 0.25
    );
  }

  // Tunic / armor matching character sheets
  if (variant === 'recruitA') {
    // Terracotta under-tunic + slate-grey apron + leather shoulder straps
    ctx.fillStyle = '#a84f40';
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(leanX - 15, shY);
    ctx.lineTo(leanX + 15, shY);
    ctx.lineTo(leanX + 18, hipY + 20);
    ctx.lineTo(leanX - 18, hipY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8b94a3';
    ctx.beginPath();
    ctx.moveTo(leanX - 11, shY + 6);
    ctx.lineTo(leanX + 11, shY + 6);
    ctx.lineTo(leanX + 14, hipY + 16);
    ctx.lineTo(leanX - 14, hipY + 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brown leather shoulder straps
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(leanX - 9, shY);
    ctx.lineTo(leanX - 7, shY + 18);
    ctx.moveTo(leanX + 9, shY);
    ctx.lineTo(leanX + 7, shY + 18);
    ctx.stroke();
  } else if (variant === 'recruitB') {
    // Olive-brown padded armor + steel pauldrons
    ctx.fillStyle = '#6f6246';
    ctx.strokeStyle = '#181410';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(leanX - 18, shY);
    ctx.lineTo(leanX + 18, shY);
    ctx.lineTo(leanX + 20, hipY + 20);
    ctx.lineTo(leanX - 20, hipY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Steel shoulder pauldrons
    ctx.fillStyle = '#737d8c';
    ctx.beginPath();
    ctx.ellipse(leanX - 15, shY + 4, 11, 8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(leanX + 15, shY + 4, 11, 8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Royal defender muted brown-slate armor
    ctx.fillStyle = '#53473d';
    ctx.strokeStyle = '#181310';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(leanX - 15, shY);
    ctx.lineTo(leanX + 15, shY);
    ctx.lineTo(leanX + 18, hipY + 20);
    ctx.lineTo(leanX - 18, hipY + 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6a7280';
    ctx.fillRect(leanX - 15, shY, 30, 8);
    ctx.strokeRect(leanX - 15, shY, 30, 8);
  }

  // Front leg
  drawStickLimb(ctx, leanX * 0.3, hipY, 12 + stride * 0.5, kneeling ? -18 : -26, 18 + stride, 0, 7);

  // Head (use portrait cutout if available for Recruit A/B, else clean matching hand-inked head)
  ctx.save();
  ctx.translate(leanX + 2, shY - 12);
  ctx.rotate(-stagger * 0.25);

  if (variant === 'recruitA' && headImg && headImg.complete && headImg.naturalWidth > 0) {
    const th = 58;
    const tw = (headImg.naturalWidth / headImg.naturalHeight) * th;
    ctx.drawImage(headImg, -tw * 0.5, -th * 0.85, tw, th);
  } else if (variant === 'recruitB' && headImg && headImg.complete && headImg.naturalWidth > 0) {
    const th = 60;
    const tw = (headImg.naturalWidth / headImg.naturalHeight) * th;
    ctx.drawImage(headImg, -tw * 0.5, -th * 0.85, tw, th);
  } else {
    // Pale stickman head + Royal helmet / cloth wrap
    ctx.fillStyle = '#f5f0e6';
    ctx.strokeStyle = '#121010';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, -19, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#161414';
    ctx.beginPath();
    ctx.arc(5, -20, 2.3, 0, Math.PI * 2);
    ctx.arc(13, -20, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#161414';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(2, -25);
    ctx.lineTo(9, -24);
    ctx.moveTo(11, -24);
    ctx.lineTo(16, -25);
    ctx.moveTo(5, -11);
    ctx.lineTo(12, -12);
    ctx.stroke();

    if (variant === 'royal') {
      // Steel dome helmet with brim
      ctx.fillStyle = '#5c6470';
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -24, 21.5, Math.PI * 0.96, Math.PI * 0.08, false);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#484f59';
      ctx.fillRect(-23, -25, 46, 5);
      ctx.strokeRect(-23, -25, 46, 5);
    } else if (variant === 'recruitA') {
      // Terracotta wrapped headscarf fallback
      ctx.fillStyle = '#a84b36';
      ctx.beginPath();
      ctx.arc(0, -24, 21.5, Math.PI * 0.95, Math.PI * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Recruit B dark charcoal bandana fallback
      ctx.fillStyle = '#36322f';
      ctx.beginPath();
      ctx.arc(0, -24, 21.5, Math.PI * 0.95, Math.PI * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Recruit B heavy warhammer during scripted Guard assist!
  if (variant === 'recruitB' && !spearMode && hammerSwing > 0) {
    const a = -1.9 + hammerSwing * 2.35;
    drawStickLimb(ctx, leanX, shY + 6, leanX + 20, shY - 8 + hammerSwing * 24, leanX + 36, shY - 12 + hammerSwing * 38, 7.5);
    ctx.save();
    ctx.translate(leanX + 36, shY - 12 + hammerSwing * 38);
    ctx.rotate(a);
    ctx.fillStyle = '#6c492a';
    ctx.strokeStyle = '#18110b';
    ctx.lineWidth = 2;
    ctx.fillRect(-16, -4, 92, 8);
    ctx.strokeRect(-16, -4, 92, 8);
    ctx.fillStyle = '#758090';
    ctx.fillRect(62, -18, 24, 36);
    ctx.strokeRect(62, -18, 24, 36);
    ctx.restore();
  } else if (spearMode) {
    drawStickLimb(ctx, leanX, shY + 6, leanX + 16, shY + 24, leanX + 28 + spearThrust * 20, shY + 26, 6.8);
  } else {
    // Simple resting weapon arm
    drawStickLimb(ctx, leanX, shY + 6, leanX + 18, shY + 28, leanX + 26, shY + 42, 6.8);
  }

  // Large oval wooden sun-emblem shield on front
  if (showShield) {
    drawSunOvalShield(ctx, leanX + 20 + shieldBrace * 6, -66 + bob, 0.96, shieldBrace);
  }

  ctx.restore();
}

/**
 * Background Demon I — The Ashen Keeper (Strictly distant commander, NO health bar!)
 * Matches charactersdesign/ashen_keeper.jpg:
 * - Broken temple-wheel halo with hanging temple bells
 * - Pale round head, forehead flame sigil, flames bursting off right side
 * - Glowing red eyes, tattered ash-brown/crimson robe, clawed ember right hand
 * - Hanging burning iron lantern in left hand
 */
export function renderAshenKeeper(opts: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  scale?: number;
  time: number;
  castCharge?: number; // 0..1 when gathering fire in Scene 3
}): void {
  const { ctx, x, y, scale = 0.72, time, castCharge = 0 } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const hover = Math.sin(time * 2.1) * 3.5;
  ctx.translate(0, hover);

  // Subtle ominous dark-ember backdrop aura
  const auraR = 92 + castCharge * 110;
  const aura = ctx.createRadialGradient(0, -108, 8, 0, -108, auraR);
  aura.addColorStop(0, `rgba(255, 118, 42, ${0.34 + castCharge * 0.42})`);
  aura.addColorStop(0.55, `rgba(170, 32, 18, ${0.22 + castCharge * 0.2})`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -108, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Broken temple-wheel halo behind head
  ctx.save();
  ctx.translate(0, -138);
  ctx.strokeStyle = '#6f513c';
  ctx.lineWidth = 7;
  // Left & right wheel arcs (broken gap at top!)
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0.22, Math.PI * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 56, Math.PI * 1.05, Math.PI * 1.42);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 56, -Math.PI * 0.42, -0.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  // Radiating spikes
  ctx.strokeStyle = '#8b6346';
  ctx.lineWidth = 4.5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.38;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
    ctx.lineTo(Math.cos(a) * 72, Math.sin(a) * 72);
    ctx.stroke();
  }

  // Hanging temple bells swinging slightly on both sides
  [-54, 54].forEach((bx, i) => {
    const swing = Math.sin(time * 2.6 + i * 2) * 0.14;
    ctx.save();
    ctx.translate(bx, 18);
    ctx.rotate(swing);
    ctx.strokeStyle = '#473429';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.fillStyle = '#9a7148';
    ctx.beginPath();
    ctx.moveTo(-8, 40);
    ctx.quadraticCurveTo(-8, 22, 0, 22);
    ctx.quadraticCurveTo(8, 22, 8, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();

  // Tattered ash-brown & crimson robe body
  const sway = Math.sin(time * 3.1) * 7;
  ctx.fillStyle = '#2d2222';
  ctx.strokeStyle = '#0e090a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, -108);
  ctx.lineTo(24, -108);
  ctx.lineTo(38 + sway * 0.6, -24);
  ctx.lineTo(18, -34);
  ctx.lineTo(10, -4);
  ctx.lineTo(-4, -28);
  ctx.lineTo(-18, -8);
  ctx.lineTo(-34 + sway * 0.5, -30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crimson center cloth sash with glowing ember diamond sigil
  ctx.fillStyle = '#8e2d24';
  ctx.beginPath();
  ctx.moveTo(-10, -96);
  ctx.lineTo(10, -96);
  ctx.lineTo(14, -24);
  ctx.lineTo(0, -10);
  ctx.lineTo(-14, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.moveTo(0, -58);
  ctx.lineTo(6, -46);
  ctx.lineTo(0, -34);
  ctx.lineTo(-6, -46);
  ctx.closePath();
  ctx.fill();

  // Left arm holding hanging burning iron lantern
  const lanSwing = Math.sin(time * 2.8) * 6;
  drawStickLimb(ctx, -18, -104, -46, -86, -54, -64, 7, '#0d090a');
  ctx.save();
  ctx.translate(-54 + lanSwing, -62);
  ctx.strokeStyle = '#1f1612';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-lanSwing, -2);
  ctx.lineTo(0, 20);
  ctx.stroke();
  ctx.shadowColor = '#ff7b39';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ffb84d';
  ctx.fillRect(-10, 20, 20, 26);
  ctx.fillStyle = '#fff5c8';
  ctx.beginPath();
  ctx.arc(0, 34, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#241812';
  ctx.lineWidth = 3;
  ctx.strokeRect(-11, 20, 22, 26);
  ctx.restore();

  // Clawed ember-red right hand (raises high to summon the massive fireball in Scene 3!)
  const raiseY = -castCharge * 86;
  drawStickLimb(ctx, 18, -104, 48, -96 + raiseY * 0.65, 58, -76 + raiseY, 7, '#3d1512', '#d94828');
  ctx.save();
  ctx.translate(58, -76 + raiseY);
  if (castCharge > 0.05) {
    ctx.shadowColor = '#ff5a26';
    ctx.shadowBlur = 32;
    const orbR = 10 + castCharge * 38;
    const og = ctx.createRadialGradient(0, -14, 3, 0, -14, orbR);
    og.addColorStop(0, '#fff9d6');
    og.addColorStop(0.45, '#ff9836');
    og.addColorStop(1, 'rgba(220,38,18,0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(0, -14, orbR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Head with glowing forehead flame sigil & side head flame burst
  ctx.save();
  ctx.translate(0, -134);
  // Flame burst from upper-right side of skull
  const fl = Math.sin(time * 14) * 5;
  ctx.fillStyle = '#ff6a26';
  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.quadraticCurveTo(32, -46 + fl, 18, -68 + fl * 0.6);
  ctx.quadraticCurveTo(4, -44, -2, -26);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffe082';
  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.quadraticCurveTo(22, -38 + fl, 14, -52);
  ctx.quadraticCurveTo(6, -36, 2, -22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ebe1d3';
  ctx.strokeStyle = '#120c0c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Red forehead flame sigil
  ctx.fillStyle = '#ff4b2b';
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.lineTo(5, -10);
  ctx.lineTo(0, -5);
  ctx.lineTo(-5, -10);
  ctx.closePath();
  ctx.fill();

  // Glowing red eyes
  ctx.fillStyle = '#ff3824';
  ctx.shadowColor = '#ff3824';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(-9, 3, 6.5, 4, 0.25, 0, Math.PI * 2);
  ctx.ellipse(9, 3, 6.5, 4, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/** Draw all 4 Demon Soldier units faithfully matching charactersdesign/demon_soldiers.jpg */
export function renderDemonUnit(opts: {
  ctx: CanvasRenderingContext2D;
  type: DemonUnitType;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: DemonPoseKind;
  poseProg: number; // 0..1
  time: number;
  alpha?: number;
  telegraph?: '' | 'SLASH' | 'THRUST' | 'ARROW' | 'SLAM';
  flash?: number;
}): void {
  const {
    ctx,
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
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  const unitScale = type === 'guard' ? 1.24 : type === 'alpha_scout' ? 1.06 : 1.0;
  ctx.scale(facing * unitScale, unitScale);

  const bob =
    pose === 'run'
      ? Math.abs(Math.sin(time * 15)) * -6
      : Math.sin(time * 3.2 + x * 0.03) * -2;
  const stride = pose === 'run' ? Math.sin(time * 15) * 24 : 0;
  const lean =
    pose === 'windup' || pose === 'slam_windup'
      ? -12
      : pose === 'attack' || pose === 'slam_active'
      ? 22
      : pose === 'hurt' || pose === 'stagger'
      ? -22
      : 0;
  const hipY = -50 + bob + (pose === 'slam_active' ? 12 : 0);
  const shY = -104 + bob + (pose === 'slam_active' ? 16 : 0);

  if (telegraph) {
    ctx.shadowColor =
      telegraph === 'THRUST'
        ? '#38bdf8'
        : telegraph === 'SLAM'
        ? '#ff3b24'
        : '#ff7b39';
    ctx.shadowBlur = 18;
  }
  if (flash > 0) {
    ctx.shadowColor = '#fff4c2';
    ctx.shadowBlur = 24;
  }

  // ===== 01. DEMON SCOUT / ALPHA SCOUT =====
  if (type === 'scout' || type === 'alpha_scout') {
    const isAlpha = type === 'alpha_scout';
    // Whip tail with spade tip
    ctx.strokeStyle = '#121010';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-8 + lean * 0.4, hipY + 2);
    ctx.quadraticCurveTo(
      -42,
      hipY - 10 + Math.sin(time * 9) * 14,
      -52,
      hipY - 38 + Math.cos(time * 7) * 10
    );
    ctx.stroke();
    ctx.fillStyle = '#121010';
    ctx.beginPath();
    ctx.moveTo(-52, hipY - 38 + Math.cos(time * 7) * 10);
    ctx.lineTo(-62, hipY - 46 + Math.cos(time * 7) * 10);
    ctx.lineTo(-48, hipY - 50 + Math.cos(time * 7) * 10);
    ctx.closePath();
    ctx.fill();

    // Thin black stick legs
    drawStickLimb(ctx, lean * 0.4, hipY, -14 - stride * 0.5, -24, -22 - stride, 0, 5.5);
    drawStickLimb(ctx, lean * 0.4, hipY, 14 + stride * 0.5, -24, 20 + stride, 0, 5.5);

    // Pale ribcage torso
    ctx.fillStyle = '#e7e0d6';
    ctx.strokeStyle = '#151212';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lean - 11, shY + 6);
    ctx.lineTo(lean + 11, shY + 6);
    ctx.lineTo(lean * 0.5 + 8, hipY);
    ctx.lineTo(lean * 0.5 - 8, hipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ribs
    ctx.strokeStyle = '#3b332d';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 3; r++) {
      ctx.beginPath();
      ctx.moveTo(lean - 8, shY + 18 + r * 9);
      ctx.lineTo(lean + 8, shY + 18 + r * 9);
      ctx.stroke();
    }

    // Ragged brown loincloth
    ctx.fillStyle = isAlpha ? '#7a261f' : '#6c4f37';
    ctx.strokeStyle = '#18120c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lean * 0.4 - 14, hipY - 2);
    ctx.lineTo(lean * 0.4 + 14, hipY - 2);
    ctx.lineTo(lean * 0.4 + 18, hipY + 18);
    ctx.lineTo(lean * 0.4 + 4, hipY + 12);
    ctx.lineTo(lean * 0.4 - 8, hipY + 22);
    ctx.lineTo(lean * 0.4 - 16, hipY + 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Skull shoulder pauldron
    ctx.fillStyle = '#dcd4c6';
    ctx.beginPath();
    ctx.arc(lean - 10, shY + 6, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Optional alpha crimson neck rag
    if (isAlpha) {
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.moveTo(lean - 12, shY + 4);
      ctx.lineTo(lean + 12, shY + 4);
      ctx.lineTo(lean - 28 - Math.sin(time * 12) * 8, shY + 14);
      ctx.closePath();
      ctx.fill();
    }

    // Pale horned skull head
    ctx.save();
    ctx.translate(lean + 2, shY - 10);
    // Two small curved horns
    ctx.fillStyle = '#5c4b3c';
    ctx.strokeStyle = '#16110e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-14, -28);
    ctx.quadraticCurveTo(-24, -44, -12, -52);
    ctx.quadraticCurveTo(-8, -38, -6, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(14, -28);
    ctx.quadraticCurveTo(24, -44, 12, -52);
    ctx.quadraticCurveTo(8, -38, 6, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f2ede4';
    ctx.beginPath();
    ctx.arc(0, -18, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing slanted red eyes
    ctx.fillStyle = isAlpha ? '#ff5a26' : '#dc2626';
    ctx.beginPath();
    ctx.ellipse(-5, -18, 5, 3.6, 0.3, 0, Math.PI * 2);
    ctx.ellipse(9, -18, 5.5, 3.8, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Jagged grin
    ctx.strokeStyle = '#141010';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(-1, -5);
    ctx.lineTo(4, -8);
    ctx.lineTo(9, -5);
    ctx.lineTo(13, -8);
    ctx.stroke();
    ctx.restore();

    // Twin jagged bone daggers
    const slashAng = pose === 'windup' ? -2.0 : pose === 'attack' ? 0.35 : 0.72;
    const armX = pose === 'attack' ? 38 : pose === 'windup' ? -18 : 20;
    const armY = pose === 'attack' ? -84 : pose === 'windup' ? -120 : -76;
    drawStickLimb(ctx, lean, shY + 6, lean + armX * 0.5, armY - 6, lean + armX, armY, 5.5, '#0b0b0f', '#705842');
    ctx.save();
    ctx.translate(lean + armX, armY);
    ctx.rotate(slashAng);
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#121212';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(30, -5);
    ctx.lineTo(42, 0);
    ctx.lineTo(28, 5);
    ctx.lineTo(18, 2);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== 02. DEMON SPEARMAN =====
  if (type === 'spearman') {
    // Fur boots on black stick legs
    drawStickLimb(ctx, lean * 0.4, hipY, -14 - stride * 0.4, -26, -22 - stride, 0, 6.2, '#0b0b0f', '#7c5d41');
    drawStickLimb(ctx, lean * 0.4, hipY, 14 + stride * 0.4, -26, 22 + stride, 0, 6.2, '#0b0b0f', '#7c5d41');

    // Bronze/rusted iron chestplate
    ctx.fillStyle = '#6c4d3e';
    ctx.strokeStyle = '#17110d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lean - 16, shY + 2);
    ctx.lineTo(lean + 16, shY + 2);
    ctx.lineTo(lean * 0.5 + 14, hipY);
    ctx.lineTo(lean * 0.5 - 14, hipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson waist cloth & tattered loincloth
    ctx.fillStyle = '#8b2f24';
    ctx.fillRect(lean * 0.4 - 16, hipY - 5, 32, 11);
    ctx.strokeRect(lean * 0.4 - 16, hipY - 5, 32, 11);
    ctx.fillStyle = '#3f3530';
    ctx.beginPath();
    ctx.moveTo(lean * 0.4 - 14, hipY + 5);
    ctx.lineTo(lean * 0.4 + 14, hipY + 5);
    ctx.lineTo(lean * 0.4 + 18, hipY + 26);
    ctx.lineTo(lean * 0.4, hipY + 18);
    ctx.lineTo(lean * 0.4 - 18, hipY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Horned Viking helmet head
    ctx.save();
    ctx.translate(lean + 2, shY - 12);
    ctx.fillStyle = '#5c4b3c';
    ctx.strokeStyle = '#15100c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -28);
    ctx.quadraticCurveTo(-28, -46, -16, -54);
    ctx.quadraticCurveTo(-12, -38, -8, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, -28);
    ctx.quadraticCurveTo(28, -46, 16, -54);
    ctx.quadraticCurveTo(12, -38, 8, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f0ebe2';
    ctx.beginPath();
    ctx.arc(0, -18, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iron helmet dome + noseguard
    ctx.fillStyle = '#68717d';
    ctx.beginPath();
    ctx.arc(0, -21, 22, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-3, -22, 6, 15);
    ctx.strokeRect(-3, -22, 6, 15);

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(-9, -15, 4.5, 3, 0.2, 0, Math.PI * 2);
    ctx.ellipse(9, -15, 4.5, 3, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Long iron-tipped spear
    const spOff = pose === 'windup' ? -34 : pose === 'attack' ? 42 : 0;
    const spAng = pose === 'windup' ? -0.1 : pose === 'attack' ? 0.02 : 0.08;
    drawStickLimb(ctx, lean, shY + 6, lean + 14, shY + 26, lean + 26 + spOff * 0.4, shY + 26, 6);
    drawFormationSpear(ctx, lean + 24, shY + 26, spAng, spOff, telegraph === 'THRUST');

    // Round studded wooden shield on front
    ctx.save();
    ctx.translate(lean + 12, shY + 34);
    ctx.fillStyle = '#6b472b';
    ctx.strokeStyle = '#1d140c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa3af';
    ctx.beginPath();
    ctx.ellipse(2, 0, 5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== 03. DEMON ARCHER =====
  if (type === 'archer') {
    // Flaming feet glow
    const fl = Math.sin(time * 18) * 4;
    ctx.fillStyle = 'rgba(255, 118, 42, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-18 - stride * 0.5, -2, 10, 8 + fl * 0.4, 0, 0, Math.PI * 2);
    ctx.ellipse(18 + stride * 0.5, -2, 10, 8 - fl * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    drawStickLimb(ctx, lean * 0.4, hipY, -12 - stride * 0.4, -24, -18 - stride, 0, 5.5);
    drawStickLimb(ctx, lean * 0.4, hipY, 12 + stride * 0.4, -24, 18 + stride, 0, 5.5);

    // Quiver with flaming arrow fletching
    ctx.save();
    ctx.translate(lean - 18, shY + 6);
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

    // Tattered dark charcoal cloak
    const cloakSway = Math.sin(time * 4.5) * 8;
    ctx.fillStyle = '#25262b';
    ctx.strokeStyle = '#0e0f12';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lean - 16, shY);
    ctx.lineTo(lean + 15, shY);
    ctx.lineTo(lean + 16, hipY + 18);
    ctx.lineTo(lean - 4, hipY + 12);
    ctx.lineTo(lean - 28 - cloakSway, hipY + 26);
    ctx.lineTo(lean - 22, shY + 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hooded head + two blazing ember horns poking through!
    ctx.save();
    ctx.translate(lean + 2, shY - 12);
    // Glowing orange horns
    ctx.fillStyle = '#ff6a26';
    ctx.strokeStyle = '#5c1810';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-12, -30);
    ctx.quadraticCurveTo(-20, -48, -10, -56);
    ctx.quadraticCurveTo(-6, -40, -5, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(12, -30);
    ctx.quadraticCurveTo(20, -48, 10, -56);
    ctx.quadraticCurveTo(6, -40, 5, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dark hood
    ctx.fillStyle = '#29282d';
    ctx.strokeStyle = '#111014';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -18, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Pale face inside hood
    ctx.fillStyle = '#e7e0d6';
    ctx.beginPath();
    ctx.arc(4, -17, 15, 0, Math.PI * 2);
    ctx.fill();

    // Glowing golden-orange eyes
    ctx.fillStyle = '#ffb84d';
    ctx.shadowColor = '#ff7b39';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(0, -18, 4.5, 3, 0.25, 0, Math.PI * 2);
    ctx.ellipse(11, -18, 4.5, 3, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Curved bone bow + flaming arrow when aiming
    const bowAng = pose === 'aim' ? -0.35 + Math.sin(poseProg * Math.PI) * -0.18 : 0.15;
    drawStickLimb(ctx, lean, shY + 6, lean + 18, shY + 18, lean + 34, shY + 14, 5.5);
    ctx.save();
    ctx.translate(lean + 34, shY + 14);
    ctx.rotate(bowAng);
    ctx.strokeStyle = '#d4c3aa';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(-8, 0, 34, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.4;
    const pull = pose === 'aim' ? 12 + poseProg * 10 : 0;
    ctx.beginPath();
    ctx.moveTo(8, -30);
    ctx.lineTo(8 - pull, 0);
    ctx.lineTo(8, 30);
    ctx.stroke();

    if (pose === 'aim') {
      ctx.shadowColor = '#ff7b39';
      ctx.shadowBlur = 18;
      ctx.strokeStyle = '#ffd275';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(8 - pull, 0);
      ctx.lineTo(52, 0);
      ctx.stroke();
      ctx.fillStyle = '#fff5c8';
      ctx.beginPath();
      ctx.moveTo(46, -5);
      ctx.lineTo(62, 0);
      ctx.lineTo(46, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
    return;
  }

  // ===== 04. DEMON GUARD (Heavy Brute with Flaming Spiked Mace) =====
  drawStickLimb(ctx, lean * 0.4, hipY, -16 - stride * 0.4, -26, -24 - stride, 0, 8.2);
  drawStickLimb(ctx, lean * 0.4, hipY, 16 + stride * 0.4, -26, 24 + stride, 0, 8.2);

  // Broad bare pale ribcage torso + crossed leather chest straps
  ctx.fillStyle = '#e5ddd2';
  ctx.strokeStyle = '#151212';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(lean - 22, shY);
  ctx.lineTo(lean + 22, shY);
  ctx.lineTo(lean * 0.5 + 16, hipY);
  ctx.lineTo(lean * 0.5 - 16, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crossed leather straps + center ring
  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(lean - 18, shY + 2);
  ctx.lineTo(lean * 0.5 + 14, hipY - 2);
  ctx.moveTo(lean + 18, shY + 2);
  ctx.lineTo(lean * 0.5 - 14, hipY - 2);
  ctx.stroke();

  // Spiked iron shoulder pauldrons
  [-20, 20].forEach((pxOff) => {
    ctx.fillStyle = '#4e5560';
    ctx.strokeStyle = '#14151a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(lean + pxOff, shY + 6, 14, 10, pxOff < 0 ? -0.35 : 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Spikes
    ctx.fillStyle = '#8b94a3';
    ctx.beginPath();
    ctx.moveTo(lean + pxOff - 3, shY - 2);
    ctx.lineTo(lean + pxOff + (pxOff < 0 ? -8 : 8), shY - 14);
    ctx.lineTo(lean + pxOff + 5, shY - 2);
    ctx.closePath();
    ctx.fill();
  });

  // Crimson tattered loincloth + two skulls hanging on belt
  ctx.fillStyle = '#852e23';
  ctx.beginPath();
  ctx.moveTo(lean * 0.4 - 20, hipY - 2);
  ctx.lineTo(lean * 0.4 + 20, hipY - 2);
  ctx.lineTo(lean * 0.4 + 22, hipY + 26);
  ctx.lineTo(lean * 0.4 + 2, hipY + 18);
  ctx.lineTo(lean * 0.4 - 20, hipY + 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#e7dfd4';
  ctx.beginPath();
  ctx.arc(lean * 0.4 + 8, hipY + 4, 6.5, 0, Math.PI * 2);
  ctx.arc(lean * 0.4 + 18, hipY + 6, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy horned skull head
  ctx.save();
  ctx.translate(lean + 2, shY - 12);
  // Thick curved bull horns
  ctx.fillStyle = '#6c5a46';
  ctx.strokeStyle = '#18120e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-20, -24);
  ctx.quadraticCurveTo(-40, -34, -32, -56);
  ctx.quadraticCurveTo(-24, -40, -14, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, -24);
  ctx.quadraticCurveTo(40, -34, 32, -56);
  ctx.quadraticCurveTo(24, -40, 14, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f2ede4';
  ctx.beginPath();
  ctx.arc(0, -18, 25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fierce red eyes + fanged grimace
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.ellipse(-8, -19, 5.5, 3.8, 0.3, 0, Math.PI * 2);
  ctx.ellipse(9, -19, 5.5, 3.8, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#141010';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.lineTo(10, -6);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(-4, -10);
  ctx.lineTo(-2, -6);
  ctx.moveTo(5, -6);
  ctx.lineTo(7, -10);
  ctx.lineTo(9, -6);
  ctx.fill();
  ctx.restore();

  // Massive flaming spiked mace
  const maceAng =
    pose === 'slam_windup' || pose === 'windup'
      ? -1.85
      : pose === 'slam_active' || pose === 'attack'
      ? 0.62
      : -0.25;
  const handX = pose === 'slam_windup' ? -10 : pose === 'slam_active' ? 42 : 24;
  const handY = pose === 'slam_windup' ? shY - 38 : pose === 'slam_active' ? shY + 56 : shY + 28;
  drawStickLimb(ctx, lean, shY + 6, lean + handX * 0.5, handY - 8, lean + handX, handY, 7.5);
  ctx.save();
  ctx.translate(lean + handX, handY);
  ctx.rotate(maceAng);
  ctx.fillStyle = '#5c3c24';
  ctx.strokeStyle = '#16100b';
  ctx.lineWidth = 2.4;
  ctx.fillRect(-18, -5, 92, 10);
  ctx.strokeRect(-18, -5, 92, 10);

  // Flame around spiked iron ball
  ctx.shadowColor = '#ff5e24';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff7b39';
  ctx.beginPath();
  ctx.arc(82, -10 + Math.sin(time * 16) * 4, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4f5763';
  ctx.beginPath();
  ctx.arc(82, 0, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Iron spikes
  ctx.fillStyle = '#9aa3af';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(82 + Math.cos(a - 0.18) * 16, Math.sin(a - 0.18) * 16);
    ctx.lineTo(82 + Math.cos(a) * 28, Math.sin(a) * 28);
    ctx.lineTo(82 + Math.cos(a + 0.18) * 16, Math.sin(a + 0.18) * 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}
