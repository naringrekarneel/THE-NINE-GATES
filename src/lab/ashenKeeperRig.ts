import gsap from 'gsap';

/**
 * PRIORITY 1 RECONSTRUCTION: Demon I — The Ashen Keeper (The Guardian of the Dying Flame)
 *
 * Faithful hand-inked 2D bone rig built directly from charactersdesign/ashen_keeper.jpg:
 * Hierarchy:
 *   ASHEN_KEEPER_ROOT
 *   ├── Back_Halo (Halo_Main_Ring [broken top], Halo_Crossbar, Halo_Spikes, Left_Bells, Right_Bells)
 *   ├── Leg_System (Left_Leg, Right_Leg, Feet)
 *   ├── Body (Robe_Back, Torso, Chest_X_Wrap, Robe_Front, Robe_Cloth_Fragments, Belt, Crimson_Tabard)
 *   ├── Head (Neck, Face, Cracks, Eyes, Forehead_Mark, Mouth, Side_Flame, Final_Flame_Crown)
 *   ├── Right_Arm (Shredded_Sleeve, Upper_Arm, Elbow, Forearm, Wrist, Organic_Clawed_Hand)
 *   ├── Left_Arm (Shredded_Sleeve, Upper_Arm, Elbow, Forearm, Wrist, Grip_Hand)
 *   └── Lantern_System (5-node Verlet Chain_Links, Lantern_Body, Hex_Glass_Panes, Lantern_Flame)
 *
 * Features real secondary physics:
 * - Multi-link Verlet pendulum chain + lantern body responding to root acceleration, cast & hit recoil
 * - Damped spring-lag cloth physics for back robes, front tabard & tattered ribbon fragments
 * - Independent damped spring-pendulum physics for all hanging bronze temple bells
 * - Full state machine: IDLE, HOVER_MOVE, CAST_FIREBALL, HIT, FINAL_FLAME
 * - Exact world-space cast-hand socket (`castHandWorld`) for accurate meteor fireball launch!
 */

export type AshenKeeperState =
  | 'IDLE'
  | 'HOVER_MOVE'
  | 'CAST_FIREBALL'
  | 'HIT'
  | 'FINAL_FLAME';

interface Vec2 {
  x: number;
  y: number;
}

interface VerletNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

interface KeeperEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface AshenKeeperRenderOpts {
  ctx: CanvasRenderingContext2D;
  groundY: number;
  time: number;
  showBones?: boolean;
}

export interface AshenKeeperCastCallbacks {
  onFireballLaunch?: (handX: number, handY: number) => void;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function drawTwoBoneLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  c: Vec2,
  width: number,
  color = '#120b0c',
  tipColor?: string,
  rimColor = 'rgba(255, 198, 138, 0.22)'
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tipColor) {
    const g = ctx.createLinearGradient(a.x, a.y, c.x, c.y);
    g.addColorStop(0, color);
    g.addColorStop(0.58, color);
    g.addColorStop(1, tipColor);
    ctx.strokeStyle = g;
  } else {
    ctx.strokeStyle = color;
  }

  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();

  // Warm rim highlight from lantern/fire
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = Math.max(1.1, width * 0.22);
  ctx.beginPath();
  ctx.moveTo(a.x - 1, a.y - 1);
  ctx.lineTo(b.x - 1, b.y - 1);
  ctx.stroke();
  ctx.restore();
}

