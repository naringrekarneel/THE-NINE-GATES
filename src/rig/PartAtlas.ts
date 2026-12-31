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
  return getAtlasPart('protagonist_chest_v2', 52, 82, 26, 41, (ctx) => {
    // Tattered jagged rust-red mortal tunic (cel-shaded!)
    ctx.fillStyle = '#b9533f';
    ctx.strokeStyle = '#140c09';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(12, 10);
    ctx.lineTo(40, 11);
    ctx.lineTo(43, 68);
    ctx.lineTo(34, 59);
    ctx.lineTo(26, 73);
    ctx.lineTo(18, 60);
    ctx.lineTo(9, 68);
    ctx.closePath();
    ctx.fill();
    // Cel shadow along left/back edge
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(26, 10, 8, 0.28)';
    ctx.fillRect(6, 8, 12, 68);
    ctx.restore();
    ctx.stroke();

    // Frayed torn shoulder cap
    ctx.fillStyle = '#b9533f';
    ctx.beginPath();
    ctx.moveTo(13, 10);
    ctx.lineTo(4, 21);
    ctx.lineTo(12, 23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draped slate-blue frayed scarf/wrap across chest & waist
    ctx.fillStyle = '#53657d';
    ctx.beginPath();
    ctx.moveTo(30, 10);
    ctx.lineTo(41, 11);
    ctx.lineTo(44, 65);
    ctx.lineTo(32, 58);
    ctx.lineTo(12, 54);
    ctx.quadraticCurveTo(21, 34, 30, 10);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(15, 22, 34, 0.3)';
    ctx.fillRect(10, 42, 36, 26);
    ctx.restore();
    ctx.stroke();

    // Simple ink fold & stitch marks
    ctx.strokeStyle = '#140c09';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(16, 26);
    ctx.lineTo(22, 28);
    ctx.moveTo(18, 24);
    ctx.lineTo(19, 30);
    ctx.moveTo(26, 36);
    ctx.lineTo(38, 42);
    ctx.stroke();
  });
}

