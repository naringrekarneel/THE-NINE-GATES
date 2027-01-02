/**
 * 2x HiDPI PAINTERLY MODULAR ARTWORK ATLAS
 * Matched directly to the established game style across charactersdesign/* and assets/* storyboards:
 * - Bold, confident #120c0a ink contours (2.4px - 3.0px)
 * - Crisp 2-tone cel-shaded highlights + crescent shadow planes
 * - Authentic stitched tears, hammered rivets, armor plate bevels, skulls & tattered fabrics
 */

export interface CachedPart {
  canvas: HTMLCanvasElement;
  logicalW: number;
  logicalH: number;
  anchorX: number;
  anchorY: number;
}

const ATLAS_CACHE = new Map<string, CachedPart>();
const HI_SCALE = 2;

export function getAtlasPart(
  key: string,
  logicalW: number,
  logicalH: number,
  anchorX: number,
  anchorY: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): CachedPart {
  const hit = ATLAS_CACHE.get(key);
  if (hit) return hit;

  const c = document.createElement('canvas');
  c.width = Math.ceil(logicalW * HI_SCALE);
  c.height = Math.ceil(logicalH * HI_SCALE);
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.scale(HI_SCALE, HI_SCALE);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    painter(ctx, logicalW, logicalH);
  }
  const part: CachedPart = { canvas: c, logicalW, logicalH, anchorX, anchorY };
  ATLAS_CACHE.set(key, part);
  return part;
}

export function drawCachedPart(
  ctx: CanvasRenderingContext2D,
  part: CachedPart,
  x: number,
  y: number,
  angle = 0,
  scaleX = 1,
  scaleY = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  if (angle !== 0) ctx.rotate(angle);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  ctx.drawImage(part.canvas, -part.anchorX, -part.anchorY, part.logicalW, part.logicalH);
  ctx.restore();
}

export function inkHatch(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step = 6,
  alpha = 0.14
): void {
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = `rgba(14, 8, 6, ${alpha})`;
  ctx.lineWidth = 1.0;
  for (let x = x0 - (y1 - y0); x < x1 + (y1 - y0); x += step) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (y1 - y0) * 0.45, y1);
    ctx.stroke();
  }
  ctx.restore();
}

export function traceOrganicHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  jawTaper = 0.85
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * 0.9, cy - ry, cx + rx * 1.04, cy - ry * 0.2, cx + rx * 0.95, cy + ry * 0.3);
  ctx.bezierCurveTo(cx + rx * jawTaper, cy + ry * 0.86, cx + rx * 0.38, cy + ry, cx, cy + ry * 1.02);
  ctx.bezierCurveTo(cx - rx * 0.38, cy + ry, cx - rx * jawTaper, cy + ry * 0.86, cx - rx * 0.95, cy + ry * 0.3);
  ctx.bezierCurveTo(cx - rx * 1.04, cy - ry * 0.2, cx - rx * 0.9, cy - ry, cx, cy - ry);
  ctx.closePath();
}

// ============================================================================
// HUMAN CAST & ROYAL SOLDIERS (MATCHING charactersdesign/* + assets/*)
// ============================================================================