/** Organic multi-tongued jagged flame silhouette matching charactersdesign/ashen_keeper.jpg */
function drawFlameCluster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  time: number,
  intensity = 1
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale * (0.94 + intensity * 0.2));

  const w1 = Math.sin(time * 13.5) * 6;
  const w2 = Math.cos(time * 17.2) * 5;
  const w3 = Math.sin(time * 11.1 + 1.2) * 7;

  // Outer crimson-ember tongue
  ctx.save();
  ctx.shadowColor = '#ff4d1a';
  ctx.shadowBlur = 20 * intensity;
  ctx.fillStyle = '#d93818';
  ctx.strokeStyle = '#330b08';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.quadraticCurveTo(-24, -18, -10 + w2 * 0.6, -34);
  ctx.quadraticCurveTo(-4, -22, 0 + w1 * 0.4, -28);
  ctx.quadraticCurveTo(8, -56, 22 + w1, -78 * (0.9 + intensity * 0.14));
  ctx.quadraticCurveTo(16, -46, 26 + w3 * 0.5, -56);
  ctx.quadraticCurveTo(32, -26, 20, -14);
  ctx.quadraticCurveTo(28, -4, 16, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Mid bright molten orange layer
  ctx.fillStyle = '#ff7d24';
  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.quadraticCurveTo(-12, -16, -2 + w2 * 0.4, -26);
  ctx.quadraticCurveTo(6, -42, 16 + w1 * 0.75, -56 * (0.9 + intensity * 0.12));
  ctx.quadraticCurveTo(15, -30, 19 + w3 * 0.35, -34);
  ctx.quadraticCurveTo(21, -10, 12, 8);
  ctx.closePath();
  ctx.fill();

  // Inner incandescent yellow-white core
  ctx.fillStyle = intensity > 1.25 ? '#fffdf0' : '#ffe27c';
  ctx.beginPath();
  ctx.moveTo(-6, 5);
  ctx.quadraticCurveTo(-2, -14, 10 + w1 * 0.45, -32);
  ctx.quadraticCurveTo(11, -12, 8, 5);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export class AshenKeeperController {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  private prevX: number;
  scale: number;
  facing: 1 | -1 = -1; // -1 faces LEFT (toward defenders in the courtyard)

  state: AshenKeeperState = 'IDLE';
  finalFlame = false;
  finalFlameMix = 0; // smoothed 0..1 via gsap

  // Cast timeline values driven smoothly inside update()
  private castTimer = 0;
  private castCharge = 0; // 0..1
  private castRaise = 0; // 0..1
  private castThrust = 0; // 0..1
  private castLean = 0; // -1..1
  private castFired = false;

  // Hit recoil state
  private hitTimer = 0;
  private hitFlash = 0;
  private hitRecoil = 0;

  // Secondary spring-pendulum physics: robes, halo, and 4 temple bells
  private robeSway = 0;
  private robeVel = 0;
  private tabardSway = 0;
  private tabardVel = 0;
  private haloTilt = 0;
  private haloVel = 0;
  private bellAngles = [0, 0, 0, 0];
  private bellVels = [0, 0, 0, 0];

  // Real 5-node Verlet pendulum chain for the hanging temple lantern!
  private chain: VerletNode[] = [];
  private readonly linkLen = 9.5;
  private readonly numLinks = 5;

  // World-space sockets updated each render for fireball spawning & debug overlay
  castHandWorld: Vec2 = { x: 0, y: 0 };
  lanternHandWorld: Vec2 = { x: 0, y: 0 };

  // Local ambient embers rising from head flame, claws & lantern
  private embers: KeeperEmber[] = [];
  private callbacks: AshenKeeperCastCallbacks = {};

  constructor(x: number, y: number, scale = 1.05, facing: 1 | -1 = -1) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.scale = scale;
    this.facing = facing;
    this.initChain();
  }

  private initChain(): void {
    this.chain = [];
    const anchorX = this.x + this.facing * 56 * this.scale;
    const anchorY = this.y - 118 * this.scale;
    for (let i = 0; i < this.numLinks; i++) {
      this.chain.push({
        x: anchorX,
        y: anchorY + i * this.linkLen * this.scale,
        px: anchorX,
        py: anchorY + i * this.linkLen * this.scale,
      });
    }
  }

  reset(x: number, y: number, facing: 1 | -1 = -1): void {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.state = 'IDLE';
    this.castTimer = 0;
    this.castCharge = 0;
    this.castRaise = 0;
    this.castThrust = 0;
    this.castLean = 0;
    this.castFired = false;
    this.hitTimer = 0;
    this.hitFlash = 0;
    this.hitRecoil = 0;
    this.robeSway = 0;
    this.robeVel = 0;
    this.tabardSway = 0;
    this.tabardVel = 0;
    this.haloTilt = 0;
    this.haloVel = 0;
    this.bellAngles = [0, 0, 0, 0];
    this.bellVels = [0, 0, 0, 0];
    this.initChain();
  }

  getCastCharge(): number {
    return this.castCharge;
  }

  getCastProgress(): number {
    return this.state === 'CAST_FIREBALL' ? Math.min(1, this.castTimer / 2.45) : 0;
  }

  setCallbacks(cb: AshenKeeperCastCallbacks): void {
    this.callbacks = cb;
  }

  triggerCastFireball(): void {
    if (this.state === 'CAST_FIREBALL') return;
    this.state = 'CAST_FIREBALL';
    this.castTimer = 0;
    this.castFired = false;
    this.vx = 0;
  }

  triggerHit(dir = 1): void {
    this.hitTimer = 0.42;
    this.hitFlash = 0.25;
    this.hitRecoil = dir;
    this.haloVel += dir * 2.2;
    this.robeVel += dir * 4.5;
    this.tabardVel += dir * 5.2;
    for (let i = 0; i < 4; i++) {
      this.bellVels[i] += dir * (4.2 + i * 0.55);
    }
    // Kick lantern chain physically
    if (this.chain.length > 0) {
      const tip = this.chain[this.chain.length - 1];
      tip.px -= dir * 14 * this.scale;
    }
    if (this.state !== 'CAST_FIREBALL') {
      this.state = 'HIT';
    }
  }

  setFinalFlame(enabled: boolean): void {
    if (this.finalFlame === enabled) return;
    this.finalFlame = enabled;
    gsap.to(this, {
      finalFlameMix: enabled ? 1 : 0,
      duration: 0.72,
      ease: enabled ? 'power2.out' : 'power2.inOut',
    });
    if (enabled && this.state === 'IDLE') {
      this.state = 'FINAL_FLAME';
    } else if (!enabled && this.state === 'FINAL_FLAME') {
      this.state = 'IDLE';
    }
    // Subtle ignition jolt on halo & bells
    this.bellVels = this.bellVels.map((v, i) => v + (i % 2 === 0 ? -3.2 : 3.2));
    this.robeVel += this.facing * 2.4;
  }

  private getLocalSockets(time: number) {
    const hover = Math.sin(time * 2.15) * (5 + this.finalFlameMix * 3);
    const lean =
      this.castLean * 16 +
      this.hitRecoil * Math.max(0, this.hitTimer / 0.42) * 18 +
      clamp(this.vx * 0.045, -14, 14);
    const riseOffset = this.state === 'CAST_FIREBALL' ? -12 * this.castCharge : 0;

    const hip: Vec2 = { x: lean * 0.35, y: -78 + hover + riseOffset };
    const sh: Vec2 = { x: lean, y: -154 + hover + riseOffset };

    // Right arm = Clawed casting arm (back/viewer-left side when facing LEFT -1!)
    // Local +X = FORWARD toward target!
    const idleFloat = Math.sin(time * 2.6 + 0.8) * 5;
    const clawRaiseY = -this.castRaise * 86;
    const clawForwardX = this.castThrust * 116;
    const clawElbow: Vec2 = {
      x: sh.x + lerp(-34, 42, this.castThrust) - this.castRaise * 10,
      y: sh.y + 18 + clawRaiseY * 0.52 + idleFloat * 0.5,
    };
    const clawHand: Vec2 = {
      x: sh.x - 64 + clawForwardX + this.castRaise * 22,
      y: sh.y + 42 + clawRaiseY + this.castThrust * 30 + idleFloat,
    };

    // Left arm = Lantern arm (forward-low holding the chained lantern!)
    const lElbow: Vec2 = {
      x: sh.x + 34 - this.castThrust * 14,
      y: sh.y + 18 - this.castCharge * 8,
    };
    const lHand: Vec2 = {
      x: sh.x + 56 - this.castThrust * 18,
      y: sh.y + 38 + Math.sin(time * 2.15 + 0.5) * 3 - this.castCharge * 10,
    };

    return { hover, lean, riseOffset, hip, sh, clawElbow, clawHand, lElbow, lHand };
  }

  update(dt: number, time: number, moveInput = 0, moveSpeed = 165, autoFace = true): void {
    const safeDt = Math.min(dt, 0.05);
    if (safeDt <= 0) return;

    // 1. State machine & movement
    if (this.state === 'CAST_FIREBALL') {
      this.vx *= Math.pow(0.05, safeDt);
      this.castTimer += safeDt;
      const t = this.castTimer;
      if (t < 0.45) {
        // Beat 1-2: Lean back & raise arm
        const p = t / 0.45;
        this.castLean = lerp(0, -0.85, p);
        this.castRaise = lerp(0, 1, p);
        this.castCharge = lerp(0, 0.25, p);
        this.castThrust = 0;
      } else if (t < 1.5) {
        // Beat 3-5: Gather swirling molten magma orb at clawed hand!
        const p = (t - 0.45) / 1.05;
        this.castLean = -0.85 + Math.sin(t * 22) * 0.06;
        this.castRaise = 1;
        this.castCharge = lerp(0.25, 1.0, p);
        this.castThrust = 0;
      } else if (t < 1.8) {
        // Beat 6-8: Rotate torso & thrust clawed arm violently forward -> launch projectile!
        const p = (t - 1.5) / 0.3;
        this.castLean = lerp(-0.85, 1.0, p);
        this.castRaise = lerp(1, 0.32, p);
        this.castThrust = Math.pow(p, 0.7);
        this.castCharge = Math.max(0, 1 - p * 1.4);
        if (!this.castFired && p >= 0.48) {
          this.castFired = true;
          this.haloVel += this.facing * 2.2;
          this.robeVel -= this.facing * 5.2;
          for (let i = 0; i < 4; i++) this.bellVels[i] -= this.facing * 4.0;
          if (this.chain.length > 0) {
            this.chain[this.chain.length - 1].px += this.facing * 16 * this.scale;
          }
          this.callbacks.onFireballLaunch?.(this.castHandWorld.x, this.castHandWorld.y);
        }
      } else if (t < 2.45) {
        // Beat 9-10: Settle smoothly back to IDLE
        const p = (t - 1.8) / 0.65;
        this.castLean = lerp(1.0, 0, p);
        this.castRaise = lerp(0.32, 0, p);
        this.castThrust = lerp(1, 0, p);
        this.castCharge = 0;
      } else {
        this.castLean = 0;
        this.castRaise = 0;
        this.castThrust = 0;
        this.castCharge = 0;
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'HIT') {
      this.hitTimer -= safeDt;
      this.vx *= Math.pow(0.08, safeDt);
      if (this.hitTimer <= 0) {
        this.hitTimer = 0;
        this.hitRecoil = 0;
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else {
      // IDLE / HOVER_MOVE / FINAL_FLAME
      const targetVx = moveInput * moveSpeed;
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * 6.5);
      if (Math.abs(moveInput) > 0.05) {
        if (autoFace) {
          this.facing = moveInput > 0 ? 1 : -1;
        }
        this.state = 'HOVER_MOVE';
      } else if (Math.abs(this.vx) < 12) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    }

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - safeDt);
    if (this.hitTimer > 0 && this.state === 'CAST_FIREBALL') {
      this.hitTimer = Math.max(0, this.hitTimer - safeDt);
    }

    // Apply horizontal motion & measure acceleration for secondary physics
    this.prevX = this.x;
    this.x += this.vx * safeDt;
    const accelX = (this.x - this.prevX) / Math.max(0.008, safeDt);

    // 2. Damped spring physics for Robes, Crimson Tabard, Halo & 4 Temple Bells!
    const wind = Math.sin(time * 2.8) * (0.28 + this.finalFlameMix * 0.35) + Math.cos(time * 1.4) * 0.14;
    const drag = -clamp(accelX * 0.0038, -0.75, 0.75);
    const targetRobe = drag + wind * 0.48 - this.castLean * 0.25 * this.facing;
    const kRobe = 38;
    const dRobe = 4.6;
    this.robeVel += ((targetRobe - this.robeSway) * kRobe - this.robeVel * dRobe) * safeDt;
    this.robeSway += this.robeVel * safeDt;

    const targetTab = drag * 1.25 + wind * 0.65;
    this.tabardVel += ((targetTab - this.tabardSway) * 32 - this.tabardVel * 4.0) * safeDt;
    this.tabardSway += this.tabardVel * safeDt;

    const targetHalo = clamp(-accelX * 0.00045, -0.1, 0.1) + Math.sin(time * 1.05) * 0.032;
    this.haloVel += ((targetHalo - this.haloTilt) * 28 - this.haloVel * 5.2) * safeDt;
    this.haloTilt += this.haloVel * safeDt;

    for (let i = 0; i < 4; i++) {
      const targetBell =
        clamp(-accelX * 0.0018, -0.45, 0.45) +
        Math.sin(time * (2.4 + i * 0.28) + i * 1.6) * (0.1 + this.finalFlameMix * 0.08);
      this.bellVels[i] += ((targetBell - this.bellAngles[i]) * (22 + i * 2) - this.bellVels[i] * 3.1) * safeDt;
      this.bellAngles[i] = clamp(this.bellAngles[i] + this.bellVels[i] * safeDt, -0.72, 0.72);
    }

    // 3. Update world-space sockets
    const sock = this.getLocalSockets(time);
    this.lanternHandWorld = {
      x: this.x + sock.lHand.x * this.facing * this.scale,
      y: this.y + sock.lHand.y * this.scale,
    };
    this.castHandWorld = {
      x: this.x + sock.clawHand.x * this.facing * this.scale,
      y: this.y + sock.clawHand.y * this.scale,
    };

    // 4. Real Verlet integration for the 5-link lantern chain!
    if (this.chain.length !== this.numLinks) this.initChain();
    const gravity = 1080 * this.scale;
    const damping = 0.965;
    const linkWorld = this.linkLen * this.scale;

    // Anchor link 0 directly to exact Lantern_Hand socket
    this.chain[0].x = this.lanternHandWorld.x;
    this.chain[0].y = this.lanternHandWorld.y;
    this.chain[0].px = this.lanternHandWorld.x;
    this.chain[0].py = this.lanternHandWorld.y;

    for (let i = 1; i < this.chain.length; i++) {
      const n = this.chain[i];
      const dvx = (n.x - n.px) * damping;
      const dvy = (n.y - n.py) * damping;
      n.px = n.x;
      n.py = n.y;
      const breeze = Math.sin(time * 2.6 + i * 0.6) * (16 + this.finalFlameMix * 32) * this.scale;
      n.x += dvx + breeze * safeDt * safeDt;
      n.y += dvy + gravity * safeDt * safeDt;
    }

    // Constraint relaxation (5 iterations keeps chain crisp & non-stretchy!)
    for (let iter = 0; iter < 5; iter++) {
      this.chain[0].x = this.lanternHandWorld.x;
      this.chain[0].y = this.lanternHandWorld.y;
      for (let i = 1; i < this.chain.length; i++) {
        const a = this.chain[i - 1];
        const b = this.chain[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - linkWorld) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.35;
          a.y += dy * diff * 0.35;
          b.x -= dx * diff * 0.65;
          b.y -= dy * diff * 0.65;
        }
      }
    }

    // 5. Local rising embers from head flame, claws, lantern & halo (Final Flame!)
    const spawnRate = this.finalFlame ? 0.55 : this.castCharge > 0.1 ? 0.45 : 0.18;
    if (Math.random() < spawnRate && this.embers.length < 48) {
      const tip = this.chain[this.chain.length - 1];
      const srcPick = Math.random();
      let ex = this.x;
      let ey = this.y - 190 * this.scale;
      if (srcPick < 0.35) {
        // Head flame ember
        ex = this.x + (Math.random() - 0.5) * 34 * this.scale;
        ey = this.y - 210 * this.scale;
      } else if (srcPick < 0.65) {
        // Lantern ember
        ex = tip.x + (Math.random() - 0.5) * 20 * this.scale;
        ey = tip.y + 18 * this.scale;
      } else {
        // Cast claw ember
        ex = this.castHandWorld.x + (Math.random() - 0.5) * 18 * this.scale;
        ey = this.castHandWorld.y + (Math.random() - 0.5) * 18 * this.scale;
      }
      this.embers.push({
        x: ex,
        y: ey,
        vx: (Math.random() - 0.5) * 36 - this.vx * 0.25,
        vy: -42 - Math.random() * 88,
        life: 0,
        maxLife: 0.6 + Math.random() * 0.7,
        size: 1.8 + Math.random() * 2.8,
        color: Math.random() < 0.35 ? '#fff3b8' : Math.random() < 0.7 ? '#ff9432' : '#e03e1f',
      });
    }

    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life += safeDt;
      e.x += (e.vx + Math.sin(time * 5 + i) * 14) * safeDt;
      e.y += e.vy * safeDt;
      if (e.life >= e.maxLife) this.embers.splice(i, 1);
    }
  }

  render(opts: AshenKeeperRenderOpts): void {
    const { ctx, groundY, time, showBones = false } = opts;
    const sock = this.getLocalSockets(time);
    const ff = this.finalFlameMix;
    const intensity = 1 + ff * 0.55 + this.castCharge * 0.45;

    // 1. Grounded contact shadow (softens as he hovers higher!)
    const hoverDist = clamp(groundY - this.y, 0, 80);
    const shadowAlpha = clamp(0.68 - hoverDist * 0.005, 0.25, 0.68);
    ctx.save();
    ctx.fillStyle = `rgba(10, 5, 6, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(
      this.x,
      groundY + 3,
      (52 - hoverDist * 0.25) * this.scale,
      (10 - hoverDist * 0.04) * this.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Warm orange firelight pool cast onto the ground from the swinging lantern!
    const lTip = this.chain[this.chain.length - 1];
    if (lTip) {
      const gPool = ctx.createRadialGradient(lTip.x, groundY, 4, lTip.x, groundY, 85 * this.scale);
      gPool.addColorStop(0, `rgba(255, 132, 42, ${0.22 + ff * 0.14})`);
      gPool.addColorStop(1, 'rgba(255, 72, 18, 0)');
      ctx.fillStyle = gPool;
      ctx.beginPath();
      ctx.ellipse(lTip.x, groundY + 2, 85 * this.scale, 18 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Ambient dark-crimson supernatural aura behind body
    ctx.save();
    const auraR = (132 + ff * 68 + this.castCharge * 95) * this.scale;
    const aura = ctx.createRadialGradient(
      this.x,
      this.y - 135 * this.scale,
      12,
      this.x,
      this.y - 135 * this.scale,
      auraR
    );
    aura.addColorStop(0, `rgba(255, 108, 32, ${0.28 + ff * 0.26 + this.castCharge * 0.34})`);
    aura.addColorStop(0.5, `rgba(148, 26, 16, ${0.22 + ff * 0.18})`);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(this.x, this.y - 135 * this.scale, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Enter Keeper local root transform
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * this.scale, this.scale);

    // ===== BACK_HALO =====
    ctx.save();
    ctx.translate(sock.sh.x, sock.sh.y - 34);
    ctx.rotate(this.haloTilt);

    // Final Flame ring blaze behind halo!
    if (ff > 0.08) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const hGlow = ctx.createRadialGradient(0, 0, 32, 0, 0, 96);
      hGlow.addColorStop(0, `rgba(255, 146, 36, ${ff * 0.55})`);
      hGlow.addColorStop(0.65, `rgba(220, 48, 16, ${ff * 0.38})`);
      hGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = hGlow;
      ctx.beginPath();
      ctx.arc(0, 0, 96, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const metalGrad = ctx.createLinearGradient(-78, -68, 78, 68);
    metalGrad.addColorStop(0, '#c89563');
    metalGrad.addColorStop(0.42, '#8e5d3a');
    metalGrad.addColorStop(0.78, '#543422');
    metalGrad.addColorStop(1, '#2f1c14');

    // Extended horizontal crossbar carrying the outer temple bells (iconic silhouette!)
    ctx.fillStyle = metalGrad;
    ctx.strokeStyle = '#180d0a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-98, -2);
    ctx.lineTo(-42, -9);
    ctx.lineTo(42, -9);
    ctx.lineTo(98, -2);
    ctx.lineTo(96, 6);
    ctx.lineTo(-96, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Irregular tapered temple-wheel spikes (6 spokes + broken top!)
    const spikeAngles = [-2.55, -2.02, -1.12, -0.58, 0.52, 2.62];
    spikeAngles.forEach((ang, idx) => {
      const len = idx === 1 || idx === 2 ? 92 : 84;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = metalGrad;
      ctx.beginPath();
      ctx.moveTo(38, -5);
      ctx.lineTo(len, -2);
      ctx.lineTo(len + 6, 0);
      ctx.lineTo(len, 2);
      ctx.lineTo(38, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });

    // Broken circular wheel outer & inner rings (jagged crack opening right at 12 o'clock!)
    const drawBrokenArc = (r: number, w: number, a0: number, a1: number) => {
      ctx.strokeStyle = '#150b09';
      ctx.lineWidth = w + 5;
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
    drawBrokenArc(64, 8.5, 0.2, Math.PI * 0.88);
    drawBrokenArc(64, 8.5, Math.PI * 1.04, Math.PI * 1.43); // broken left-top
    drawBrokenArc(64, 8.5, -Math.PI * 0.41, -0.05);       // broken right-top
    drawBrokenArc(44, 6, 0, Math.PI * 2);

    // Rivets around main ring
    ctx.fillStyle = '#e6b882';
    for (let i = 0; i < 6; i++) {
      const a = spikeAngles[i];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 64, Math.sin(a) * 64, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Four hanging bronze temple bells matching the hero illustration!
    const bells: Array<{ x: number; y: number; s: number }> = [
      { x: -90, y: 4, s: 1.0 },
      { x: -72, y: 12, s: 0.82 },
      { x: 72, y: 12, s: 0.82 },
      { x: 90, y: 4, s: 1.0 },
    ];
    bells.forEach((b, idx) => {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(this.bellAngles[idx]);
      ctx.scale(b.s, b.s);
      ctx.strokeStyle = '#24140f';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 20);
      ctx.stroke();
      const bg = ctx.createLinearGradient(-10, 20, 10, 42);
      bg.addColorStop(0, '#d1a16b');
      bg.addColorStop(0.55, '#8f603a');
      bg.addColorStop(1, '#4c2e1c');
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#180d0a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 42);
      ctx.quadraticCurveTo(-9, 21, 0, 19);
      ctx.quadraticCurveTo(9, 21, 10, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#331d13';
      ctx.beginPath();
      ctx.arc(0, 43, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Extra halo flames when transforming into Final Flame!
    if (ff > 0.15) {
      drawFlameCluster(ctx, -46, -42, 0.56 * ff, -0.55, time + 1.1, 1.15);
      drawFlameCluster(ctx, 48, -40, 0.54 * ff, 0.65, time + 2.4, 1.15);
      drawFlameCluster(ctx, 0, -68, 0.64 * ff, 0.05, time + 0.5, 1.3);
    }
    ctx.restore();

    // ===== LEG_SYSTEM (slender sinister black stickman legs floating/drifting!) =====
    const legTrail = clamp(-this.vx * 0.14 * this.facing, -20, 20);
    const lSway = Math.sin(time * 2.15) * 4;
    const bKnee: Vec2 = { x: sock.hip.x - 16 + legTrail * 0.5, y: sock.hip.y + 38 + lSway * 0.5 };
    const bFoot: Vec2 = { x: sock.hip.x - 24 + legTrail, y: sock.hip.y + 72 + lSway };
    const fKnee: Vec2 = { x: sock.hip.x + 14 + legTrail * 0.45, y: sock.hip.y + 36 - lSway * 0.4 };
    const fFoot: Vec2 = { x: sock.hip.x + 18 + legTrail * 0.9, y: sock.hip.y + 70 - lSway * 0.8 };
    drawTwoBoneLimb(ctx, { x: sock.hip.x - 6, y: sock.hip.y }, bKnee, bFoot, 6.2, '#0e090b');
    drawTwoBoneLimb(ctx, { x: sock.hip.x + 6, y: sock.hip.y }, fKnee, fFoot, 6.2, '#0e090b');
    // Subtle pointed bare demon feet
    ctx.fillStyle = '#0e090b';
    ctx.beginPath();
    ctx.ellipse(bFoot.x + 3, bFoot.y, 7, 3.2, 0.25, 0, Math.PI * 2);
    ctx.ellipse(fFoot.x + 4, fFoot.y, 7, 3.2, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // ===== BODY: DEEPLY SHREDDED BACK ROBE & CLOTH FRAGMENTS (real spring-lag physics!) =====
    const rSw = this.robeSway * 26;
    const tSw = this.tabardSway * 30;
    const robeBackGrad = ctx.createLinearGradient(-34, sock.sh.y, 38, sock.hip.y + 62);
    robeBackGrad.addColorStop(0, '#442c29');
    robeBackGrad.addColorStop(0.55, '#2b1b1a');
    robeBackGrad.addColorStop(1, '#140c0d');

    ctx.fillStyle = robeBackGrad;
    ctx.strokeStyle = '#0e0809';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 20, sock.sh.y + 2);
    ctx.lineTo(sock.sh.x + 20, sock.sh.y + 2);
    ctx.lineTo(sock.hip.x + 30 + rSw * 0.45, sock.hip.y + 28);
    ctx.lineTo(sock.hip.x + 42 + rSw * 0.72, sock.hip.y + 52);
    ctx.lineTo(sock.hip.x + 22 + rSw * 0.48, sock.hip.y + 34);
    ctx.lineTo(sock.hip.x + 18 + rSw * 0.65, sock.hip.y + 60);
    ctx.lineTo(sock.hip.x + 2 + rSw * 0.35, sock.hip.y + 38);
    ctx.lineTo(sock.hip.x - 10 + rSw * 0.6, sock.hip.y + 64);
    ctx.lineTo(sock.hip.x - 22 + rSw * 0.4, sock.hip.y + 34);
    ctx.lineTo(sock.hip.x - 38 + rSw * 0.8, sock.hip.y + 54);
    ctx.lineTo(sock.hip.x - 28 + rSw * 0.4, sock.hip.y + 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner robe fold shadow lines
    ctx.strokeStyle = 'rgba(10, 4, 5, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 8, sock.sh.y + 18);
    ctx.quadraticCurveTo(sock.hip.x - 12, sock.hip.y + 12, sock.hip.x - 22 + rSw * 0.5, sock.hip.y + 42);
    ctx.moveTo(sock.sh.x + 8, sock.sh.y + 18);
    ctx.quadraticCurveTo(sock.hip.x + 12, sock.hip.y + 12, sock.hip.x + 26 + rSw * 0.5, sock.hip.y + 42);
    ctx.stroke();

    // Final Flame glowing molten cracks along tattered hem!
    if (ff > 0.08) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 118, 32, ${ff * 0.9})`;
      ctx.shadowColor = '#ff5a1e';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sock.hip.x - 36 + rSw * 0.8, sock.hip.y + 52);
      ctx.lineTo(sock.hip.x - 10 + rSw * 0.6, sock.hip.y + 62);
      ctx.moveTo(sock.hip.x + 18 + rSw * 0.65, sock.hip.y + 58);
      ctx.lineTo(sock.hip.x + 40 + rSw * 0.72, sock.hip.y + 50);
      ctx.stroke();
      ctx.restore();
    }

    // ===== RIGHT ARM — CLAWED CASTING ARM + SHREDDED HANGING SLEEVE =====
    drawTwoBoneLimb(ctx, { x: sock.sh.x - 16, y: sock.sh.y + 8 }, sock.clawElbow, sock.clawHand, 6.4, '#180d0d', '#dc4622');

    // Deeply tattered ash-brown sleeve hanging organically off the casting forearm!
    ctx.fillStyle = '#472f2c';
    ctx.strokeStyle = '#120a0b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 18, sock.sh.y + 2);
    ctx.lineTo(sock.clawElbow.x - 4, sock.clawElbow.y - 6);
    ctx.lineTo(sock.clawElbow.x - 12, sock.clawElbow.y + 24 + rSw * 0.25);
    ctx.lineTo(sock.clawElbow.x - 2, sock.clawElbow.y + 12);
    ctx.lineTo(sock.clawElbow.x - 28 + rSw * 0.35, sock.clawElbow.y + 38);
    ctx.lineTo(sock.sh.x - 28 + rSw * 0.2, sock.sh.y + 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Organic curved elongated ember-red CLAWED HAND (4 graceful curved fingers matching Details panel!)
    ctx.save();
    ctx.translate(sock.clawHand.x, sock.clawHand.y);
    const clawDir = this.castThrust > 0.2 ? 0.2 : this.castRaise > 0.2 ? -0.9 : 2.35;
    ctx.rotate(clawDir);
    ctx.fillStyle = '#421614';
    ctx.strokeStyle = '#140808';
    ctx.lineWidth = 1.8;
    // Narrow gaunt palm
    ctx.beginPath();
    ctx.ellipse(6, 0, 10, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 4 slender curving claws blending charcoal -> molten ember tips!
    const clawAngles = [-0.58, -0.2, 0.18, 0.56];
    const clawLens = [24, 30, 28, 22];
    clawAngles.forEach((ca, idx) => {
      const flex = Math.sin(time * 5.2 + idx) * 0.08 + this.castCharge * 0.24 - this.castThrust * 0.16;
      const cg = ctx.createLinearGradient(8, 0, 8 + clawLens[idx], 0);
      cg.addColorStop(0, '#5e1d16');
      cg.addColorStop(0.55, '#c93a1e');
      cg.addColorStop(1, ff > 0.3 || this.castCharge > 0.2 ? '#ffe082' : '#ff6b2c');
      ctx.strokeStyle = cg;
      ctx.lineWidth = idx === 1 ? 3.2 : 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(10, Math.sin(ca) * 4);
      ctx.quadraticCurveTo(
        18 + Math.cos(ca) * 8,
        Math.sin(ca) * 14,
        14 + Math.cos(ca + flex) * clawLens[idx],
        Math.sin(ca + flex) * clawLens[idx] * 0.85
      );
      ctx.stroke();
    });

    // Swirling gathered molten fireball directly at clawed hand!
    if (this.castCharge > 0.04) {
      const r = 14 + this.castCharge * 46;
      ctx.save();
      ctx.shadowColor = '#ff5a22';
      ctx.shadowBlur = 42;
      const og = ctx.createRadialGradient(22, 0, 3, 22, 0, r);
      og.addColorStop(0, '#fffce0');
      og.addColorStop(0.32, '#ffae38');
      og.addColorStop(0.68, '#ff481a');
      og.addColorStop(1, 'rgba(140, 16, 8, 0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(22, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(255, 232, 160, ${0.4 + this.castCharge * 0.5})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(22, 0, r * 0.82, time * 9, time * 9 + Math.PI * 1.15);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // ===== GAUNT WAIST-CINCHED TORSO, X-WRAP, BELT & CRIMSON FRONT TABARD =====
    const torsoGrad = ctx.createLinearGradient(sock.sh.x - 16, sock.sh.y, sock.hip.x + 16, sock.hip.y);
    torsoGrad.addColorStop(0, '#5a3c36');
    torsoGrad.addColorStop(1, '#31201f');
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = '#120a0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 18, sock.sh.y + 4);
    ctx.lineTo(sock.sh.x + 18, sock.sh.y + 4);
    ctx.lineTo(sock.hip.x + 12, sock.hip.y - 2);
    ctx.lineTo(sock.hip.x - 12, sock.hip.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Overlapping diagonal X-wrap bandages across chest
    ctx.strokeStyle = '#6c4940';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 15, sock.sh.y + 8);
    ctx.lineTo(sock.hip.x + 11, sock.hip.y - 4);
    ctx.moveTo(sock.sh.x + 15, sock.sh.y + 8);
    ctx.lineTo(sock.hip.x - 11, sock.hip.y - 4);
    ctx.stroke();
    ctx.strokeStyle = '#180f0c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 15, sock.sh.y + 5);
    ctx.lineTo(sock.hip.x + 11, sock.hip.y - 7);
    ctx.moveTo(sock.sh.x + 15, sock.sh.y + 5);
    ctx.lineTo(sock.hip.x - 11, sock.hip.y - 7);
    ctx.stroke();

    // Hooded cowl wrapping shoulders cleanly
    ctx.fillStyle = '#4c3430';
    ctx.strokeStyle = '#120a0b';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sock.sh.x - 24, sock.sh.y + 4);
    ctx.quadraticCurveTo(sock.sh.x, sock.sh.y + 24, sock.sh.x + 24, sock.sh.y + 4);
    ctx.lineTo(sock.sh.x + 18, sock.sh.y - 8);
    ctx.lineTo(sock.sh.x - 18, sock.sh.y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tattered CRIMSON FRONT TABARD hanging strictly FROM BELOW THE WAIST BELT!
    const tabGrad = ctx.createLinearGradient(sock.hip.x, sock.hip.y, sock.hip.x, sock.hip.y + 56);
    tabGrad.addColorStop(0, '#a33224');
    tabGrad.addColorStop(0.65, '#78211a');
    tabGrad.addColorStop(1, '#471210');
    ctx.fillStyle = tabGrad;
    ctx.strokeStyle = '#140909';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sock.hip.x - 11, sock.hip.y + 2);
    ctx.lineTo(sock.hip.x + 11, sock.hip.y + 2);
    ctx.lineTo(sock.hip.x + 14 + tSw * 0.65, sock.hip.y + 38);
    ctx.lineTo(sock.hip.x + 5 + tSw * 0.85, sock.hip.y + 50);
    ctx.lineTo(sock.hip.x + tSw * 0.5, sock.hip.y + 42);
    ctx.lineTo(sock.hip.x - 6 + tSw * 0.9, sock.hip.y + 56);
    ctx.lineTo(sock.hip.x - 13 + tSw * 0.65, sock.hip.y + 36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing hollow diamond sigil on crimson tabard!
    ctx.save();
    ctx.strokeStyle = ff > 0.2 ? '#ffe285' : '#ff9836';
    ctx.shadowColor = '#ff5a22';
    ctx.shadowBlur = 10 * intensity;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(sock.hip.x + tSw * 0.42, sock.hip.y + 14);
    ctx.lineTo(sock.hip.x + 5.5 + tSw * 0.42, sock.hip.y + 25);
    ctx.lineTo(sock.hip.x + tSw * 0.42, sock.hip.y + 36);
    ctx.lineTo(sock.hip.x - 5.5 + tSw * 0.42, sock.hip.y + 25);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Narrow cinched leather waist belt + antique circular bronze buckle (sits right AT the waist!)
    ctx.fillStyle = '#332018';
    ctx.strokeStyle = '#120a09';
    ctx.lineWidth = 2;
    ctx.fillRect(sock.hip.x - 14, sock.hip.y - 4, 28, 7.5);
    ctx.strokeRect(sock.hip.x - 14, sock.hip.y - 4, 28, 7.5);
    ctx.fillStyle = '#c49154';
    ctx.beginPath();
    ctx.arc(sock.hip.x, sock.hip.y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3a2216';
    ctx.beginPath();
    ctx.arc(sock.hip.x, sock.hip.y, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // ===== LEFT ARM — LANTERN GRIP =====
    drawTwoBoneLimb(ctx, { x: sock.sh.x + 16, y: sock.sh.y + 8 }, sock.lElbow, sock.lHand, 6.2, '#120b0c');
    ctx.fillStyle = '#2a1210';
    ctx.beginPath();
    ctx.arc(sock.lHand.x, sock.lHand.y, 5, 0, Math.PI * 2);
    ctx.fill();

    // ===== HEAD: NECK, IVORY SHADED SKULL, CRACKS, SIGIL, GLOWING EYES, ROARING SIDE FLAME =====
    drawTwoBoneLimb(ctx, sock.sh, { x: sock.sh.x, y: sock.sh.y - 6 }, { x: sock.sh.x, y: sock.sh.y - 12 }, 6.4, '#120b0c');
    ctx.save();
    ctx.translate(sock.sh.x, sock.sh.y - 32);

    // Multi-layered roaring flame curling organically off upper-right temple!
    drawFlameCluster(ctx, 11, -18, 0.72 + ff * 0.25, 0.28, time, intensity);

    // Pale bone-ivory shaded skull with warm orange fire-bounce rim!
    const skGrad = ctx.createRadialGradient(-9, -8, 4, 0, 0, 30);
    skGrad.addColorStop(0, '#f8efe4');
    skGrad.addColorStop(0.68, '#dfd0c2');
    skGrad.addColorStop(0.92, '#b09a88');
    skGrad.addColorStop(1, '#e89862'); // warm firelight bounce rim
    ctx.fillStyle = this.hitFlash > 0 ? '#fff5dc' : skGrad;
    ctx.strokeStyle = '#160d0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 27.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Branching hairline skull cracks
    ctx.strokeStyle = 'rgba(48, 26, 20, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(12, -23);
    ctx.lineTo(8, -12);
    ctx.lineTo(14, -4);
    ctx.moveTo(-16, 10);
    ctx.lineTo(-10, 14);
    ctx.stroke();

    // Hollow crimson diamond forehead flame sigil (exact ashen_keeper.jpg!)
    ctx.save();
    ctx.strokeStyle = ff > 0.35 ? '#ffb838' : '#d6331e';
    ctx.shadowColor = '#ff381e';
    ctx.shadowBlur = 10 * intensity;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.quadraticCurveTo(6.5, -13, 0, -5);
    ctx.quadraticCurveTo(-6.5, -13, 0, -23);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(0, -1);
    ctx.stroke();
    ctx.restore();

    // Sharp glowing red almond eyes (molten yellow-white core in Casting / Final Flame!)
    ctx.fillStyle = '#1e0a09';
    ctx.beginPath();
    ctx.ellipse(-9.5, 4, 7.8, 4.8, 0.24, 0, Math.PI * 2);
    ctx.ellipse(9.5, 4, 7.8, 4.8, -0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = ff > 0.25 ? '#ffae38' : '#ff301a';
    ctx.shadowBlur = 14 * intensity;
    ctx.fillStyle = ff > 0.45 ? '#ffe484' : '#ff4222';
    ctx.beginPath();
    ctx.ellipse(-9.5, 4, 5.2, 3.0, 0.24, 0, Math.PI * 2);
    ctx.ellipse(9.5, 4, 5.2, 3.0, -0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mouth: stern grimace (opens slightly with glowing ember jaw in Final Flame!)
    if (ff > 0.45) {
      ctx.fillStyle = '#240b09';
      ctx.strokeStyle = '#ff6b28';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-9, 15);
      ctx.lineTo(-4, 19);
      ctx.lineTo(0, 15);
      ctx.lineTo(4, 19);
      ctx.lineTo(9, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#2a1612';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-6, 16);
      ctx.quadraticCurveTo(0, 12.5, 6, 16);
      ctx.stroke();
    }
    ctx.restore();

    // Optional debug bone-hierarchy overlay for Test Lab!
    if (showBones) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sock.hip.x, sock.hip.y);
      ctx.lineTo(sock.sh.x, sock.sh.y);
      ctx.lineTo(sock.sh.x, sock.sh.y - 32);
      ctx.moveTo(sock.sh.x - 16, sock.sh.y + 8);
      ctx.lineTo(sock.clawElbow.x, sock.clawElbow.y);
      ctx.lineTo(sock.clawHand.x, sock.clawHand.y);
      ctx.moveTo(sock.sh.x + 16, sock.sh.y + 8);
      ctx.lineTo(sock.lElbow.x, sock.lElbow.y);
      ctx.lineTo(sock.lHand.x, sock.lHand.y);
      ctx.stroke();
      ctx.setLineDash([]);
      [sock.hip, sock.sh, sock.clawElbow, sock.clawHand, sock.lElbow, sock.lHand].forEach((pt) => {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    ctx.restore(); // exit Keeper root transform

    // ===== LANTERN_SYSTEM (WORLD SPACE: real multi-link Verlet chain + hexagonal ornate lantern!) =====
    if (this.chain.length >= 2) {
      ctx.save();
      for (let i = 1; i < this.chain.length; i++) {
        const a = this.chain[i - 1];
        const b = this.chain[i];
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const len = Math.hypot(b.x - a.x, b.y - a.y) * 0.58;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.strokeStyle = i % 2 === 0 ? '#5c4132' : '#2f1e18';
        ctx.lineWidth = 2.6 * this.scale;
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(3, len), (i % 2 === 0 ? 3.2 : 1.7) * this.scale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Ornate hexagonal temple lantern hanging along final chain link tangent!
      const prev = this.chain[this.chain.length - 2];
      const tip = this.chain[this.chain.length - 1];
      const lAng = Math.atan2(tip.y - prev.y, tip.x - prev.x) - Math.PI * 0.5;
      ctx.translate(tip.x, tip.y);
      ctx.rotate(lAng * 0.72);
      ctx.scale(this.scale, this.scale);

      // Radiant warm lantern bloom
      const glowR = (42 + Math.sin(time * 12) * 5) * intensity;
      const lGlow = ctx.createRadialGradient(0, 22, 3, 0, 22, glowR);
      lGlow.addColorStop(0, 'rgba(255, 246, 198, 0.9)');
      lGlow.addColorStop(0.38, 'rgba(255, 134, 34, 0.55)');
      lGlow.addColorStop(1, 'rgba(255, 62, 16, 0)');
      ctx.fillStyle = lGlow;
      ctx.beginPath();
      ctx.arc(0, 22, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Domed bronze cap & loop
      ctx.fillStyle = '#4e3325';
      ctx.strokeStyle = '#140b09';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.quadraticCurveTo(-12, -2, 0, -4);
      ctx.quadraticCurveTo(12, -2, 16, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing stained-amber glass body
      const paneGrad = ctx.createLinearGradient(0, 10, 0, 42);
      paneGrad.addColorStop(0, '#ffd45e');
      paneGrad.addColorStop(0.65, '#ff8e26');
      paneGrad.addColorStop(1, '#c93818');
      ctx.fillStyle = paneGrad;
      ctx.beginPath();
      ctx.moveTo(-13, 10);
      ctx.lineTo(13, 10);
      ctx.lineTo(10, 40);
      ctx.lineTo(-10, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Flickering inner flame core
      const fT = Math.sin(time * 16) * 2.5;
      ctx.fillStyle = '#fffce0';
      ctx.beginPath();
      ctx.moveTo(-5, 36);
      ctx.quadraticCurveTo(0, 12 + fT, 5, 36);
      ctx.closePath();
      ctx.fill();

      // Curved wrought-iron vertical cage ribs & bottom finial
      ctx.strokeStyle = '#24140e';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-5, 10);
      ctx.quadraticCurveTo(-6, 25, -4, 40);
      ctx.moveTo(5, 10);
      ctx.quadraticCurveTo(6, 25, 4, 40);
      ctx.stroke();
      ctx.fillStyle = '#4e3325';
      ctx.beginPath();
      ctx.moveTo(-12, 40);
      ctx.lineTo(12, 40);
      ctx.lineTo(0, 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    // Rising ambient embers
    for (const e of this.embers) {
      const a = Math.max(0, 1 - e.life / e.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