export function getTrainerChestPart(): CachedPart {
  return getAtlasPart('trainer_chest_v2', 64, 92, 32, 46, (ctx) => {
    // Flowing dark charcoal back cape cloak (from assets/ storyboards & trainer.png!)
    ctx.fillStyle = '#1c2430';
    ctx.strokeStyle = '#0c0f15';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(16, 12);
    ctx.lineTo(36, 12);
    ctx.lineTo(24, 82);
    ctx.lineTo(4, 78);
    ctx.quadraticCurveTo(10, 42, 16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered deep slate-indigo kimono-tunic
    ctx.fillStyle = '#2d3d4f';
    ctx.beginPath();
    ctx.moveTo(16, 12);
    ctx.lineTo(48, 12);
    ctx.lineTo(52, 79);
    ctx.lineTo(35, 67);
    ctx.lineTo(30, 77);
    ctx.lineTo(13, 81);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(10, 14, 22, 0.34)';
    ctx.fillRect(10, 10, 14, 74);
    ctx.restore();
    ctx.stroke();

    // Subtle geometric trim on lapel & skirt hem
    ctx.strokeStyle = '#cbb07c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, 15);
    ctx.lineTo(44, 67);
    ctx.moveTo(15, 76);
    ctx.lineTo(30, 73);
    ctx.stroke();

    // Wide wrapped shoulder shawl cowl
    ctx.fillStyle = '#263342';
    ctx.strokeStyle = '#0c0f15';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(9, 14);
    ctx.quadraticCurveTo(32, 38, 55, 14);
    ctx.lineTo(48, 5);
    ctx.lineTo(16, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Patterned sash + twin curved belt daggers + tied scroll
    ctx.fillStyle = '#63503b';
    ctx.fillRect(16, 46, 32, 9.5);
    ctx.strokeRect(16, 46, 32, 9.5);
    ctx.fillStyle = '#9aa4b2';
    ctx.fillRect(28, 36, 4.5, 12);
    ctx.strokeRect(28, 36, 4.5, 12);
    ctx.fillRect(36, 37, 4.5, 11);
    ctx.strokeRect(36, 37, 4.5, 11);
    ctx.fillStyle = '#dcc59a';
    ctx.beginPath();
    ctx.roundRect(8, 47, 19, 7.5, 3);
    ctx.fill();
    ctx.stroke();
  });
}

export function getRecruitAChestPart(): CachedPart {
  return getAtlasPart('recruit_a_chest_v2', 52, 82, 26, 41, (ctx) => {
    // Blue under-tunic hem
    ctx.fillStyle = '#475c73';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(11, 55);
    ctx.lineTo(41, 55);
    ctx.lineTo(44, 75);
    ctx.lineTo(31, 71);
    ctx.lineTo(22, 76);
    ctx.lineTo(9, 73);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tattered crimson waist cloth
    ctx.fillStyle = '#b44836';
    ctx.beginPath();
    ctx.moveTo(11, 46);
    ctx.lineTo(41, 46);
    ctx.lineTo(43, 68);
    ctx.lineTo(33, 60);
    ctx.lineTo(25, 70);
    ctx.lineTo(17, 61);
    ctx.lineTo(9, 67);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel-shaded dented iron cuirass
    ctx.fillStyle = '#9aa3ae';
    ctx.beginPath();
    ctx.moveTo(11, 10);
    ctx.quadraticCurveTo(26, 6, 41, 10);
    ctx.lineTo(39, 44);
    ctx.quadraticCurveTo(26, 49, 13, 44);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(28, 34, 44, 0.34)';
    ctx.fillRect(10, 8, 12, 42);
    ctx.restore();
    ctx.stroke();

    // Brown leather repair patch w/ visible stitches
    ctx.fillStyle = '#8b573c';
    ctx.beginPath();
    ctx.roundRect(15, 27, 12, 10, 2);
    ctx.fill();
    ctx.stroke();

    // Specular edge bevel
    ctx.strokeStyle = 'rgba(255,255,255,0.48)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(18, 14);
    ctx.quadraticCurveTo(27, 11, 35, 15);
    ctx.stroke();

    // Shoulder straps & leather waist belt
    ctx.fillStyle = '#82412c';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 1.8;
    ctx.fillRect(12, 6, 5.5, 11);
    ctx.strokeRect(12, 6, 5.5, 11);
    ctx.fillRect(34.5, 6, 5.5, 11);
    ctx.strokeRect(34.5, 6, 5.5, 11);

    ctx.fillStyle = '#6f4b2e';
    ctx.fillRect(11, 43, 30, 7.5);
    ctx.strokeRect(11, 43, 30, 7.5);
    ctx.fillStyle = '#c4964c';
    ctx.fillRect(23, 44, 6, 5.5);
  });
}

export function getRecruitBChestPart(): CachedPart {
  return getAtlasPart('recruit_b_chest_v2', 70, 88, 35, 44, (ctx) => {
    // Broad quilted olive-tan tasset skirt
    ctx.fillStyle = '#756347';
    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(15, 49);
    ctx.lineTo(55, 49);
    ctx.lineTo(61, 80);
    ctx.lineTo(38, 76);
    ctx.lineTo(35, 67);
    ctx.lineTo(32, 76);
    ctx.lineTo(9, 80);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
    ctx.fillRect(8, 48, 16, 36);
    ctx.restore();
    ctx.stroke();

    // Wide sturdy olive-brown lamellar brigandine cuirass
    ctx.fillStyle = '#8b7755';
    ctx.beginPath();
    ctx.moveTo(13, 11);
    ctx.quadraticCurveTo(35, 5, 57, 11);
    ctx.lineTo(54, 49);
    ctx.quadraticCurveTo(35, 53, 16, 49);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 15, 10, 0.3)';
    ctx.fillRect(12, 8, 15, 46);
    ctx.restore();
    ctx.stroke();

    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(35, 10);
    ctx.lineTo(35, 50);
    ctx.moveTo(17, 24);
    ctx.lineTo(53, 24);
    ctx.moveTo(17, 36);
    ctx.lineTo(53, 36);
    ctx.stroke();

    ctx.fillStyle = '#523b26';
    ctx.fillRect(15, 46, 40, 8.5);
    ctx.strokeRect(15, 46, 40, 8.5);
    ctx.fillStyle = '#c4964c';
    ctx.fillRect(32, 47, 7, 6.5);

    // Bold cel-shaded riveted steel shoulder pauldrons
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(35 + side * 22, 15);
      ctx.rotate(side * 0.34);
      ctx.fillStyle = side < 0 ? '#78818e' : '#9ba4b0';
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(-4, -2, 1.6, 0, Math.PI * 2);
      ctx.arc(4, -2, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  });
}

export function getSoldierChestPart(): CachedPart {
  return getAtlasPart('soldier_chest_v2', 52, 82, 26, 41, (ctx) => {
    ctx.fillStyle = '#3f5166';
    ctx.strokeStyle = '#120e0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(11, 46);
    ctx.lineTo(41, 46);
    ctx.lineTo(44, 71);
    ctx.lineTo(8, 71);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#73614a';
    ctx.beginPath();
    ctx.moveTo(11, 10);
    ctx.lineTo(41, 10);
    ctx.lineTo(39, 46);
    ctx.lineTo(13, 46);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 14, 10, 0.3)';
    ctx.fillRect(10, 8, 11, 42);
    ctx.restore();
    ctx.stroke();

    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(13, 12);
    ctx.lineTo(36, 44);
    ctx.stroke();
    ctx.fillStyle = '#3f2a1c';
    ctx.strokeStyle = '#140f0b';
    ctx.lineWidth = 2.0;
    ctx.fillRect(11, 43, 30, 8);
    ctx.strokeRect(11, 43, 30, 8);
    ctx.fillStyle = '#c49746';
    ctx.fillRect(23, 44, 6, 6);

    ctx.fillStyle = '#8b95a2';
    ctx.strokeStyle = '#12151a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(12, 15, 10, 7.2, -0.35, 0, Math.PI * 2);
    ctx.ellipse(40, 15, 10, 7.2, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

// ============================================================================
// DEMON ARMY UNITS (MATCHING demon_soldiers.jpg & assets/*)
// ============================================================================

export function getDemonScoutChestPart(): CachedPart {
  return getAtlasPart('demon_scout_chest_v2', 48, 76, 24, 38, (ctx) => {
    // Tattered fur-edged leather loincloth
    ctx.fillStyle = '#826347';
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(11, 44);
    ctx.lineTo(37, 44);
    ctx.lineTo(40, 67);
    ctx.lineTo(30, 58);
    ctx.lineTo(23, 70);
    ctx.lineTo(15, 59);
    ctx.lineTo(8, 65);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 12, 8, 0.3)';
    ctx.fillRect(7, 43, 12, 28);
    ctx.restore();
    ctx.stroke();

    // Black spine silhouette + 4 curved white-bone cel-shaded ribs
    ctx.fillStyle = '#120d0e';
    ctx.fillRect(21, 11, 6, 34);
    for (let i = 0; i < 4; i++) {
      const y = 15 + i * 7;
      const rw = 12 - i * 1.5;
      ctx.fillStyle = '#e8dfd1';
      ctx.strokeStyle = '#150e0a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(24 - rw, y);
      ctx.quadraticCurveTo(24, y + 5, 24 + rw, y);
      ctx.quadraticCurveTo(24, y + 8, 24 - rw, y + 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Diagonal leather chest harness & horned bone skull pauldron
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(13, 13);
    ctx.lineTo(34, 43);
    ctx.stroke();
    ctx.strokeStyle = '#150e0a';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(11, 41, 26, 6);

    ctx.save();
    ctx.translate(13, 14);
    ctx.fillStyle = '#e4dacb';
    ctx.strokeStyle = '#140d0a';
    ctx.lineWidth = 2.2;
    traceOrganicHead(ctx, 0, 0, 9.5, 8.8, 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#180f0c';
    ctx.beginPath();
    ctx.arc(-3, 1, 2.2, 0, Math.PI * 2);
    ctx.arc(3, 1, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#735946';
    ctx.beginPath();
    ctx.moveTo(-6, -5);
    ctx.quadraticCurveTo(-13, -13, -4, -17);
    ctx.lineTo(1, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

export function getDemonSpearmanChestPart(): CachedPart {
  return getAtlasPart('demon_spearman_chest_v2', 56, 82, 28, 41, (ctx) => {
    // Tattered crimson war-kilt
    ctx.fillStyle = '#9e3326';
    ctx.strokeStyle = '#140b09';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(13, 46);
    ctx.lineTo(43, 46);
    ctx.lineTo(46, 74);
    ctx.lineTo(35, 63);
    ctx.lineTo(27, 77);
    ctx.lineTo(18, 64);
    ctx.lineTo(10, 72);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(24, 6, 5, 0.34)';
    ctx.fillRect(9, 45, 12, 34);
    ctx.restore();
    ctx.stroke();

    // Scarred dark bronze-iron breastplate
    ctx.fillStyle = '#7b5848';
    ctx.beginPath();
    ctx.moveTo(12, 12);
    ctx.quadraticCurveTo(28, 7, 44, 12);
    ctx.lineTo(41, 45);
    ctx.lineTo(15, 45);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(20, 11, 9, 0.34)';
    ctx.fillRect(11, 9, 12, 38);
    ctx.restore();
    ctx.stroke();

    // Scars & riveted crimson belt sash
    ctx.strokeStyle = 'rgba(220, 195, 175, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(21, 18);
    ctx.lineTo(35, 32);
    ctx.stroke();

    ctx.fillStyle = '#a83428';
    ctx.strokeStyle = '#140b09';
    ctx.lineWidth = 2.0;
    ctx.fillRect(13, 41, 30, 8.5);
    ctx.strokeRect(13, 41, 30, 8.5);

    // Bold spiked left shoulder pauldron
    ctx.fillStyle = '#6f4e40';
    ctx.beginPath();
    ctx.ellipse(42, 16, 11, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b4bcc7';
    ctx.beginPath();
    ctx.moveTo(41, 8);
    ctx.lineTo(49, -1);
    ctx.lineTo(47, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

export function getDemonArcherChestPart(): CachedPart {
  return getAtlasPart('demon_archer_chest_v2', 58, 82, 29, 41, (ctx) => {
    // Prominent back quiver overflowing with blazing orange-fletched arrows!
    ctx.save();
    ctx.translate(15, 18);
    ctx.rotate(-0.46);
    ctx.fillStyle = '#5e402c';
    ctx.strokeStyle = '#140d09';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-6, -24, 12, 30, 2);
    ctx.fill();
    ctx.stroke();
    [-3.5, 0, 3.5].forEach((kx) => {
      ctx.strokeStyle = '#ff9838';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(kx, -23);
      ctx.lineTo(kx, -32);
      ctx.stroke();
    });
    ctx.restore();

    // Jagged charcoal cloak-mantle covering BOTH shoulders cleanly + tattered lower hem!
    ctx.fillStyle = '#332b29';
    ctx.strokeStyle = '#0d0909';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(11, 13);
    ctx.quadraticCurveTo(29, 6, 47, 14);
    ctx.lineTo(49, 67);
    ctx.lineTo(39, 59);
    ctx.lineTo(31, 73);
    ctx.lineTo(22, 60);
    ctx.lineTo(13, 70);
    ctx.lineTo(9, 42);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(10, 7, 7, 0.36)';
    ctx.fillRect(8, 10, 14, 65);
    ctx.restore();
    ctx.stroke();

    // Shoulder mantle fold & leather waist belt + satchel
    ctx.fillStyle = '#251f1e';
    ctx.beginPath();
    ctx.moveTo(7, 14);
    ctx.quadraticCurveTo(29, 32, 49, 15);
    ctx.lineTo(45, 7);
    ctx.lineTo(13, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#6c482e';
    ctx.fillRect(14, 44, 31, 7.5);
    ctx.strokeRect(14, 44, 31, 7.5);
    ctx.fillRect(10, 48, 11, 11);
    ctx.strokeRect(10, 48, 11, 11);
  });
}

export function getDemonGuardChestPart(): CachedPart {
  return getAtlasPart('demon_guard_chest_v2', 82, 98, 41, 49, (ctx) => {
    // Crimson tattered war kilt
    ctx.fillStyle = '#a33224';
    ctx.strokeStyle = '#140908';
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.moveTo(18, 54);
    ctx.lineTo(64, 54);
    ctx.lineTo(69, 89);
    ctx.lineTo(54, 75);
    ctx.lineTo(41, 93);
    ctx.lineTo(29, 76);
    ctx.lineTo(13, 87);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(28, 6, 5, 0.35)';
    ctx.fillRect(12, 53, 18, 42);
    ctx.restore();
    ctx.stroke();

    // HULKING BROAD MUSCULAR TORSO (matches assets/ & demon_soldiers.jpg!)
    ctx.fillStyle = '#e5dbd0';
    ctx.beginPath();
    ctx.moveTo(13, 12);
    ctx.quadraticCurveTo(41, 6, 69, 12);
    ctx.lineTo(60, 53);
    ctx.lineTo(22, 53);
    ctx.closePath();
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgba(42, 30, 26, 0.25)';
    ctx.fillRect(12, 8, 18, 48);
    ctx.restore();
    ctx.stroke();

    // Sculpted pectorals & scarred ribs
    ctx.strokeStyle = 'rgba(28, 16, 14, 0.55)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(22, 26);
    ctx.quadraticCurveTo(33, 30, 41, 24);
    ctx.quadraticCurveTo(49, 30, 60, 26);
    ctx.moveTo(41, 24);
    ctx.lineTo(41, 49);
    ctx.stroke();

    // Studded crossed leather straps & central steel harness buckle
    ctx.strokeStyle = '#5a3822';
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(17, 13);
    ctx.lineTo(59, 51);
    ctx.moveTo(65, 13);
    ctx.lineTo(23, 51);
    ctx.stroke();
    ctx.strokeStyle = '#140b07';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    ctx.fillStyle = '#8b95a5';
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(41, 31, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heavy belt + twin sculpted hip trophy skulls!
    ctx.fillStyle = '#3f2618';
    ctx.fillRect(19, 50, 44, 10);
    ctx.strokeRect(19, 50, 44, 10);
    [26, 37].forEach((sx) => {
      ctx.save();
      ctx.translate(sx, 65);
      ctx.fillStyle = '#e5dacb';
      ctx.strokeStyle = '#140c09';
      ctx.lineWidth = 1.9;
      traceOrganicHead(ctx, 0, 0, 6.2, 6.5, 0.72);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#180d0b';
      ctx.fillRect(-3.2, -1.2, 2.2, 2.2);
      ctx.fillRect(1, -1.2, 2.2, 2.2);
      ctx.restore();
    });

    // MASSIVE SPIKED STEEL PAULDRONS
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(41 + side * 26, 17);
      ctx.rotate(side * 0.28);
      ctx.fillStyle = side < 0 ? '#6e7785' : '#8e97a4';
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      [-6, 5].forEach((spX) => {
        ctx.fillStyle = '#d4dce6';
        ctx.beginPath();
        ctx.moveTo(spX - 3, -9);
        ctx.lineTo(spX + side * 2.5, -22);
        ctx.lineTo(spX + 3, -9);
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