export function getProtagonistChestPart(): CachedPart {
  return getAtlasPart('protagonist_chest_v3', 62, 86, 31, 43, (ctx) => {
    // Back sleeve tear cap
    ctx.fillStyle = '#9e4332';
    ctx.strokeStyle = '#140c09';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, 11);
    ctx.lineTo(5, 22);
    ctx.lineTo(13, 27);
    ctx.lineTo(18, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tattered jagged rust-red mortal tunic (exact protagonist.png silhouette!)
    const tunGrad = ctx.createLinearGradient(14, 10, 48, 72);
    tunGrad.addColorStop(0, '#c35b46');
    tunGrad.addColorStop(0.6, '#b04d3a');
    tunGrad.addColorStop(1, '#8c392a');
    ctx.fillStyle = tunGrad;
    ctx.beginPath();
    ctx.moveTo(15, 11);
    ctx.lineTo(25, 15);
    ctx.lineTo(29, 22); // torn V-notch collar
    ctx.lineTo(34, 14);
    ctx.lineTo(46, 11);
    ctx.lineTo(53, 23); // front ragged sleeve cap
    ctx.lineTo(47, 27);
    ctx.lineTo(49, 71);
    ctx.lineTo(40, 61);
    ctx.lineTo(33, 76);
    ctx.lineTo(26, 62);
    ctx.lineTo(19, 73);
    ctx.lineTo(12, 66);
    ctx.lineTo(15, 24);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(22, 8, 6, 0.24)';
    ctx.fillRect(10, 10, 13, 68);
    inkHatch(ctx, 10, 10, 26, 76, 6, 0.14);
    ctx.restore();
    ctx.stroke();

    // Draped slate-blue frayed sash/cloth across chest & waist
    const sashGrad = ctx.createLinearGradient(34, 11, 18, 70);
    sashGrad.addColorStop(0, '#62738c');
    sashGrad.addColorStop(0.65, '#4e5e75');
    sashGrad.addColorStop(1, '#394659');
    ctx.fillStyle = sashGrad;
    ctx.beginPath();
    ctx.moveTo(35, 11);
    ctx.lineTo(46, 11);
    ctx.lineTo(49, 68);
    ctx.lineTo(39, 60);
    ctx.lineTo(32, 74);
    ctx.lineTo(25, 61);
    ctx.lineTo(14, 59);
    ctx.quadraticCurveTo(24, 36, 35, 11);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(12, 18, 28, 0.28)';
    ctx.fillRect(12, 46, 38, 30);
    inkHatch(ctx, 14, 38, 48, 74, 6, 0.14);
    ctx.restore();
    ctx.stroke();

    // Crisp cloth folds, torn slits & hand-inked stitch marks
    ctx.strokeStyle = '#140c09';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(19, 27);
    ctx.lineTo(25, 30);
    ctx.moveTo(21, 25);
    ctx.lineTo(22, 31);
    ctx.moveTo(27, 41);
    ctx.quadraticCurveTo(36, 44, 44, 49);
    ctx.moveTo(22, 50);
    ctx.quadraticCurveTo(33, 52, 42, 57);
    ctx.stroke();
  });
}

export function getTrainerChestPart(): CachedPart {
  return getAtlasPart('trainer_chest_v3', 72, 96, 36, 48, (ctx) => {
    // Flowing dark charcoal back cape cloak (assets/ storyboards)
    ctx.fillStyle = '#1a222e';
    ctx.strokeStyle = '#0c0f15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(20, 14);
    ctx.lineTo(40, 14);
    ctx.lineTo(28, 86);
    ctx.lineTo(5, 81);
    ctx.quadraticCurveTo(12, 44, 20, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered deep slate-teal martial kimono-tunic
    const tunGrad = ctx.createLinearGradient(18, 12, 54, 84);
    tunGrad.addColorStop(0, '#36495c');
    tunGrad.addColorStop(0.6, '#283848');
    tunGrad.addColorStop(1, '#1d2936');
    ctx.fillStyle = tunGrad;
    ctx.beginPath();
    ctx.moveTo(20, 13);
    ctx.lineTo(52, 13);
    ctx.lineTo(57, 83);
    ctx.lineTo(40, 70);
    ctx.lineTo(35, 81);
    ctx.lineTo(17, 84);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.34)';
    ctx.fillRect(14, 12, 14, 74);
    inkHatch(ctx, 16, 12, 34, 84, 6, 0.14);
    ctx.restore();
    ctx.stroke();

    // Ornate geometric gold/tan border embroidery on lapel & skirt hem (trainer.png!)
    ctx.strokeStyle = '#cbb07c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(24, 16);
    ctx.lineTo(48, 69);
    ctx.moveTo(19, 79);
    ctx.lineTo(35, 76);
    ctx.moveTo(41, 66);
    ctx.lineTo(54, 77);
    ctx.stroke();
    ctx.fillStyle = '#cbb07c';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(22 + i * 4, 76.5 - i * 0.6, 2, 2);
    }

    // Wide wrapped shoulder shawl cowl
    const cowlGrad = ctx.createLinearGradient(10, 6, 62, 36);
    cowlGrad.addColorStop(0, '#324254');
    cowlGrad.addColorStop(1, '#202b38');
    ctx.fillStyle = cowlGrad;
    ctx.strokeStyle = '#0c0f15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(11, 16);
    ctx.quadraticCurveTo(36, 40, 61, 16);
    ctx.lineTo(53, 7);
    ctx.lineTo(19, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(10, 14, 22, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(17, 17);
    ctx.quadraticCurveTo(36, 31, 55, 16);
    ctx.stroke();

    // Patterned woven sash + twin curved belt daggers + tied scroll
    ctx.fillStyle = '#6c563f';
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 2.0;
    ctx.fillRect(19, 48, 34, 10);
    ctx.strokeRect(19, 48, 34, 10);
    // Zig-zag sash embroidery
    ctx.strokeStyle = '#cbb07c';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let sx = 22; sx <= 48; sx += 6) {
      ctx.moveTo(sx, 56);
      ctx.lineTo(sx + 3, 50);
      ctx.lineTo(sx + 6, 56);
    }
    ctx.stroke();

    // Twin tucked waist daggers (hilts + angled scabbard tip)
    ctx.fillStyle = '#6b472c';
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(31, 55);
    ctx.lineTo(20, 74);
    ctx.lineTo(16, 75);
    ctx.lineTo(26, 53);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa4b2';
    ctx.fillRect(31, 38, 4.5, 12);
    ctx.strokeRect(31, 38, 4.5, 12);
    ctx.fillRect(39, 39, 4.5, 11);
    ctx.strokeRect(39, 39, 4.5, 11);

    // Tied parchment scroll at hip
    ctx.fillStyle = '#dfc89a';
    ctx.beginPath();
    ctx.roundRect(10, 49, 20, 8, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, 49);
    ctx.lineTo(16, 57);
    ctx.moveTo(24, 49);
    ctx.lineTo(24, 57);
    ctx.stroke();
  });
}

