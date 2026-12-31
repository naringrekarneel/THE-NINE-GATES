import Matter from 'matter-js';

export interface RigidDebris {
  body: Matter.Body;
  w: number;
  h: number;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
  kind: 'wood' | 'stone' | 'spear';
}

const MAX_DEBRIS = 42;

/**
 * Lightweight Matter.js 2D rigid-body world for Chapter 1 courtyard debris, dropped spear,
 * radial meteor explosion blast, and Demon Guard slam shockwaves.
 * Capped body count keeps frame times locked at 60 FPS on desktop and mobile.
 */
export class CourtyardPhysicsWorld {
  readonly engine: Matter.Engine;
  readonly world: Matter.World;
  readonly floorY: number;
  readonly debris: RigidDebris[] = [];
  private spearBody: RigidDebris | null = null;

  constructor(floorY: number, leftWall: number, rightWall: number) {
    this.floorY = floorY;
    this.engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.95, scale: 0.001 },
      positionIterations: 6,
      velocityIterations: 4,
    });
    this.world = this.engine.world;

    const floor = Matter.Bodies.rectangle(640, floorY + 26, 1600, 52, {
      isStatic: true,
      friction: 0.72,
      restitution: 0.25,
    });
    const left = Matter.Bodies.rectangle(leftWall - 40, floorY - 300, 80, 900, {
      isStatic: true,
    });
    const right = Matter.Bodies.rectangle(rightWall + 40, floorY - 300, 80, 900, {
      isStatic: true,
    });
    Matter.Composite.add(this.world, [floor, left, right]);
  }

  step(dtSeconds: number): void {
    const clampedMs = Math.min(33.33, Math.max(1, dtSeconds * 1000));
    Matter.Engine.update(this.engine, clampedMs);

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      if (d.kind === 'spear') continue; // Dropped spear remains resting on battlefield!
      d.life += dtSeconds;
      if (d.life >= d.maxLife) {
        Matter.Composite.remove(this.world, d.body);
        this.debris.splice(i, 1);
      }
    }
  }

  spawnDebrisBurst(x: number, y: number, count: number, kind: 'wood' | 'stone'): void {
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= MAX_DEBRIS) {
        const idx = this.debris.findIndex((item) => item.kind !== 'spear');
        if (idx >= 0) {
          Matter.Composite.remove(this.world, this.debris[idx].body);
          this.debris.splice(idx, 1);
        }
      }
      const w = kind === 'stone' ? 10 + Math.random() * 14 : 12 + Math.random() * 20;
      const h = kind === 'stone' ? 7 + Math.random() * 8 : 4 + Math.random() * 6;
      const body = Matter.Bodies.rectangle(
        x + (Math.random() - 0.5) * 76,
        y + (Math.random() - 0.5) * 48,
        w,
        h,
        {
          density: kind === 'stone' ? 0.0042 : 0.0018,
          friction: kind === 'stone' ? 0.85 : 0.58,
          frictionAir: 0.015,
          restitution: kind === 'stone' ? 0.22 : 0.34,
          angle: Math.random() * Math.PI,
        }
      );
      const speedX = (Math.random() - 0.65) * 14;
      const speedY = -6 - Math.random() * 10;
      Matter.Body.setVelocity(body, { x: speedX, y: speedY });
      Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.42);
      Matter.Composite.add(this.world, body);
      this.debris.push({
        body,
        w,
        h,
        color:
          kind === 'stone'
            ? i % 2 === 0
              ? '#52443e'
              : '#302521'
            : Math.random() < 0.32
            ? '#c49746'
            : '#724426',
        stroke: '#18100c',
        life: 0,
        maxLife: kind === 'stone' ? 3.8 + Math.random() * 1.4 : 2.8 + Math.random() * 1.2,
        kind,
      });
    }
  }

  spawnDroppedSpear(x: number, y: number): void {
    this.removeDroppedSpear();
    const body = Matter.Bodies.rectangle(x, y, 136, 8, {
      density: 0.0022,
      friction: 0.68,
      frictionAir: 0.012,
      restitution: 0.28,
      angle: 0.35,
    });
    Matter.Body.setVelocity(body, { x: -7.5, y: -9.5 });
    Matter.Body.setAngularVelocity(body, -0.26);
    Matter.Composite.add(this.world, body);
    const entry: RigidDebris = {
      body,
      w: 136,
      h: 8,
      color: '#6f4b2e',
      stroke: '#18100a',
      life: 0,
      maxLife: 9999,
      kind: 'spear',
    };
    this.spearBody = entry;
    this.debris.push(entry);
  }

  removeDroppedSpear(): void {
    if (!this.spearBody) return;
    Matter.Composite.remove(this.world, this.spearBody.body);
    const idx = this.debris.indexOf(this.spearBody);
    if (idx >= 0) this.debris.splice(idx, 1);
    this.spearBody = null;
  }

  /** Radial blast force pushing nearby loose debris & dropped spear outward from impact point */
  applyRadialBlast(originX: number, originY: number, radius: number, strength: number): void {
    for (const d of this.debris) {
      const dx = d.body.position.x - originX;
      const dy = d.body.position.y - originY;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < radius) {
        const falloff = 1 - dist / radius;
        const fx = (dx / dist) * strength * falloff;
        const fy = (dy / dist - 0.55) * strength * falloff;
        Matter.Body.applyForce(d.body, d.body.position, { x: fx, y: fy });
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const d of this.debris) {
      const fade =
        d.kind === 'spear'
          ? 1
          : d.life < d.maxLife * 0.72
          ? 1
          : Math.max(0, 1 - (d.life - d.maxLife * 0.72) / (d.maxLife * 0.28));
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(d.body.position.x, d.body.position.y);
      ctx.rotate(d.body.angle);

      if (d.kind === 'spear') {
        ctx.fillStyle = '#6f4b2e';
        ctx.strokeStyle = '#18100a';
        ctx.lineWidth = 2;
        ctx.fillRect(-58, -3.5, 112, 7);
        ctx.strokeRect(-58, -3.5, 112, 7);
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(54, -7);
        ctx.lineTo(80, 0);
        ctx.lineTo(54, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = d.color;
        ctx.strokeStyle = d.stroke;
        ctx.lineWidth = 1.6;
        ctx.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
        ctx.strokeRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
      }
      ctx.restore();
    }
  }

  clear(): void {
    for (const d of this.debris) {
      Matter.Composite.remove(this.world, d.body);
    }
    this.debris.length = 0;
    this.spearBody = null;
  }

  destroy(): void {
    this.clear();
    Matter.World.clear(this.world, false);
    Matter.Engine.clear(this.engine);
  }
}
