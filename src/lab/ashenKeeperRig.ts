import gsap from 'gsap';
import { drawCastingMagicTendrils } from '../vfx/CombatEffects';
import { clamp, lerp, Vec2 } from '../rig/Skeleton2D';

/**
 * DEMON I — THE ASHEN KEEPER (Blender 5.3.1 Orthographic Sprite Atlas Integration)
 * Source Project: blender/ashen_keeper/ashen_keeper.blend
 * Exported Atlases: public/assets/characters/ashen_keeper/atlas_*.png + animations.json
 *
 * Drives all 4 canonical sheet poses (Front, Side, Back, Combat) and all 13 game actions
 * (Idle, Hover, Walk, Run, Turn, Attack, Block, Dodge, Hit, Fall, Death, CastFireball, FinalFlame)
 * with exact Blender-exported ground pivots, per-frame IK bone debug lines, collision boxes,
 * and world-space casting/lantern sockets.
 */

export type AshenKeeperState =
  | 'IDLE'
  | 'HOVER_MOVE'
  | 'WALK_MOVE'
  | 'RUN_MOVE'
  | 'TURN'
  | 'ATTACK'
  | 'BLOCK'
  | 'DODGE'
  | 'HIT'
  | 'FALL'
  | 'DEAD'
  | 'CAST_FIREBALL'
  | 'FINAL_FLAME';

export type AshenKeeperPoseMode = 'AUTO' | 'FRONT' | 'SIDE' | 'BACK' | 'COMBAT';
export type AshenKeeperLocomotion = 'GROUND_WALK' | 'HOVER';

export interface BlenderFrameMeta {
  atlas: string;
  x: number;
  y: number;
  w: number;
  h: number;
  pivotX: number;
  pivotY: number;
  castSocket: [number, number];
  lanternSocket: [number, number];
  headTopOffset: [number, number];
  pelvisOffset: [number, number];
  bones: Array<[number, number, number, number]>;
  collider: { cx: number; cy: number; hw: number; hh: number };
  sourceFrame: number;
}

export interface BlenderAnimDef {
  actionName: string;
  fps: number;
  loop: boolean;
  frames: BlenderFrameMeta[];
}

export interface BlenderCharacterManifest {
  characterId: string;
  sourceBlend: string;
  atlases: string[];
  baseDrawScale: number;
  pixelsPerMeter: number;
  animations: Record<string, BlenderAnimDef>;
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

const ASSET_BASE = './assets/characters/ashen_keeper';

class AshenKeeperAtlasStore {
  manifest: BlenderCharacterManifest | null = null;
  atlases = new Map<string, HTMLImageElement>();
  ready = false;
  private loading = false;