export function getRecruitAChestPart(): CachedPart {
  return getAtlasPart('recruit_a_chest_v3', 62, 88, 31, 44, (ctx) => {
    // Sheathed curved side-sword protruding at hip (recruit_A.png!)
    ctx.save();
    ctx.translate(29, 54);
    ctx.rotate(-0.48);
    ctx.fillStyle = '#6b462b';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-26, -3.2);
    ctx.lineTo(20, -3.2);
    ctx.lineTo(20, 3.2);
    ctx.lineTo(-26, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9da6b3';
    ctx.fillRect(20, -7, 4, 14);
    ctx.strokeRect(20, -7, 4, 14);
    ctx.fillStyle = '#734f34';
    ctx.fillRect(24, -2.8, 10, 5.6);
    ctx.strokeRect(24, -2.8, 10, 5.6);
    ctx.restore();

    // Blue under-tunic hem with stitched repair patch
    ctx.fillStyle = '#4e647c';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(16, 57);
    ctx.lineTo(46, 57);
    ctx.lineTo(49, 77);
    ctx.lineTo(36, 73);
    ctx.lineTo(27, 78);
    ctx.lineTo(14, 75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#657d96';
    ctx.fillRect(34, 62, 8, 7);
    ctx.strokeRect(34, 62, 8, 7);

    // Tattered crimson waist cloth
    ctx.fillStyle = '#b64a37';
    ctx.beginPath();
    ctx.moveTo(16, 48);
    ctx.lineTo(46, 48);
    ctx.lineTo(48, 70);
    ctx.lineTo(38, 62);
    ctx.lineTo(30, 72);
    ctx.lineTo(22, 63);
    ctx.lineTo(14, 69);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel-shaded dented iron cuirass with metallic bevel & dents
    const armorGrad = ctx.createLinearGradient(16, 10, 46, 46);
    armorGrad.addColorStop(0, '#afb7c2');
    armorGrad.addColorStop(0.55, '#919aa6');
    armorGrad.addColorStop(1, '#68717d');
    ctx.fillStyle = armorGrad;
    ctx.beginPath();
    ctx.moveTo(16, 12);
    ctx.quadraticCurveTo(31, 8, 46, 12);
    ctx.lineTo(44, 46);
    ctx.quadraticCurveTo(31, 51, 18, 46);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(26, 32, 42, 0.32)';
    ctx.fillRect(15, 10, 12, 42);
    inkHatch(ctx, 16, 10, 30, 50, 5, 0.14);
    ctx.restore();
    ctx.stroke();

    // Brown leather repair patch w/ visible stitches
    ctx.fillStyle = '#8b573c';
    ctx.beginPath();
    ctx.roundRect(20, 29, 12, 10, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(22, 28);
    ctx.lineTo(22, 31);
    ctx.moveTo(29, 28);
    ctx.lineTo(29, 31);
    ctx.moveTo(31, 33);
    ctx.lineTo(34, 33);
    ctx.stroke();

    // Specular edge bevel & battle dent
    ctx.strokeStyle = 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(23, 16);
    ctx.quadraticCurveTo(32, 13, 40, 17);
    ctx.stroke();

    // Shoulder straps & leather waist belt
    ctx.fillStyle = '#85452e';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 1.9;
    ctx.fillRect(17, 8, 5.5, 11);
    ctx.strokeRect(17, 8, 5.5, 11);
    ctx.fillRect(39.5, 8, 5.5, 11);
    ctx.strokeRect(39.5, 8, 5.5, 11);

    ctx.fillStyle = '#734e30';
    ctx.fillRect(16, 45, 30, 7.5);
    ctx.strokeRect(16, 45, 30, 7.5);
    ctx.fillStyle = '#c4964c';
    ctx.fillRect(28, 46, 6, 5.5);
  });
}

export function getRecruitBChestPart(): CachedPart {
  return getAtlasPart('recruit_b_chest_v3', 76, 92, 38, 46, (ctx) => {
    // Broad quilted olive-tan split tasset skirt
    ctx.fillStyle = '#7a684a';
    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(18, 51);
    ctx.lineTo(58, 51);
    ctx.lineTo(64, 83);
    ctx.lineTo(41, 79);
    ctx.lineTo(38, 70);
    ctx.lineTo(35, 79);
    ctx.lineTo(12, 83);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
    ctx.fillRect(11, 50, 16, 36);
    inkHatch(ctx, 12, 50, 32, 84, 6, 0.14);
    ctx.restore();
    ctx.stroke();

    // Vertical quilting seams on tassets
    ctx.strokeStyle = 'rgba(20, 15, 10, 0.55)';
    ctx.lineWidth = 1.4;
    [22, 30, 46, 54].forEach((qx) => {
      ctx.beginPath();
      ctx.moveTo(qx, 53);
      ctx.lineTo(qx + (qx < 38 ? -2 : 2), 78);
      ctx.stroke();
    });

    // Wide sturdy olive-brown lamellar brigandine cuirass
    const brigGrad = ctx.createLinearGradient(16, 12, 60, 52);
    brigGrad.addColorStop(0, '#96825e');
    brigGrad.addColorStop(0.65, '#7e6b4c');
    brigGrad.addColorStop(1, '#5e4f37');
    ctx.fillStyle = brigGrad;
    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(16, 13);
    ctx.quadraticCurveTo(38, 7, 60, 13);
    ctx.lineTo(57, 51);
    ctx.quadraticCurveTo(38, 55, 19, 51);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
    ctx.fillRect(15, 10, 14, 46);
    inkHatch(ctx, 16, 10, 34, 54, 6, 0.14);
    ctx.restore();
    ctx.stroke();

    // Quilted vertical & horizontal brigandine lines
    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(38, 12);
    ctx.lineTo(38, 52);
    ctx.moveTo(29, 14);
    ctx.lineTo(29, 50);
    ctx.moveTo(47, 14);
    ctx.lineTo(47, 50);
    ctx.moveTo(20, 26);
    ctx.lineTo(56, 26);
    ctx.moveTo(20, 38);
    ctx.lineTo(56, 38);
    ctx.stroke();

    // Wrapped olive waist sash
    ctx.fillStyle = '#5c452d';
    ctx.fillRect(18, 48, 40, 9);
    ctx.strokeRect(18, 48, 40, 9);

    // Sheathed broadsword strapped diagonally across front hip (recruit_B.png!)
    ctx.save();
    ctx.translate(45, 56);
    ctx.rotate(0.75);
    ctx.fillStyle = '#6f4b32';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 2.0;
    ctx.fillRect(-10, -4, 38, 8);
    ctx.strokeRect(-10, -4, 38, 8);
    ctx.fillStyle = '#9aa3b0';
    ctx.fillRect(26, -3.5, 8, 7);
    ctx.strokeRect(26, -3.5, 8, 7);
    ctx.fillRect(-13, -9, 4, 18);
    ctx.strokeRect(-13, -9, 4, 18);
    ctx.fillStyle = '#5c4028';
    ctx.fillRect(-24, -3, 11, 6);
    ctx.strokeRect(-24, -3, 11, 6);
    ctx.restore();

    // Bold cel-shaded multi-plate riveted steel shoulder pauldrons
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(38 + side * 23, 17);
      ctx.rotate(side * 0.32);
      ctx.fillStyle = side < 0 ? '#76808e' : '#9aa4b2';
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14.5, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Lower lame ridge
      ctx.beginPath();
      ctx.arc(0, 2, 11.5, 0.25, Math.PI - 0.25);
      ctx.stroke();
      // Rivets
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(-5, -2.5, 1.7, 0, Math.PI * 2);
      ctx.arc(5, -2.5, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  });
}

export function getSoldierChestPart(): CachedPart {
  return getAtlasPart('soldier_chest_v3', 56, 84, 28, 42, (ctx) => {
    ctx.fillStyle = '#405369';
    ctx.strokeStyle = '#120e0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(13, 47);
    ctx.lineTo(43, 47);
    ctx.lineTo(46, 73);
    ctx.lineTo(10, 73);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#75624b';
    ctx.beginPath();
    ctx.moveTo(13, 12);
    ctx.lineTo(43, 12);
    ctx.lineTo(41, 47);
    ctx.lineTo(15, 47);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 14, 10, 0.3)';
    ctx.fillRect(12, 10, 11, 42);
    inkHatch(ctx, 13, 10, 28, 48, 6, 0.14);
    ctx.restore();
    ctx.stroke();

    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(15, 14);
    ctx.lineTo(38, 45);
    ctx.stroke();
    ctx.fillStyle = '#3f2a1c';
    ctx.strokeStyle = '#140f0b';
    ctx.lineWidth = 2.0;
    ctx.fillRect(13, 44, 30, 8);
    ctx.strokeRect(13, 44, 30, 8);
    ctx.fillStyle = '#c49746';
    ctx.fillRect(25, 45, 6, 6);

    ctx.fillStyle = '#8b95a2';
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(14, 17, 10, 7.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(42, 17, 10, 7.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

// ============================================================================
// DEMON ARMY UNITS (MATCHING demon_soldiers.jpg & assets/*)
// ============================================================================

export function getDemonScoutChestPart(): CachedPart {
  return getAtlasPart('demon_scout_chest_v3', 54, 80, 27, 40, (ctx) => {
    // Tattered fur-edged leather loincloth
    ctx.fillStyle = '#86664a';
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(14, 46);
    ctx.lineTo(40, 46);
    ctx.lineTo(43, 69);
    ctx.lineTo(33, 60);
    ctx.lineTo(26, 73);
    ctx.lineTo(18, 61);
    ctx.lineTo(11, 67);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 12, 8, 0.32)';
    ctx.fillRect(10, 45, 12, 28);
    inkHatch(ctx, 11, 45, 34, 74, 5, 0.16);
    ctx.restore();
    ctx.stroke();

    // Black spine silhouette + 4 curved bone-white ribs
    ctx.fillStyle = '#100b0c';
    ctx.fillRect(24, 12, 6, 35);
    for (let i = 0; i < 4; i++) {
      const y = 16 + i * 7.2;
      const rw = 13 - i * 1.6;
      ctx.fillStyle = '#ede4d6';
      ctx.strokeStyle = '#150e0a';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(27 - rw, y);
      ctx.quadraticCurveTo(27, y + 5.5, 27 + rw, y);
      ctx.quadraticCurveTo(27, y + 8.5, 27 - rw, y + 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Diagonal leather chest harness & horned animal skull shoulder pauldron
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(16, 15);
    ctx.lineTo(37, 45);
    ctx.stroke();
    ctx.strokeStyle = '#150e0a';
    ctx.lineWidth = 1.7;
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(14, 43, 26, 6);
    ctx.strokeRect(14, 43, 26, 6);

    ctx.save();
    ctx.translate(15, 15);
    ctx.fillStyle = '#e7ddd0';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 2.2;
    traceOrganicHead(ctx, 0, 0, 10, 9.2, 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#180f0c';
    ctx.beginPath();
    ctx.arc(-3.2, 1, 2.3, 0, Math.PI * 2);
    ctx.arc(3.2, 1, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7b604b';
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.quadraticCurveTo(-14, -14, -4, -18);
    ctx.lineTo(1, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

export function getDemonSpearmanChestPart(): CachedPart {
  return getAtlasPart('demon_spearman_chest_v3', 60, 86, 30, 43, (ctx) => {
    // Tattered crimson war-kilt
    ctx.fillStyle = '#a23528';
    ctx.strokeStyle = '#140b09';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(15, 48);
    ctx.lineTo(45, 48);
    ctx.lineTo(48, 77);
    ctx.lineTo(37, 66);
    ctx.lineTo(29, 80);
    ctx.lineTo(20, 67);
    ctx.lineTo(12, 75);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(24, 6, 5, 0.34)';
    ctx.fillRect(11, 47, 12, 34);
    inkHatch(ctx, 12, 47, 36, 80, 5, 0.16);
    ctx.restore();
    ctx.stroke();

    // Scarred dark bronze-iron breastplate
    const brGrad = ctx.createLinearGradient(14, 13, 46, 47);
    brGrad.addColorStop(0, '#8d6654');
    brGrad.addColorStop(0.6, '#714f41');
    brGrad.addColorStop(1, '#52382d');
    ctx.fillStyle = brGrad;
    ctx.beginPath();
    ctx.moveTo(14, 13);
    ctx.quadraticCurveTo(30, 8, 46, 13);
    ctx.lineTo(43, 47);
    ctx.lineTo(17, 47);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 11, 9, 0.34)';
    ctx.fillRect(13, 10, 12, 38);
    inkHatch(ctx, 14, 10, 32, 48, 6, 0.15);
    ctx.restore();
    ctx.stroke();

    // Battle slash scars & riveted crimson belt sash
    ctx.strokeStyle = 'rgba(225, 200, 180, 0.42)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(23, 20);
    ctx.lineTo(37, 34);
    ctx.stroke();

    ctx.fillStyle = '#aa3629';
    ctx.strokeStyle = '#140b09';
    ctx.lineWidth = 2.0;
    ctx.fillRect(15, 43, 30, 8.5);
    ctx.strokeRect(15, 43, 30, 8.5);

    // Bold spiked left shoulder pauldron
    ctx.fillStyle = '#755344';
    ctx.beginPath();
    ctx.ellipse(44, 17, 11.5, 8.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#c2cad6';
    ctx.beginPath();
    ctx.moveTo(43, 9);
    ctx.lineTo(51, -1);
    ctx.lineTo(49, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

export function getDemonArcherChestPart(): CachedPart {
  return getAtlasPart('demon_archer_chest_v3', 62, 86, 31, 43, (ctx) => {
    // Prominent back quiver overflowing with orange-fletched burning arrows
    ctx.save();
    ctx.translate(16, 19);
    ctx.rotate(-0.46);
    ctx.fillStyle = '#63432e';
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-6.5, -25, 13, 31, 2);
    ctx.fill();
    ctx.stroke();
    [-4, 0, 4].forEach((kx) => {
      ctx.strokeStyle = '#ff9838';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(kx, -24);
      ctx.lineTo(kx, -34);
      ctx.stroke();
    });
    ctx.restore();

    // Jagged charcoal cloak-mantle with tattered lower hem
    ctx.fillStyle = '#362d2b';
    ctx.strokeStyle = '#0d0909';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(13, 14);
    ctx.quadraticCurveTo(31, 7, 49, 15);
    ctx.lineTo(52, 70);
    ctx.lineTo(42, 61);
    ctx.lineTo(33, 76);
    ctx.lineTo(24, 62);
    ctx.lineTo(14, 73);
    ctx.lineTo(11, 44);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(10, 7, 7, 0.36)';
    ctx.fillRect(10, 12, 14, 66);
    inkHatch(ctx, 11, 12, 34, 76, 6, 0.16);
    ctx.restore();
    ctx.stroke();

    // Shoulder mantle fold & leather waist belt + satchel
    ctx.fillStyle = '#27201f';
    ctx.beginPath();
    ctx.moveTo(9, 16);
    ctx.quadraticCurveTo(31, 34, 51, 17);
    ctx.lineTo(47, 9);
    ctx.lineTo(15, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6f4a2f';
    ctx.fillRect(16, 46, 31, 7.5);
    ctx.strokeRect(16, 46, 31, 7.5);
    ctx.fillRect(12, 50, 11.5, 11.5);
    ctx.strokeRect(12, 50, 11.5, 11.5);
  });
}

export function getDemonGuardChestPart(): CachedPart {
  return getAtlasPart('demon_guard_chest_v3', 86, 102, 43, 51, (ctx) => {
    // Crimson tattered war kilt
    ctx.fillStyle = '#a63325';
    ctx.strokeStyle = '#140908';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(20, 56);
    ctx.lineTo(66, 56);
    ctx.lineTo(71, 91);
    ctx.lineTo(56, 77);
    ctx.lineTo(43, 95);
    ctx.lineTo(31, 78);
    ctx.lineTo(15, 89);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(28, 6, 5, 0.35)';
    ctx.fillRect(14, 55, 18, 42);
    inkHatch(ctx, 15, 55, 42, 95, 6, 0.16);
    ctx.restore();
    ctx.stroke();

    // Broad sculpted pale-ash muscular torso
    const torsoGrad = ctx.createLinearGradient(15, 12, 71, 55);
    torsoGrad.addColorStop(0, '#ebe2d7');
    torsoGrad.addColorStop(0.6, '#d8ccc0');
    torsoGrad.addColorStop(1, '#b5a496');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(15, 14);
    ctx.quadraticCurveTo(43, 8, 71, 14);
    ctx.lineTo(62, 55);
    ctx.lineTo(24, 55);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(42, 30, 26, 0.24)';
    ctx.fillRect(14, 10, 18, 48);
    ctx.restore();
    ctx.stroke();

    // Sculpted pectorals & scarred ribs
    ctx.strokeStyle = 'rgba(28, 16, 14, 0.6)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(24, 28);
    ctx.quadraticCurveTo(35, 32, 43, 26);
    ctx.quadraticCurveTo(51, 32, 62, 28);
    ctx.moveTo(43, 26);
    ctx.lineTo(43, 51);
    ctx.stroke();

    // Studded crossed leather straps & central steel harness buckle
    ctx.strokeStyle = '#5c3923';
    ctx.lineWidth = 7.8;
    ctx.beginPath();
    ctx.moveTo(19, 15);
    ctx.lineTo(61, 53);
    ctx.moveTo(67, 15);
    ctx.lineTo(25, 53);
    ctx.stroke();
    ctx.strokeStyle = '#140b07';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.fillStyle = '#8b95a5';
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(43, 33, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heavy belt + twin sculpted hip trophy skulls
    ctx.fillStyle = '#422819';
    ctx.fillRect(21, 52, 44, 10);
    ctx.strokeRect(21, 52, 44, 10);
    [28, 39].forEach((sx) => {
      ctx.save();
      ctx.translate(sx, 67);
      ctx.fillStyle = '#ebe1d3';
      ctx.strokeStyle = '#140c09';
      ctx.lineWidth = 1.9;
      traceOrganicHead(ctx, 0, 0, 6.4, 6.8, 0.72);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#180d0b';
      ctx.fillRect(-3.2, -1.2, 2.2, 2.2);
      ctx.fillRect(1, -1.2, 2.2, 2.2);
      ctx.restore();
    });

    // Massive spiked steel pauldrons
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(43 + side * 26, 18);
      ctx.rotate(side * 0.28);
      ctx.fillStyle = side < 0 ? '#6e7785' : '#949daa';
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      [-6, 5].forEach((spX) => {
        ctx.fillStyle = '#d4dce6';
        ctx.beginPath();
        ctx.moveTo(spX - 3.2, -9);
        ctx.lineTo(spX + side * 2.5, -23);
        ctx.lineTo(spX + 3.2, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    });
  });
}

// ============================================================================
// DEMON I — THE ASHEN KEEPER BROKEN TEMPLE-WHEEL HALO
// ============================================================================

export function getKeeperHaloPart(): CachedPart {
  return getAtlasPart('keeper_halo_v3', 220, 210, 110, 108, (ctx) => {
    ctx.translate(110, 108);
    const metalGrad = ctx.createLinearGradient(-72, -84, 72, 64);
    metalGrad.addColorStop(0, '#d8a670');
    metalGrad.addColorStop(0.45, '#96633c');
    metalGrad.addColorStop(0.85, '#52301e');
    metalGrad.addColorStop(1, '#28150f');

    // Horizontal crossbar with tapered spear ends (±88px) for 4 temple bells
    ctx.fillStyle = metalGrad;
    ctx.strokeStyle = '#120806';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-92, 0);
    ctx.lineTo(-76, -5.5);
    ctx.lineTo(76, -5.5);
    ctx.lineTo(92, 0);
    ctx.lineTo(76, 5.5);
    ctx.lineTo(-76, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner radial spokes connecting hub to outer wheel (matching Front/Back reference!)
    const spokeAngles = [-Math.PI * 0.5, -Math.PI * 0.72, -Math.PI * 0.28, Math.PI * 0.26, Math.PI * 0.74];
    spokeAngles.forEach((ang) => {
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = '#5c3924';
      ctx.strokeStyle = '#120806';
      ctx.lineWidth = 2.1;
      ctx.fillRect(14, -3.2, 42, 6.4);
      ctx.strokeRect(14, -3.2, 42, 6.4);
      ctx.restore();
    });

    // Outer major spear-spikes (prominent top center vertical spear + 2 upper diagonal + bottom flare tips)
    const majorSpikes: Array<{ ang: number; len: number; baseW: number }> = [
      { ang: -Math.PI * 0.5, len: 92, baseW: 6.4 }, // Tall vertical center crown spear!
      { ang: -2.14, len: 82, baseW: 5.4 }, // Upper-left spear
      { ang: -1.0, len: 82, baseW: 5.4 }, // Upper-right spear
      { ang: -2.58, len: 74, baseW: 4.0 }, // Mid-upper-left
      { ang: -0.56, len: 74, baseW: 4.0 }, // Mid-upper-right
      { ang: 2.58, len: 68, baseW: 3.8 }, // Lower-left accent spike
      { ang: 0.56, len: 68, baseW: 3.8 }, // Lower-right accent spike
    ];
    majorSpikes.forEach((sp) => {
      ctx.save();
      ctx.rotate(sp.ang);
      ctx.fillStyle = metalGrad;
      ctx.strokeStyle = '#120806';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(48, -sp.baseW);
      ctx.lineTo(sp.len - 10, -2.1);
      ctx.lineTo(sp.len, 0);
      ctx.lineTo(sp.len - 10, 2.1);
      ctx.lineTo(48, sp.baseW);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Circular broken outer ring + intact inner ring
    const drawArc = (r: number, w: number, a0: number, a1: number) => {
      ctx.strokeStyle = '#120806';
      ctx.lineWidth = w + 4.8;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
      ctx.strokeStyle = metalGrad;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
    };
    // Broken notch at bottom-left / lower-right cleanly visible while keeping top crown intact
    drawArc(58, 8.6, 0.22, Math.PI * 0.85);
    drawArc(58, 8.6, Math.PI * 0.98, Math.PI * 2 - 0.14);
    drawArc(36, 5.4, 0, Math.PI * 2);
    // Hub center ring
    drawArc(15, 4.4, 0, Math.PI * 2);

    // Jagged fracture tips at wheel notch
    [0.22, Math.PI * 0.85].forEach((a, idx) => {
      const px = Math.cos(a) * 58;
      const py = Math.sin(a) * 58;
      ctx.fillStyle = '#5e3c26';
      ctx.strokeStyle = '#120806';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(px - 3, py - 3);
      ctx.lineTo(px + (idx === 0 ? 5 : -5), py - 4);
      ctx.lineTo(px + 2, py + 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Bronze rivets around wheel rim
    ctx.fillStyle = '#ebd0a2';
    majorSpikes.forEach((sp) => {
      ctx.beginPath();
      ctx.arc(Math.cos(sp.ang) * 58, Math.sin(sp.ang) * 58, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}
