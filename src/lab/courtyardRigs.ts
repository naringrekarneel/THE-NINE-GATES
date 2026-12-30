/**
 * Exact-asset 2D stickman rendering & VFX library for Chapter 1: The First Courtyard Battle.
 * Renders transparent WEBP cutouts extracted directly from the GitHub character-design sheets:
 * - ashen_keeper_front.webp / ashen_keeper_combat.webp (charactersdesign/ashen_keeper.jpg)
 * - recruit_a_sprite.webp (charactersdesign/recruit_A.png)
 * - recruit_b_sprite.webp (charactersdesign/recruit_B.png)
 * - demon_scout_sprite.webp, demon_spearman_sprite.webp, demon_archer_sprite.webp, demon_guard_sprite.webp
 *   (charactersdesign/demon_soldiers.jpg)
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
  ctx.lineTo(126, 0);
  ctx.lineTo(98, 8);
  ctx.lineTo(84, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/** Ordinary helmeted royal soldier (kept visually distinct from exact Recruit A & Recruit B sprites!) */
export function renderRoyalDefender(opts: {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  time: number;
  stagger?: number;
  spearThrust?: number;
  shieldBrace?: number;
  spearAngle?: number;
  showSpear?: boolean;
}): void {
  const {
    ctx,
    x,
    y,
    time,
    stagger = 0,
    spearThrust = 0,
    shieldBrace = 0,
    spearAngle = -0.02,
    showSpear = true,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(time * 2.5 + x * 0.04) * -1.4;
  const leanX = -stagger * 14 + spearThrust * 12;
  const hipY = -50 + bob;
  const shY = -102 + bob;

  // Back leg
  ctx.strokeStyle = '#0c0c10';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(leanX * 0.3, hipY);
  ctx.lineTo(-14, -24);
  ctx.lineTo(-22, 0);
  ctx.stroke();

  // Body armor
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

  // Steel chest strip
  ctx.fillStyle = '#6b7280';
  ctx.fillRect(leanX - 14, shY + 2, 28, 8);
  ctx.strokeRect(leanX - 14, shY + 2, 28, 8);

  // Front leg
  ctx.beginPath();
  ctx.moveTo(leanX * 0.3, hipY);
  ctx.lineTo(14, -24);
  ctx.lineTo(18, 0);
  ctx.stroke();

  // Helmeted head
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
  // Steel dome helm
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

  if (showSpear) {
    drawFormationSpear(ctx, leanX + 22, -74 + bob, spearAngle + stagger * 0.16, spearThrust * 52, spearThrust > 0.25);
  }
  drawSunOvalShield(ctx, leanX + 20 + shieldBrace * 6, -64 + bob, 0.94, shieldBrace);
  ctx.restore();
}

/**
 * Renders the EXACT extracted Recruit A or Recruit B character-design sprite!
 * Recruit A faces RIGHT natively; Recruit B faces RIGHT natively.
 */
export function renderExactAllySprite(opts: {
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
  tilt?: number;
  showShieldOverlay?: boolean;
  shieldBrace?: number;
  showSpearOverlay?: boolean;
  spearThrust?: number;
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
    tilt = 0,
    showShieldOverlay = false,
    shieldBrace = 0,
    showSpearOverlay = false,
    spearThrust = 0,
    alpha = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(12, 8, 6, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 3, height * 0.22, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const bob = walk ? Math.abs(Math.sin(time * 12)) * -7 : Math.sin(time * 2.6 + x * 0.05) * -1.8;
  const rock = walk ? Math.sin(time * 12) * 0.05 : -stagger * 0.14 + lunge * 0.16 + tilt;
  ctx.translate(-stagger * 12 + lunge * 16, bob);
  ctx.rotate(rock);
  ctx.scale(facing, 1);

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * height;
    ctx.drawImage(img, -w * 0.48, -height, w, height);
  }

  if (showSpearOverlay) {
    drawFormationSpear(ctx, 26, -74, -0.02 + stagger * 0.16, spearThrust * 56, spearThrust > 0.25);
  }
  if (showShieldOverlay) {
    drawSunOvalShield(ctx, 24 + shieldBrace * 6, -64, 0.94, shieldBrace);
  }

  ctx.restore();
}

/**
 * Renders the EXACT extracted Demon I — The Ashen Keeper (background commander ONLY, NO boss bar!)
 * Grounded ON the elevated fortress balcony/archway far behind his demon army.
 */
export function renderExactAshenKeeper(opts: {
  ctx: CanvasRenderingContext2D;
  sprites: CourtyardSprites;
  x: number;
  y: number;
  height?: number;
  time: number;
  castCharge?: number; // 0..1 gathering molten meteor energy!
}): void {
  const { ctx, sprites, x, y, height = 175, time, castCharge = 0 } = opts;
  const img = castCharge > 0.04 ? sprites.keeperCombat : sprites.keeperFront;

  ctx.save();
  ctx.translate(x, y);

  // Subtle ominous dark-ember backdrop glow behind him
  const auraR = 78 + castCharge * 120;
  const aura = ctx.createRadialGradient(0, -height * 0.56, 8, 0, -height * 0.56, auraR);
  aura.addColorStop(0, `rgba(255, 118, 36, ${0.28 + castCharge * 0.46})`);
  aura.addColorStop(0.55, `rgba(170, 32, 18, ${0.18 + castCharge * 0.25})`);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -height * 0.56, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Contact shadow right on the fortress balcony parapet
  ctx.fillStyle = 'rgba(10, 6, 8, 0.65)';
  ctx.beginPath();
  ctx.ellipse(0, 2, 34, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const sway = Math.sin(time * 2.1) * 2.5;
  ctx.translate(0, sway);

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * height;
    ctx.drawImage(img, -w * 0.5, -height, w, height);
  }

  // Flickering warm lantern glow around his hanging lantern
  const lanX = -32;
  const lanY = -height * 0.26;
  const lanG = ctx.createRadialGradient(lanX, lanY, 2, lanX, lanY, 28 + Math.sin(time * 11) * 5);
  lanG.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
  lanG.addColorStop(1, 'rgba(255, 92, 24, 0)');
  ctx.fillStyle = lanG;
  ctx.beginPath();
  ctx.arc(lanX, lanY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Gathering molten meteor orb above his raised clawed hand during Scene 3!
  if (castCharge > 0.04) {
    const ox = -height * 0.32;
    const oy = -height * 0.74;
    const r = 10 + castCharge * 44;
    ctx.save();
    ctx.shadowColor = '#ff5a24';
    ctx.shadowBlur = 42;
    const og = ctx.createRadialGradient(ox, oy, 3, ox, oy, r);
    og.addColorStop(0, '#fffce0');
    og.addColorStop(0.32, '#ffb838');
    og.addColorStop(0.68, '#ff481a');
    og.addColorStop(1, 'rgba(140, 18, 8, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();

    // Swirling molten energy arcs around gathering orb
    ctx.strokeStyle = `rgba(255, 232, 160, ${0.4 + castCharge * 0.55})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(ox, oy, r * 0.78, time * 7, time * 7 + Math.PI * 1.1);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders the EXACT extracted Demon Soldier sprite (Scout, Spearman, Archer, Guard, Alpha Scout)
 * with dynamic physics poses: windup lean, attack lunge, block guard glow, dodge crouch, stagger recoil,
 * realistic collapse/death pivot right where struck (never sliding off screen!).
 */
export function renderExactDemonSprite(opts: {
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
  deathProg?: number; // 0..1 collapse onto floor right where struck!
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

  // Authentic distinct heights matching unit mass & reference proportions!
  const baseH =
    type === 'guard'
      ? 228
      : type === 'spearman'
      ? 190
      : type === 'archer'
      ? 176
      : type === 'alpha_scout'
      ? 172
      : 158;

  // Note: extracted demon sprites naturally face RIGHT (+X) except spearman holds shield on right.
  // Flipping by `facing` aims them directly at Tether!
  const spriteFace = type === 'spearman' ? -facing : facing;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  // Contact shadow
  const shadowW = baseH * (pose === 'dead' ? 0.42 : 0.25);
  ctx.fillStyle = 'rgba(10, 6, 6, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 3, shadowW, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  let dy = 0;
  let rot = 0;
  let sx = 1;
  let sy = 1;

  if (pose === 'run') {
    dy = Math.abs(Math.sin(time * 15)) * -7;
    rot = Math.sin(time * 15) * 0.05 + 0.08 * facing;
  } else if (pose === 'windup' || pose === 'slam_windup') {
    rot = -0.18 * facing;
    sy = 1.07;
    sx = 0.94;
  } else if (pose === 'attack' || pose === 'slam_active') {
    rot = (pose === 'slam_active' ? 0.28 : 0.2) * facing;
    sx = 1.1;
    sy = pose === 'slam_active' ? 0.88 : 0.95;
  } else if (pose === 'block') {
    rot = -0.06 * facing;
    sx = 0.94;
    sy = 0.94;
  } else if (pose === 'dodge') {
    dy = -16 * Math.sin(poseProg * Math.PI);
    rot = -0.35 * facing;
    sy = 0.86;
  } else if (pose === 'hurt' || pose === 'stagger') {
    rot = -0.24 * facing;
    sy = 0.92;
  } else if (pose === 'dead') {
    // Collapse onto ground right at impact spot (heavier units fall with a slight delay then thud!)
    const ease = 1 - Math.pow(1 - Math.min(1, deathProg), 2);
    rot = ease * 1.46 * -facing;
    dy = ease * -14;
    sy = 1 - ease * 0.14;
  } else {
    dy = Math.sin(time * 2.8 + x * 0.04) * -2;
  }

  ctx.translate(0, dy);
  ctx.rotate(rot);
  ctx.scale(spriteFace * sx, sy);

  if (telegraph) {
    ctx.shadowColor =
      telegraph === 'THRUST'
        ? '#38bdf8'
        : telegraph === 'SLAM'
        ? '#ff3b24'
        : '#ff7b39';
    ctx.shadowBlur = 20;
  }
  if (flash > 0) {
    ctx.shadowColor = '#fff6cc';
    ctx.shadowBlur = 26;
  }

  if (img.complete && img.naturalWidth > 0) {
    const w = (img.naturalWidth / img.naturalHeight) * baseH;
    ctx.drawImage(img, -w * 0.5, -baseH, w, baseH);
  }

  // Alpha Scout subtle fiery aura rim to distinguish from regular Scout while keeping EXACT Scout sprite!
  if (type === 'alpha_scout' && pose !== 'dead') {
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(0, -baseH * 0.65, 10, 0, -baseH * 0.65, baseH * 0.45);
    ag.addColorStop(0, 'rgba(255, 86, 36, 0.25)');
    ag.addColorStop(1, 'rgba(255, 50, 10, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, -baseH * 0.65, baseH * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Enemy active Block shield/parry spark ring
  if (pose === 'block') {
    ctx.save();
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#60a5fa';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(x + facing * 36, y - baseH * 0.5, 36, -1.0, 1.0);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle hit flash tint
  if (flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const fg = ctx.createRadialGradient(x, y - baseH * 0.55, 6, x, y - baseH * 0.55, baseH * 0.42);
    fg.addColorStop(0, `rgba(255, 245, 210, ${Math.min(0.65, flash * 4)})`);
    fg.addColorStop(1, 'rgba(255, 180, 90, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(x, y - baseH * 0.55, baseH * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/**
 * Massive supernatural molten meteoroid launched by The Ashen Keeper!
 * Features dark jagged partially-molten rock crust, incandescent core, turbulent flame tail & pressure wave!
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

  // 1. Long dark smoke & turbulent flame tail stretching behind (+X or -X depending on angle)
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tailLen = 240 + Math.sin(time * 28) * 28;
  const tailGrad = ctx.createLinearGradient(-tailLen, 0, 48, 0);
  tailGrad.addColorStop(0, 'rgba(40, 14, 10, 0)');
  tailGrad.addColorStop(0.28, 'rgba(210, 48, 18, 0.42)');
  tailGrad.addColorStop(0.68, 'rgba(255, 138, 36, 0.85)');
  tailGrad.addColorStop(1, 'rgba(255, 248, 200, 0.96)');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.quadraticCurveTo(-tailLen * 0.35, -52 + Math.sin(time * 24) * 10, -tailLen, -14);
  ctx.lineTo(-tailLen, 14);
  ctx.quadraticCurveTo(-tailLen * 0.35, 52 - Math.cos(time * 24) * 10, 46, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. Visible supersonic pressure wave arcs around the leading edge
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 224, 168, 0.55)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(8, 0, 74, -1.05, 1.05);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 140, 62, 0.32)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(-6, 0, 92, -0.95, 0.95);
  ctx.stroke();
  ctx.restore();

  // 3. Intense outer molten bloom
  const bloom = ctx.createRadialGradient(0, 0, 10, 0, 0, 95);
  bloom.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
  bloom.addColorStop(0.32, 'rgba(255, 132, 32, 0.88)');
  bloom.addColorStop(0.68, 'rgba(204, 38, 12, 0.45)');
  bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 95, 0, Math.PI * 2);
  ctx.fill();

  // 4. Dark jagged partially-molten rock crust with glowing magma cracks
  ctx.fillStyle = '#2d1612';
  ctx.strokeStyle = '#ff9836';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  const pts = 11;
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const rr = 42 + ((i * 37) % 13) - 5;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing molten core fractures
  ctx.strokeStyle = '#fff3b8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, -14);
  ctx.lineTo(4, -2);
  ctx.lineTo(26, -12);
  ctx.moveTo(4, -2);
  ctx.lineTo(14, 22);
  ctx.moveTo(4, -2);
  ctx.lineTo(-22, 16);
  ctx.stroke();

  // Intense yellow-white heart
  const heart = ctx.createRadialGradient(12, 0, 3, 10, 0, 28);
  heart.addColorStop(0, '#ffffff');
  heart.addColorStop(0.55, '#ffe07d');
  heart.addColorStop(1, 'rgba(255, 118, 28, 0)');
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(10, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Persistent molten-lava scorch crater left after the Ashen Keeper's meteor impact!
 * Gradually cools from incandescent magma orange-yellow to dark smoldering embers, never disappearing!
 */
export function drawMoltenCrater(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ageSeconds: number,
  time: number
): void {
  const cool = Math.min(1, ageSeconds / 24); // cools smoothly over 24s, still glowing embers afterward!
  const glow = 1 - cool * 0.62;

  ctx.save();
  ctx.translate(x, y);

  // Outer blackened scorch halo
  const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 155);
  halo.addColorStop(0, 'rgba(18, 10, 8, 0.96)');
  halo.addColorStop(0.58, 'rgba(28, 16, 12, 0.72)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.ellipse(0, 2, 155, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sunken circular crater depression
  ctx.fillStyle = '#1b110d';
  ctx.strokeStyle = '#3c2418';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 2, 86, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing molten pool in center (pulses slightly like cooling magma)
  const pulse = 0.85 + Math.sin(time * 3.8) * 0.15;
  const pool = ctx.createRadialGradient(0, 2, 4, 0, 2, 68);
  pool.addColorStop(0, `rgba(255, 224, 120, ${0.82 * glow * pulse})`);
  pool.addColorStop(0.42, `rgba(255, 92, 24, ${0.78 * glow * pulse})`);
  pool.addColorStop(0.75, `rgba(145, 28, 14, ${0.55 * glow})`);
  pool.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(0, 2, 68, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jagged radial molten fissure cracks
  ctx.save();
  ctx.strokeStyle = `rgba(255, 118, 36, ${0.9 * glow * pulse})`;
  ctx.shadowColor = '#ff5a1e';
  ctx.shadowBlur = 12 * glow;
  ctx.lineWidth = 2.6;
  const cracks = [
    [0, 2, -62, -6, -110, -14],
    [0, 2, -48, 10, -96, 20],
    [0, 2, 54, -8, 118, -16],
    [0, 2, 68, 8, 126, 18],
    [0, 2, -16, 16, -24, 28],
    [0, 2, 22, -14, 46, -24],
  ];
  cracks.forEach(([x0, y0, x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  });
  ctx.restore();

  // Ambient rising heat shimmer glow above crater
  const heat = ctx.createRadialGradient(0, -18, 4, 0, -18, 95);
  heat.addColorStop(0, `rgba(255, 120, 42, ${0.26 * glow * pulse})`);
  heat.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = heat;
  ctx.beginPath();
  ctx.arc(0, -18, 95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
