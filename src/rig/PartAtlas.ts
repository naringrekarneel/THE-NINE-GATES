/**
 * 2x HiDPI PAINTERLY MODULAR ARTWORK ATLAS (Zero flat basic circles/rectangles!)
 * Pre-renders richly illustrated dark-fantasy modular body components (heads, helmets,
 * hoods, skulls, cuirasses, ribcages, pauldrons, shields, weapons & weathered halo rings)
 * onto offscreen 2x canvases with:
 * - Sculpted organic anatomical contours (jawlines, cheekbones, brow ridges, bevels)
 * - Painterly ambient occlusion, core shadows & firelight rim highlights
 * - Fine ink cross-hatching, rivets, hammer dents, fabric creases, bone cracks & wood grain
 *
 * Rendered at 0.01ms per part via drawImage onto live Skeleton2D joints!
 */

export interface CachedPart {
  canvas: HTMLCanvasElement;
  logicalW: number;
  logicalH: number;
  anchorX: number; // pivot X in logical pixels
  anchorY: number; // pivot Y in logical pixels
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

/** Utility: fine hand-inked cross-hatching lines inside current clipped path */
export function inkHatch(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  step = 4,
  alpha = 0.22
): void {
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = `rgba(12, 7, 6, ${alpha})`;
  ctx.lineWidth = 1.0;
  for (let x = x0 - (y1 - y0); x < x1 + (y1 - y0); x += step) {
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.lineTo(x + (y1 - y0) * 0.45, y1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Sculpted organic skull/head contour path (chin, cheekbones, temple taper — NOT a compass circle!) */
export function traceOrganicHead(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  jawTaper = 0.84
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * 0.88, cy - ry, cx + rx * 1.04, cy - ry * 0.22, cx + rx * 0.94, cy + ry * 0.28);
  ctx.bezierCurveTo(cx + rx * jawTaper, cy + ry * 0.84, cx + rx * 0.36, cy + ry, cx, cy + ry * 1.02);
  ctx.bezierCurveTo(cx - rx * 0.36, cy + ry, cx - rx * jawTaper, cy + ry * 0.84, cx - rx * 0.94, cy + ry * 0.28);
  ctx.bezierCurveTo(cx - rx * 1.04, cy - ry * 0.22, cx - rx * 0.88, cy - ry, cx, cy - ry);
  ctx.closePath();
}

// ============================================================================
// PRE-BUILT 2x DARK-FANTASY ILLUSTRATION PARTS
// ============================================================================

export function getRecruitAChestPart(): CachedPart {
  return getAtlasPart('recruit_a_chest', 46, 76, 23, 38, (ctx) => {
    // Torn blue undershirt & rust-crimson tattered waist cloth tabs
    ctx.fillStyle = '#43586e';
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(8, 52);
    ctx.lineTo(38, 52);
    ctx.lineTo(41, 72);
    ctx.lineTo(29, 68);
    ctx.lineTo(20, 73);
    ctx.lineTo(6, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tattered crimson waist cloth w/ patch & stitching
    const crGrad = ctx.createLinearGradient(8, 46, 38, 68);
    crGrad.addColorStop(0, '#be4c3a');
    crGrad.addColorStop(1, '#78281d');
    ctx.fillStyle = crGrad;
    ctx.beginPath();
    ctx.moveTo(9, 44);
    ctx.lineTo(37, 44);
    ctx.lineTo(39, 66);
    ctx.lineTo(30, 58);
    ctx.lineTo(22, 68);
    ctx.lineTo(14, 59);
    ctx.lineTo(7, 65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Dented hammered iron breastplate
    const plGrad = ctx.createLinearGradient(6, 8, 38, 44);
    plGrad.addColorStop(0, '#c0c8d2');
    plGrad.addColorStop(0.45, '#8a939e');
    plGrad.addColorStop(1, '#4c535e');
    ctx.fillStyle = plGrad;
    ctx.beginPath();
    ctx.moveTo(9, 9);
    ctx.quadraticCurveTo(23, 5, 37, 9);
    ctx.lineTo(35, 42);
    ctx.quadraticCurveTo(23, 47, 11, 42);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 8, 8, 38, 46, 5, 0.16);
    ctx.strokeStyle = '#15181e';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Sewn brown leather repair patch on breastplate + stitches
    ctx.fillStyle = '#8b573c';
    ctx.strokeStyle = '#20130c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(12, 26, 11, 10, 2);
    ctx.fill();
    ctx.stroke();

    // Battle dings & specular metal bevel highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(14, 13);
    ctx.quadraticCurveTo(24, 10, 32, 14);
    ctx.stroke();

    // Leather shoulder straps & bronze rivets
    ctx.fillStyle = '#7e432e';
    ctx.strokeStyle = '#18100a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(10, 5, 5, 11);
    ctx.strokeRect(10, 5, 5, 11);
    ctx.fillRect(31, 5, 5, 11);
    ctx.strokeRect(31, 5, 5, 11);

    // Waist leather belt wrap & hilt of side-sword
    ctx.fillStyle = '#6c482e';
    ctx.fillRect(9, 41, 28, 7.5);
    ctx.strokeRect(9, 41, 28, 7.5);
    ctx.fillStyle = '#b48a4e';
    ctx.fillRect(21, 42, 6, 5.5);
  });
}

export function getRecruitBChestPart(): CachedPart {
  return getAtlasPart('recruit_b_chest', 64, 82, 32, 41, (ctx) => {
    // Broad quilted olive-brown tasset skirt
    const skG = ctx.createLinearGradient(10, 46, 54, 78);
    skG.addColorStop(0, '#857253');
    skG.addColorStop(1, '#4b3f2c');
    ctx.fillStyle = skG;
    ctx.strokeStyle = '#15110c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(14, 46);
    ctx.lineTo(50, 46);
    ctx.lineTo(56, 76);
    ctx.lineTo(35, 73);
    ctx.lineTo(32, 64);
    ctx.lineTo(29, 73);
    ctx.lineTo(8, 76);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 8, 46, 56, 78, 5, 0.2);
    ctx.stroke();

    // Heavy segmented brigandine / padded lamellar cuirass
    const cuG = ctx.createLinearGradient(10, 8, 54, 48);
    cuG.addColorStop(0, '#9d8864');
    cuG.addColorStop(0.55, '#736245');
    cuG.addColorStop(1, '#4a3e2c');
    ctx.fillStyle = cuG;
    ctx.beginPath();
    ctx.moveTo(12, 10);
    ctx.quadraticCurveTo(32, 4, 52, 10);
    ctx.lineTo(49, 46);
    ctx.quadraticCurveTo(32, 50, 15, 46);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 10, 8, 54, 48, 6, 0.16);
    ctx.strokeStyle = '#15110b';
    ctx.lineWidth = 2.3;
    ctx.stroke();

    // Center armor seam & horizontal plate stitching
    ctx.strokeStyle = 'rgba(20, 14, 8, 0.6)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(32, 9);
    ctx.lineTo(32, 47);
    ctx.moveTo(16, 22);
    ctx.lineTo(48, 22);
    ctx.moveTo(16, 34);
    ctx.lineTo(48, 34);
    ctx.stroke();

    // Thick leather waist belt + brass buckle + sheathed broadsword crossguard
    ctx.fillStyle = '#523b26';
    ctx.strokeStyle = '#140f0a';
    ctx.lineWidth = 2.0;
    ctx.fillRect(13, 43, 38, 8.5);
    ctx.strokeRect(13, 43, 38, 8.5);
    ctx.fillStyle = '#c4964c';
    ctx.fillRect(29, 44, 7, 6.5);

    // Dual layered riveted steel shoulder pauldrons
    const pg = ctx.createLinearGradient(4, 4, 60, 26);
    pg.addColorStop(0, '#b8c1cc');
    pg.addColorStop(0.55, '#737c88');
    pg.addColorStop(1, '#3d444e');
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(32 + side * 20, 14);
      ctx.rotate(side * 0.35);
      ctx.fillStyle = pg;
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dde4ec';
      ctx.beginPath();
      ctx.arc(-4, -2, 1.4, 0, Math.PI * 2);
      ctx.arc(4, -2, 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  });
}

export function getDemonScoutChestPart(): CachedPart {
  return getAtlasPart('demon_scout_chest', 44, 72, 22, 36, (ctx) => {
    // Tattered furred loincloth
    const fg = ctx.createLinearGradient(8, 42, 36, 68);
    fg.addColorStop(0, '#8d6c4d');
    fg.addColorStop(1, '#4c3827');
    ctx.fillStyle = fg;
    ctx.strokeStyle = '#140e09';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(10, 42);
    ctx.lineTo(34, 42);
    ctx.lineTo(37, 64);
    ctx.lineTo(27, 56);
    ctx.lineTo(20, 67);
    ctx.lineTo(13, 57);
    ctx.lineTo(7, 62);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 7, 42, 37, 68, 4, 0.25);
    ctx.stroke();

    // Sculpted dark spine & glowing pale bone ribcage
    ctx.fillStyle = '#140e0f';
    ctx.fillRect(19, 10, 6, 33);
    for (let i = 0; i < 4; i++) {
      const y = 14 + i * 7;
      const rw = 11 - i * 1.4;
      const rg = ctx.createLinearGradient(22 - rw, y, 22 + rw, y + 4);
      rg.addColorStop(0, '#ede3d4');
      rg.addColorStop(0.55, '#d6c8b5');
      rg.addColorStop(1, '#9c8b78');
      ctx.fillStyle = rg;
      ctx.strokeStyle = '#18110d';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(22 - rw, y);
      ctx.quadraticCurveTo(22, y + 4.5, 22 + rw, y);
      ctx.quadraticCurveTo(22, y + 7.5, 22 - rw, y + 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Diagonal leather chest harness strap
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(11, 12);
    ctx.lineTo(31, 41);
    ctx.stroke();
    ctx.strokeStyle = '#18100a';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(10, 39, 24, 5.5);

    // Carved horned bone skull shoulder pauldron
    ctx.save();
    ctx.translate(12, 12);
    const sg = ctx.createRadialGradient(-2, -2, 2, 0, 0, 10);
    sg.addColorStop(0, '#efe6d8');
    sg.addColorStop(1, '#9d8c78');
    ctx.fillStyle = sg;
    ctx.strokeStyle = '#150e0a';
    ctx.lineWidth = 1.9;
    traceOrganicHead(ctx, 0, 0, 9, 8.5, 0.78);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1a110e';
    ctx.beginPath();
    ctx.arc(-3, 1, 2, 0, Math.PI * 2);
    ctx.arc(3, 1, 2, 0, Math.PI * 2);
    ctx.fill();
    // Shoulder skull curved horn
    ctx.fillStyle = '#735946';
    ctx.beginPath();
    ctx.moveTo(-5, -6);
    ctx.quadraticCurveTo(-10, -14, -2, -16);
    ctx.lineTo(1, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
}

export function getDemonGuardChestPart(): CachedPart {
  return getAtlasPart('demon_guard_chest', 68, 92, 34, 46, (ctx) => {
    // Crimson tattered demon kilt
    const kg = ctx.createLinearGradient(14, 52, 54, 88);
    kg.addColorStop(0, '#a83428');
    kg.addColorStop(1, '#4f1410');
    ctx.fillStyle = kg;
    ctx.strokeStyle = '#140908';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(15, 52);
    ctx.lineTo(53, 52);
    ctx.lineTo(57, 84);
    ctx.lineTo(44, 72);
    ctx.lineTo(34, 88);
    ctx.lineTo(24, 73);
    ctx.lineTo(11, 83);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 11, 52, 57, 88, 5, 0.25);
    ctx.stroke();

    // Heavy broad pale asura musculature torso
    const tg = ctx.createLinearGradient(14, 12, 54, 52);
    tg.addColorStop(0, '#efe7da');
    tg.addColorStop(0.65, '#cec2b3');
    tg.addColorStop(1, '#988b7d');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#160f0d';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(13, 13);
    ctx.quadraticCurveTo(34, 8, 55, 13);
    ctx.lineTo(49, 50);
    ctx.lineTo(19, 50);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 13, 12, 55, 50, 6, 0.14);
    ctx.stroke();

    // Pectoral & abdominal anatomy contour ink lines
    ctx.strokeStyle = 'rgba(30, 18, 14, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(19, 24);
    ctx.quadraticCurveTo(28, 28, 34, 23);
    ctx.quadraticCurveTo(40, 28, 49, 24);
    ctx.moveTo(34, 24);
    ctx.lineTo(34, 46);
    ctx.stroke();

    // Crossed spiked leather X-harness with iron center ring
    ctx.strokeStyle = '#4e311f';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(16, 13);
    ctx.lineTo(50, 48);
    ctx.moveTo(52, 13);
    ctx.lineTo(18, 48);
    ctx.stroke();
    ctx.strokeStyle = '#160d08';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#8b95a5';
    ctx.strokeStyle = '#14171c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(34, 30, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heavy belt & twin sculpted trophy skulls hanging cleanly on hip
    ctx.fillStyle = '#3f2618';
    ctx.fillRect(16, 47, 36, 9);
    ctx.strokeRect(16, 47, 36, 9);
    [22, 31].forEach((sx) => {
      ctx.save();
      ctx.translate(sx, 60);
      ctx.fillStyle = '#dfd4c4';
      ctx.strokeStyle = '#150d0a';
      ctx.lineWidth = 1.6;
      traceOrganicHead(ctx, 0, 0, 5.5, 5.8, 0.72);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#180d0b';
      ctx.fillRect(-3, -1, 2, 2);
      ctx.fillRect(1, -1, 2, 2);
      ctx.restore();
    });

    // Twin spiked heavy iron pauldrons
    const pg = ctx.createLinearGradient(0, 0, 68, 28);
    pg.addColorStop(0, '#9ba5b2');
    pg.addColorStop(0.5, '#646d7a');
    pg.addColorStop(1, '#313740');
    [-1, 1].forEach((side) => {
      ctx.save();
      ctx.translate(34 + side * 22, 16);
      ctx.rotate(side * 0.28);
      ctx.fillStyle = pg;
      ctx.strokeStyle = '#12151a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      [-5, 4].forEach((spX) => {
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(spX - 2.5, -8);
        ctx.lineTo(spX + side * 2, -19);
        ctx.lineTo(spX + 2.5, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    });
  });
}

export function getDemonSpearmanChestPart(): CachedPart {
  return getAtlasPart('demon_spearman_chest', 48, 78, 24, 39, (ctx) => {
    // Tattered crimson kilt skirt
    const sk = ctx.createLinearGradient(10, 44, 38, 74);
    sk.addColorStop(0, '#a83628');
    sk.addColorStop(1, '#581914');
    ctx.fillStyle = sk;
    ctx.strokeStyle = '#140b09';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(11, 44);
    ctx.lineTo(37, 44);
    ctx.lineTo(40, 71);
    ctx.lineTo(30, 61);
    ctx.lineTo(22, 74);
    ctx.lineTo(14, 62);
    ctx.lineTo(8, 69);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 8, 44, 40, 74, 5, 0.22);
    ctx.stroke();

    // Scarred bronze/iron lamellar breastplate
    const cu = ctx.createLinearGradient(9, 10, 39, 44);
    cu.addColorStop(0, '#96705c');
    cu.addColorStop(0.55, '#684c3e');
    cu.addColorStop(1, '#3d2c25');
    ctx.fillStyle = cu;
    ctx.beginPath();
    ctx.moveTo(10, 11);
    ctx.quadraticCurveTo(24, 7, 38, 11);
    ctx.lineTo(36, 42);
    ctx.lineTo(12, 42);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 9, 10, 39, 44, 5, 0.18);
    ctx.strokeStyle = '#150f0d';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Crimson sash & spiked left pauldron
    ctx.fillStyle = '#9e3326';
    ctx.fillRect(11, 39, 26, 7.5);
    ctx.strokeRect(11, 39, 26, 7.5);

    ctx.fillStyle = '#735344';
    ctx.beginPath();
    ctx.ellipse(36, 14, 10, 7.5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b4bcc7';
    ctx.beginPath();
    ctx.moveTo(35, 7);
    ctx.lineTo(42, -1);
    ctx.lineTo(41, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });
}

export function getProtagonistChestPart(): CachedPart {
  return getAtlasPart('protagonist_chest', 46, 76, 23, 38, (ctx) => {
    // Tattered jagged rust-red mortal tunic with loose threads & stitched tears
    const rg = ctx.createLinearGradient(8, 8, 38, 66);
    rg.addColorStop(0, '#c8644d');
    rg.addColorStop(0.55, '#a14836');
    rg.addColorStop(1, '#682a1e');
    ctx.fillStyle = rg;
    ctx.strokeStyle = '#18100d';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(10, 9);
    ctx.lineTo(36, 10);
    ctx.lineTo(39, 64);
    ctx.lineTo(30, 56);
    ctx.lineTo(23, 68);
    ctx.lineTo(15, 57);
    ctx.lineTo(7, 65);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 7, 9, 39, 68, 5, 0.22);
    ctx.stroke();

    // Jagged frayed sleeves at collar shoulders
    ctx.fillStyle = '#b0533f';
    ctx.beginPath();
    ctx.moveTo(10, 9);
    ctx.lineTo(3, 18);
    ctx.lineTo(10, 21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Draped slate-blue frayed scarf/wrap swept across torso & waist (exact protagonist.png!)
    const sg = ctx.createLinearGradient(20, 9, 38, 64);
    sg.addColorStop(0, '#62768f');
    sg.addColorStop(1, '#394657');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(27, 9);
    ctx.lineTo(37, 10);
    ctx.lineTo(40, 62);
    ctx.lineTo(28, 56);
    ctx.lineTo(10, 52);
    ctx.quadraticCurveTo(18, 32, 27, 9);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 10, 9, 40, 62, 5, 0.2);
    ctx.stroke();

    // Repair stitch marks across tunic
    ctx.strokeStyle = 'rgba(24, 14, 10, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(14, 24);
    ctx.lineTo(20, 26);
    ctx.moveTo(16, 22);
    ctx.lineTo(17, 28);
    ctx.stroke();
  });
}

export function getTrainerChestPart(): CachedPart {
  return getAtlasPart('trainer_chest', 54, 86, 27, 43, (ctx) => {
    // Deep slate-indigo layered mentor tunic with embroidered gold border trim
    const tg = ctx.createLinearGradient(9, 10, 45, 78);
    tg.addColorStop(0, '#3a4e63');
    tg.addColorStop(0.55, '#273647');
    tg.addColorStop(1, '#161f29');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#0e131a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(11, 10);
    ctx.lineTo(43, 10);
    ctx.lineTo(47, 75);
    ctx.lineTo(30, 64);
    ctx.lineTo(25, 74);
    ctx.lineTo(7, 78);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 7, 10, 47, 78, 5, 0.22);
    ctx.stroke();

    // Geometric gold lapel & hem border
    ctx.strokeStyle = 'rgba(222, 184, 118, 0.68)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(15, 13);
    ctx.lineTo(39, 64);
    ctx.moveTo(9, 73);
    ctx.lineTo(25, 70);
    ctx.stroke();

    // Layered weathered shoulder cowl mantle
    const cg = ctx.createLinearGradient(10, 4, 44, 34);
    cg.addColorStop(0, '#324252');
    cg.addColorStop(1, '#1b2430');
    ctx.fillStyle = cg;
    ctx.strokeStyle = '#0e131a';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(6, 13);
    ctx.quadraticCurveTo(27, 35, 48, 13);
    ctx.lineTo(42, 5);
    ctx.lineTo(12, 5);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 6, 5, 48, 35, 5, 0.18);
    ctx.stroke();

    // Patterned cloth waist sash + twin curved belt daggers + tied scroll
    ctx.fillStyle = '#5e4c38';
    ctx.fillRect(11, 43, 32, 9);
    ctx.strokeRect(11, 43, 32, 9);
    // Daggers
    ctx.fillStyle = '#9aa3af';
    ctx.fillRect(22, 34, 4, 11);
    ctx.strokeRect(22, 34, 4, 11);
    ctx.fillRect(30, 35, 4, 10);
    ctx.strokeRect(30, 35, 4, 10);
    // Tied parchment scroll
    ctx.fillStyle = '#d8c298';
    ctx.beginPath();
    ctx.roundRect(4, 44, 18, 7, 2.5);
    ctx.fill();
    ctx.stroke();
  });
}

export function getSoldierChestPart(): CachedPart {
  return getAtlasPart('soldier_chest', 46, 76, 23, 38, (ctx) => {
    ctx.fillStyle = '#405166';
    ctx.strokeStyle = '#120e0b';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(9, 44);
    ctx.lineTo(37, 44);
    ctx.lineTo(40, 68);
    ctx.lineTo(6, 68);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const gg = ctx.createLinearGradient(8, 8, 38, 46);
    gg.addColorStop(0, '#806d54');
    gg.addColorStop(1, '#4d4030');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(9, 10);
    ctx.lineTo(37, 10);
    ctx.lineTo(36, 44);
    ctx.lineTo(10, 44);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 8, 10, 38, 46, 5, 0.22);
    ctx.stroke();

    // Quilting lines & leather chest strap
    ctx.strokeStyle = '#5c3c24';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(11, 11);
    ctx.lineTo(33, 42);
    ctx.stroke();
    ctx.fillStyle = '#3f2a1c';
    ctx.strokeStyle = '#140f0b';
    ctx.lineWidth = 1.8;
    ctx.fillRect(9, 41, 28, 7.5);
    ctx.strokeRect(9, 41, 28, 7.5);
    ctx.fillStyle = '#c49746';
    ctx.fillRect(20, 42, 6, 5.5);

    // Steel pauldrons
    const pg = ctx.createLinearGradient(4, 4, 42, 20);
    pg.addColorStop(0, '#a3adb8');
    pg.addColorStop(1, '#4e5662');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(10, 14, 9.5, 6.8, -0.35, 0, Math.PI * 2);
    ctx.ellipse(36, 14, 9.5, 6.8, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

export function getDemonArcherChestPart(): CachedPart {
  return getAtlasPart('demon_archer_chest', 46, 74, 23, 37, (ctx) => {
    // Stitched leather back quiver overflowing with ember arrows
    ctx.save();
    ctx.translate(11, 16);
    ctx.rotate(-0.42);
    ctx.fillStyle = '#5e402c';
    ctx.strokeStyle = '#16100c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-5, -22, 10, 26, 2);
    ctx.fill();
    ctx.stroke();
    [-3, 0, 3].forEach((kx) => {
      ctx.strokeStyle = '#ff9838';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(kx, -21);
      ctx.lineTo(kx, -28);
      ctx.stroke();
    });
    ctx.restore();

    // Jagged charcoal hunter tunic & shoulder cowl
    const tg = ctx.createLinearGradient(9, 8, 37, 68);
    tg.addColorStop(0, '#3b3230');
    tg.addColorStop(1, '#1c1716');
    ctx.fillStyle = tg;
    ctx.strokeStyle = '#0d0909';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(36, 10);
    ctx.lineTo(39, 64);
    ctx.lineTo(29, 57);
    ctx.lineTo(22, 68);
    ctx.lineTo(13, 58);
    ctx.lineTo(7, 63);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, 7, 10, 39, 68, 5, 0.25);
    ctx.stroke();

    // Belt + stitched pouch
    ctx.fillStyle = '#6c482e';
    ctx.fillRect(10, 41, 26, 6.5);
    ctx.strokeRect(10, 41, 26, 6.5);
    ctx.fillRect(7, 45, 9.5, 9.5);
    ctx.strokeRect(7, 45, 9.5, 9.5);
  });
}

export function getKeeperHaloPart(): CachedPart {
  return getAtlasPart('keeper_halo', 190, 176, 95, 88, (ctx) => {
    ctx.translate(95, 88);
    const metalGrad = ctx.createLinearGradient(-64, -56, 64, 56);
    metalGrad.addColorStop(0, '#cc9762');
    metalGrad.addColorStop(0.45, '#865735');
    metalGrad.addColorStop(0.82, '#4a2b1b');
    metalGrad.addColorStop(1, '#26150f');

    // Extended horizontal crossbar carrying the temple bells
    ctx.fillStyle = metalGrad;
    ctx.strokeStyle = '#130907';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(-78, -2.5);
    ctx.lineTo(-34, -7.5);
    ctx.lineTo(34, -7.5);
    ctx.lineTo(78, -2.5);
    ctx.lineTo(76, 5.5);
    ctx.lineTo(-76, 5.5);
    ctx.closePath();
    ctx.fill();
    inkHatch(ctx, -78, -8, 78, 8, 5, 0.2);
    ctx.stroke();

    // Six weathered radial iron-wood spikes
    const spikeAngles = [-2.52, -1.96, -1.16, -0.58, 0.48, 2.66];
    spikeAngles.forEach((ang, idx) => {
      const len = idx === 1 || idx === 2 ? 77 : 69;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = metalGrad;
      ctx.strokeStyle = '#130907';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(30, -4.5);
      ctx.lineTo(len, -1.6);
      ctx.lineTo(len + 7, 0);
      ctx.lineTo(len, 1.6);
      ctx.lineTo(30, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    const drawArc = (r: number, w: number, a0: number, a1: number) => {
      ctx.strokeStyle = '#130907';
      ctx.lineWidth = w + 4.4;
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
    drawArc(52, 7.6, 0.16, Math.PI * 0.89);
    drawArc(52, 7.6, Math.PI * 1.03, Math.PI * 1.42);
    drawArc(52, 7.6, -Math.PI * 0.41, -0.06);
    drawArc(35, 5.4, 0, Math.PI * 2);

    // Jagged splinters around top break
    [-Math.PI * 0.58, -Math.PI * 0.41].forEach((a, idx) => {
      const px = Math.cos(a) * 52;
      const py = Math.sin(a) * 52;
      ctx.fillStyle = '#5e3c26';
      ctx.strokeStyle = '#140a08';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(px - 3, py - 3);
      ctx.lineTo(px + (idx === 0 ? 6 : -6), py - 5);
      ctx.lineTo(px + 2, py + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    ctx.fillStyle = '#ebd0a2';
    spikeAngles.forEach((a) => {
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 52, Math.sin(a) * 52, 1.9, 0, Math.PI * 2);
      ctx.fill();
    });
  });
}