  ensureLoaded(): void {
    if (this.loading || this.ready || typeof window === 'undefined') return;
    this.loading = true;
    fetch(`${ASSET_BASE}/animations.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<BlenderCharacterManifest>;
      })
      .then((data) => {
        this.manifest = data;
        let remaining = data.atlases.length;
        if (remaining === 0) {
          this.ready = true;
          return;
        }
        data.atlases.forEach((atlasName) => {
          const img = new Image();
          img.onload = () => {
            remaining -= 1;
            if (remaining <= 0) this.ready = true;
          };
          img.onerror = () => {
            remaining -= 1;
            if (remaining <= 0) this.ready = true;
          };
          img.src = `${ASSET_BASE}/${atlasName}`;
          this.atlases.set(atlasName, img);
        });
      })
      .catch(() => {
        this.loading = false;
      });
  }
}

const ATLAS_STORE = new AshenKeeperAtlasStore();

export class AshenKeeperController {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  scale: number;
  facing: 1 | -1 = -1;

  state: AshenKeeperState = 'IDLE';
  poseMode: AshenKeeperPoseMode = 'AUTO';
  locomotion: AshenKeeperLocomotion = 'HOVER';
  finalFlame = false;
  finalFlameMix = 0;

  private animTime = 0;
  private actionTimer = 0;
  private castTimer = 0;
  private castCharge = 0;
  private castFired = false;
  private hitFlash = 0;
  private blocking = false;
  private running = false;

  castHandWorld: Vec2 = { x: 0, y: 0 };
  lanternHandWorld: Vec2 = { x: 0, y: 0 };

  private embers: KeeperEmber[] = [];
  private callbacks: AshenKeeperCastCallbacks = {};

  constructor(x: number, y: number, scale = 1.0, facing: 1 | -1 = -1) {
    this.x = x;
    this.y = y;
    this.scale = scale;
    this.facing = facing;
    ATLAS_STORE.ensureLoaded();
  }

  isAtlasReady(): boolean {
    return ATLAS_STORE.ready && ATLAS_STORE.manifest !== null;
  }

  reset(x: number, y: number, facing: 1 | -1 = -1): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.state = 'IDLE';
    this.animTime = 0;
    this.actionTimer = 0;
    this.castTimer = 0;
    this.castCharge = 0;
    this.castFired = false;
    this.hitFlash = 0;
    this.blocking = false;
    this.running = false;
    this.embers = [];
  }

  getCastCharge(): number {
    return this.castCharge;
  }

  getCastProgress(): number {
    return this.state === 'CAST_FIREBALL' ? clamp(this.castTimer / 2.45, 0, 1) : 0;
  }

  setCallbacks(cb: AshenKeeperCastCallbacks): void {
    this.callbacks = cb;
  }

  setBlocking(enabled: boolean): void {
    this.blocking = enabled;
    if (enabled && this.state !== 'DEAD') {
      this.state = 'BLOCK';
      this.actionTimer = 0;
    } else if (!enabled && this.state === 'BLOCK') {
      this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
    }
  }

  setRunning(enabled: boolean): void {
    this.running = enabled;
  }

  triggerCastFireball(): void {
    if (this.state === 'CAST_FIREBALL' || this.state === 'DEAD') return;
    this.state = 'CAST_FIREBALL';
    this.castTimer = 0;
    this.actionTimer = 0;
    this.castFired = false;
    this.vx = 0;
  }

  triggerAttack(): void {
    if (this.state === 'DEAD') return;
    this.state = 'ATTACK';
    this.actionTimer = 0;
  }

  triggerDodge(dir = -1): void {
    if (this.state === 'DEAD') return;
    this.state = 'DODGE';
    this.actionTimer = 0;
    this.vx = dir * 240;
  }

  triggerTurn(): void {
    if (this.state === 'DEAD') return;
    this.facing = this.facing === 1 ? -1 : 1;
    this.state = 'TURN';
    this.actionTimer = 0;
  }

  triggerFall(): void {
    if (this.state === 'DEAD') return;
    this.state = 'FALL';
    this.actionTimer = 0;
  }

  triggerDeath(): void {
    this.state = 'DEAD';
    this.actionTimer = 0;
    this.vx = 0;
    this.castCharge = 0;
  }

  triggerHit(dir = 1): void {
    if (this.state === 'DEAD') return;
    this.hitFlash = 0.25;
    this.vx = dir * 65;
    if (this.state !== 'CAST_FIREBALL') {
      this.state = 'HIT';
      this.actionTimer = 0;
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
  }

  getResolvedPose(): 'FRONT' | 'SIDE' | 'BACK' | 'COMBAT' {
    if (this.poseMode !== 'AUTO') return this.poseMode;
    if (this.state === 'CAST_FIREBALL' || this.finalFlameMix > 0.25) return 'COMBAT';
    if (Math.abs(this.vx) > 22) return 'SIDE';
    return 'COMBAT';
  }

  private resolveAnimationKey(): string {
    if (this.poseMode === 'FRONT') return 'pose_front';
    if (this.poseMode === 'SIDE') return 'pose_side';
    if (this.poseMode === 'BACK') return 'pose_back';
    if (this.poseMode === 'COMBAT') return this.finalFlame ? 'final_flame' : 'pose_combat';

    switch (this.state) {
      case 'CAST_FIREBALL':
        return 'cast_fireball';
      case 'ATTACK':
        return 'attack';
      case 'BLOCK':
        return 'block';
      case 'DODGE':
        return 'dodge';
      case 'TURN':
        return 'turn';
      case 'HIT':
        return 'hit';
      case 'FALL':
        return 'fall';
      case 'DEAD':
        return 'death';
      case 'FINAL_FLAME':
        return 'final_flame';
      case 'RUN_MOVE':
        return 'run';
      case 'WALK_MOVE':
        return this.finalFlame ? 'final_flame' : 'walk';
      case 'HOVER_MOVE':
        return this.finalFlame ? 'final_flame' : 'hover';
      case 'IDLE':
      default:
        if (this.finalFlame) return 'final_flame';
        return this.locomotion === 'HOVER' ? 'hover' : 'idle';
    }
  }

  private sampleFrame(): { animKey: string; frame: BlenderFrameMeta } | null {
    const manifest = ATLAS_STORE.manifest;
    if (!manifest) return null;
    const animKey = this.resolveAnimationKey();
    const anim = manifest.animations[animKey] ?? manifest.animations['idle'];
    if (!anim || anim.frames.length === 0) return null;

    if (anim.frames.length === 1) {
      return { animKey, frame: anim.frames[0] };
    }

    const totalDur = anim.frames.length / anim.fps;
    let t = anim.loop ? (this.animTime % totalDur) : Math.min(totalDur - 0.001, this.actionTimer);
    if (this.state === 'CAST_FIREBALL') {
      // Synchronize cast_fireball Blender frames directly with the 2.45s game fireball curve!
      t = clamp(this.castTimer / 2.45, 0, 0.999) * totalDur;
    }
    const idx = clamp(Math.floor((t / totalDur) * anim.frames.length), 0, anim.frames.length - 1);
    return { animKey, frame: anim.frames[idx] };
  }

  getColliderBox(): { x: number; y: number; hw: number; hh: number } {
    const sampled = this.sampleFrame();
    const manifest = ATLAS_STORE.manifest;
    if (!sampled || !manifest) {
      return { x: this.x, y: this.y - 120 * this.scale, hw: 44 * this.scale, hh: 120 * this.scale };
    }
    const s = manifest.baseDrawScale * this.scale;
    const c = sampled.frame.collider;
    return {
      x: this.x + c.cx * s * this.facing,
      y: this.y + c.cy * s,
      hw: c.hw * s,
      hh: c.hh * s,
    };
  }

  update(dt: number, time: number, moveInput = 0, moveSpeed = 165, autoFace = true): void {
    const safeDt = Math.min(dt, 0.05);
    if (safeDt <= 0) return;
    ATLAS_STORE.ensureLoaded();

    this.animTime += safeDt;
    this.actionTimer += safeDt;

    if (this.state === 'CAST_FIREBALL') {
      this.vx *= Math.pow(0.05, safeDt);
      this.castTimer += safeDt;
      const t = this.castTimer;
      if (t < 0.45) {
        this.castCharge = lerp(0, 0.25, t / 0.45);
      } else if (t < 1.5) {
        this.castCharge = lerp(0.25, 1.0, (t - 0.45) / 1.05);
      } else if (t < 1.8) {
        const p = (t - 1.5) / 0.3;
        this.castCharge = Math.max(0, 1 - p * 1.4);
        if (!this.castFired && p >= 0.48) {
          this.castFired = true;
          this.callbacks.onFireballLaunch?.(this.castHandWorld.x, this.castHandWorld.y);
        }
      } else if (t < 2.45) {
        this.castCharge = 0;
      } else {
        this.castCharge = 0;
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'ATTACK') {
      this.vx *= Math.pow(0.08, safeDt);
      if (this.actionTimer >= 0.62) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'DODGE') {
      this.vx *= Math.pow(0.25, safeDt);
      if (this.actionTimer >= 0.5) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'TURN') {
      this.vx *= Math.pow(0.1, safeDt);
      if (this.actionTimer >= 0.44) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'HIT') {
      this.vx *= Math.pow(0.08, safeDt);
      if (this.actionTimer >= 0.45) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'FALL') {
      this.vx *= Math.pow(0.3, safeDt);
      if (this.actionTimer >= 0.52) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    } else if (this.state === 'DEAD') {
      this.vx = 0;
    } else if (this.blocking) {
      this.vx *= Math.pow(0.08, safeDt);
      this.state = 'BLOCK';
    } else {
      const targetVx = moveInput * moveSpeed;
      this.vx += (targetVx - this.vx) * Math.min(1, safeDt * 7.2);
      if (Math.abs(moveInput) > 0.05) {
        if (autoFace) this.facing = moveInput > 0 ? 1 : -1;
        this.state = this.running || Math.abs(moveSpeed) >= 210
          ? 'RUN_MOVE'
          : this.locomotion === 'GROUND_WALK'
          ? 'WALK_MOVE'
          : 'HOVER_MOVE';
      } else if (Math.abs(this.vx) < 12) {
        this.state = this.finalFlame ? 'FINAL_FLAME' : 'IDLE';
      }
    }

    if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - safeDt);
    this.x += this.vx * safeDt;

    // Update live world-space sockets from exported Blender frame metadata
    const manifest = ATLAS_STORE.manifest;
    const sampled = this.sampleFrame();
    if (manifest && sampled) {
      const s = manifest.baseDrawScale * this.scale;
      this.castHandWorld = {
        x: this.x + sampled.frame.castSocket[0] * s * this.facing,
        y: this.y + sampled.frame.castSocket[1] * s,
      };
      this.lanternHandWorld = {
        x: this.x + sampled.frame.lanternSocket[0] * s * this.facing,
        y: this.y + sampled.frame.lanternSocket[1] * s,
      };
    } else {
      this.castHandWorld = { x: this.x - 42 * this.facing * this.scale, y: this.y - 125 * this.scale };
      this.lanternHandWorld = { x: this.x + 48 * this.facing * this.scale, y: this.y - 110 * this.scale };
    }

    // Rising ambient embers around crown, lantern & casting claw
    const showCrownFire =
      this.poseMode !== 'FRONT' &&
      this.poseMode !== 'BACK' &&
      this.state !== 'DEAD';
    const spawnRate = this.finalFlame ? 0.65 : this.castCharge > 0.1 ? 0.52 : showCrownFire ? 0.24 : 0.1;
    if (Math.random() < spawnRate && this.embers.length < 48) {
      const src = Math.random();
      const ex =
        src < 0.45 && showCrownFire
          ? this.x + (Math.random() - 0.5) * 32 * this.scale
          : src < 0.85
          ? this.lanternHandWorld.x + (Math.random() - 0.5) * 18 * this.scale
          : this.castHandWorld.x + (Math.random() - 0.5) * 14 * this.scale;
      const ey =
        src < 0.45 && showCrownFire
          ? this.y - 240 * this.scale
          : src < 0.85
          ? this.lanternHandWorld.y + 18 * this.scale
          : this.castHandWorld.y;
      this.embers.push({
        x: ex,
        y: ey,
        vx: (Math.random() - 0.5) * 24 - this.vx * 0.2,
        vy: -36 - Math.random() * 68,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.65,
        size: 1.5 + Math.random() * 2.2,
        color: Math.random() < 0.35 ? '#fff3b8' : Math.random() < 0.7 ? '#ff9432' : '#e03e1f',
      });
    }
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i];
      e.life += safeDt;
      e.x += (e.vx + Math.sin(time * 5 + i) * 10) * safeDt;
      e.y += e.vy * safeDt;
      if (e.life >= e.maxLife) this.embers.splice(i, 1);
    }
  }

  render(opts: AshenKeeperRenderOpts): void {
    const { ctx, groundY, time, showBones = false } = opts;
    const manifest = ATLAS_STORE.manifest;
    const sampled = this.sampleFrame();
    const atlasImg = sampled ? ATLAS_STORE.atlases.get(sampled.frame.atlas) : undefined;
    const ff = this.finalFlameMix;
    const intensity = 1 + ff * 0.55 + this.castCharge * 0.45;

    // 1. Ground contact shadow & lantern firelight reflection on stone
    const hoverDist = clamp(groundY - this.y, 0, 90);
    const shadowAlpha = clamp(0.62 - hoverDist * 0.004, 0.24, 0.62);
    ctx.save();
    ctx.fillStyle = `rgba(8, 4, 5, ${shadowAlpha})`;
    ctx.beginPath();
    ctx.ellipse(
      this.x,
      groundY + 3,
      (this.state === 'DEAD' ? 88 : 48) * this.scale,
      (8.5 - hoverDist * 0.03) * this.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    if (this.state !== 'DEAD') {
      const gPool = ctx.createRadialGradient(
        this.lanternHandWorld.x,
        groundY,
        4,
        this.lanternHandWorld.x,
        groundY,
        74 * this.scale
      );
      gPool.addColorStop(0, `rgba(255, 132, 42, ${0.24 + ff * 0.14})`);
      gPool.addColorStop(1, 'rgba(255, 72, 18, 0)');
      ctx.fillStyle = gPool;
      ctx.beginPath();
      ctx.ellipse(this.lanternHandWorld.x, groundY + 2, 74 * this.scale, 14 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Supernatural atmospheric aura (Final Flame / Cast Charge)
    if ((ff > 0.05 || this.castCharge > 0.05) && this.state !== 'DEAD') {
      ctx.save();
      const auraR = (115 + ff * 72 + this.castCharge * 86) * this.scale;
      const aura = ctx.createRadialGradient(
        this.x,
        this.y - 175 * this.scale,
        10,
        this.x,
        this.y - 175 * this.scale,
        auraR
      );
      aura.addColorStop(0, `rgba(255, 108, 32, ${0.14 + ff * 0.32 + this.castCharge * 0.36})`);
      aura.addColorStop(0.55, `rgba(148, 26, 16, ${0.1 + ff * 0.18})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(this.x, this.y - 175 * this.scale, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Draw Blender Orthographic Sprite Frame from Packed Atlas!
    if (manifest && sampled && atlasImg && atlasImg.complete && atlasImg.naturalWidth > 0) {
      const f = sampled.frame;
      const drawScale = manifest.baseDrawScale * this.scale;

      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.scale(this.facing * drawScale, drawScale);
      if (this.hitFlash > 0) {
        ctx.filter = `brightness(${1 + this.hitFlash * 3.5})`;
      }
      ctx.drawImage(atlasImg, f.x, f.y, f.w, f.h, -f.pivotX, -f.pivotY, f.w, f.h);
      ctx.restore();

      // Additive flickering glow over lantern cage & casting charge orb
      if (this.state !== 'DEAD') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lGlowR = (38 + Math.sin(time * 12) * 4) * intensity * this.scale;
        const lg = ctx.createRadialGradient(
          this.lanternHandWorld.x,
          this.lanternHandWorld.y + 20 * this.scale,
          2,
          this.lanternHandWorld.x,
          this.lanternHandWorld.y + 20 * this.scale,
          lGlowR
        );
        lg.addColorStop(0, 'rgba(255, 224, 130, 0.32)');
        lg.addColorStop(0.45, 'rgba(255, 110, 26, 0.22)');
        lg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(this.lanternHandWorld.x, this.lanternHandWorld.y + 20 * this.scale, lGlowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (this.castCharge > 0.04) {
        drawCastingMagicTendrils(ctx, this.castHandWorld.x, this.castHandWorld.y, this.castCharge, time);
      }

      // 4. Optional Blender IK Bone Skeleton Overlay (`Bones (B)`)
      if (showBones) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.scale(this.facing * drawScale, drawScale);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.0;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        f.bones.forEach(([x0, y0, x1, y1]) => {
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
        });
        ctx.stroke();
        ctx.setLineDash([]);
        f.bones.forEach(([x0, y0, x1, y1]) => {
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(x0, y0, 3.6, 0, Math.PI * 2);
          ctx.arc(x1, y1, 3.6, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }
    } else {
      // Lightweight placeholder pulse during async atlas decode (first ~1-2 frames)
      ctx.save();
      ctx.fillStyle = 'rgba(255, 120, 42, 0.22)';
      ctx.beginPath();
      ctx.ellipse(this.x, this.y - 120 * this.scale, 36 * this.scale, 95 * this.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Rising ambient embers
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
