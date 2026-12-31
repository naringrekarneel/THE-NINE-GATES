/**
 * 12-Channel Dark-Fantasy Combat & Environmental VFX Helpers
 * Separately models:
 *  1. Fire (via WebGLFireShader)
 *  2. Ash Smoke plumes
 *  3. Drifting ash flakes
 *  4. Embers & rising sparks
 *  5. Sword clashes (incandescent steel star-flares)
 *  6. Shield ward impacts (deflection rings & splinters)
 *  7. Directional blood bursts & pooling
 *  8. Ground dust puffs on heavy steps/landings
 *  9. Meteor explosion shockwaves
 * 10. Molten cracked ground heat glow
 * 11. Magic casting energy tendrils
 */

export function drawSwordClashFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
  scale = 1
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;

  const bloom = ctx.createRadialGradient(0, 0, 2, 0, 0, 42);
  bloom.addColorStop(0, '#ffffff');
  bloom.addColorStop(0.3, '#ffe484');
  bloom.addColorStop(0.7, 'rgba(255, 118, 36, 0.45)');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.fill();

  // Sharp cross-flare spikes
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.moveTo(-36, 0);
  ctx.quadraticCurveTo(0, -3.5, 36, 0);
  ctx.quadraticCurveTo(0, 3.5, -36, 0);
  ctx.moveTo(0, -28);
  ctx.quadraticCurveTo(3.5, 0, 0, 28);
  ctx.quadraticCurveTo(-3.5, 0, 0, -28);
  ctx.fill();
  ctx.restore();
}

export function drawCastingMagicTendrils(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  charge: number,
  time: number
): void {
  if (charge <= 0.04) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const count = 6;
  for (let i = 0; i < count; i++) {
    const a0 = time * 4.5 + (i * Math.PI * 2) / count;
    const rOuter = 54 + (1 - charge) * 32;
    const x0 = Math.cos(a0) * rOuter;
    const y0 = Math.sin(a0) * rOuter;
    const x1 = Math.cos(a0 + 0.9) * (rOuter * 0.42);
    const y1 = Math.sin(a0 + 0.9) * (rOuter * 0.42);
    ctx.strokeStyle = i % 2 === 0 ? `rgba(255, 148, 52, ${charge * 0.8})` : `rgba(255, 224, 140, ${charge * 0.7})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(x1, y1, 0, 0);
    ctx.stroke();
  }
  ctx.restore();
}
