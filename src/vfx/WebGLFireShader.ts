/**
 * Hardware-Accelerated WebGL2 GLSL Volumetric FBM Fire & Meteor Plasma Engine.
 * Pre-bakes a 16-frame 96x96 WebGL2 FBM flame sprite atlas into 2D offscreen tiles
 * once at initialization so runtime `drawFirePlume()` calls perform pure 2D-to-2D
 * cached texture blits with ZERO per-frame WebGL->Canvas2D synchronization stalls!
 */

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision mediump float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.54;
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = p * 2.06 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  float h = uv.y;
  float shearX = uv.x - 0.5;
  float halfWidth = mix(0.36, 0.08, pow(h, 0.72));
  float radial = abs(shearX) / max(0.05, halfWidth);

  vec2 flow = vec2(shearX * 4.2, h * 3.8 - u_time * 3.1);
  float n1 = fbm(flow);
  float n2 = fbm(flow * 2.1 - vec2(u_time * 0.8, u_time * 4.6));
  float turb = n1 * 0.65 + n2 * 0.35;

  float shape = (1.0 - radial * 0.92) * (1.0 - pow(h, 1.35)) + (turb - 0.44) * (0.68 + h * 0.45);
  shape *= smoothstep(0.0, 0.12, h);

  float sparkGrid = hash(floor(vec2(uv.x * 26.0 + sin(u_time * 2.0 + h * 5.0), (h - u_time * 1.45) * 26.0)));
  float sparks = step(0.985, sparkGrid) * (1.0 - radial * 0.7) * (1.0 - h * 0.5);

  float heat = clamp(shape * 1.45, 0.0, 1.55);
  float alpha = smoothstep(0.06, 0.38, heat + sparks * 0.55);

  vec3 cSmoke = vec3(0.28, 0.04, 0.02);
  vec3 cRed   = vec3(0.86, 0.17, 0.05);
  vec3 cOrange= vec3(1.00, 0.48, 0.10);
  vec3 cGold  = vec3(1.00, 0.84, 0.36);
  vec3 cCore  = vec3(1.00, 0.98, 0.86);

  vec3 col = mix(cSmoke, cRed, smoothstep(0.05, 0.32, heat));
  col = mix(col, cOrange, smoothstep(0.28, 0.64, heat));
  col = mix(col, cGold, smoothstep(0.58, 0.96, heat));
  col = mix(col, cCore, smoothstep(0.92, 1.32, heat));
  col += vec3(1.0, 0.78, 0.35) * sparks * 1.5;

  float distC = length(vec2((uv.x - 0.5) * 1.2, (uv.y - 0.35) * 1.0));
  float glow = exp(-distC * 3.8) * 0.36;
  col += vec3(0.95, 0.36, 0.08) * glow;
  alpha = clamp(max(alpha, glow * 0.9), 0.0, 1.0);

  outColor = vec4(col * alpha, alpha);
}`;

const TILE_SIZE = 96;
const FRAME_COUNT = 16;

class WebGLFireRenderer {
  private frames: HTMLCanvasElement[] = [];
  private initialized = false;

  private ensureBaked(): void {
    if (this.initialized || typeof document === 'undefined') return;
    this.initialized = true;

    const glCanvas = document.createElement('canvas');
    glCanvas.width = TILE_SIZE;
    glCanvas.height = TILE_SIZE;
    const gl = glCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });

    if (gl) {
      const compile = (type: number, src: string): WebGLShader | null => {
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
      const prog = vs && fs ? gl.createProgram() : null;
      if (prog && vs && fs) {
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          const buf = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
          const loc = gl.getAttribLocation(prog, 'a_pos');
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
          gl.useProgram(prog);
          const uTime = gl.getUniformLocation(prog, 'u_time');
          gl.viewport(0, 0, TILE_SIZE, TILE_SIZE);

          // Pre-bake 16 distinct turbulent frames into plain 2D canvases ONCE!
          for (let i = 0; i < FRAME_COUNT; i++) {
            gl.clearColor(0, 0, 0, 0);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.uniform1f(uTime, i * 0.14);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

            const tile = document.createElement('canvas');
            tile.width = TILE_SIZE;
            tile.height = TILE_SIZE;
            const tctx = tile.getContext('2d');
            if (tctx) tctx.drawImage(glCanvas, 0, 0);
            this.frames.push(tile);
          }

          // Release temporary WebGL resources immediately
          gl.deleteBuffer(buf);
          gl.deleteProgram(prog);
          gl.deleteShader(vs);
          gl.deleteShader(fs);
          return;
        }
      }
    }

    // Pure Canvas2D cached procedural fallback if WebGL2 unavailable
    for (let i = 0; i < 8; i++) {
      const tile = document.createElement('canvas');
      tile.width = TILE_SIZE;
      tile.height = TILE_SIZE;
      const tctx = tile.getContext('2d');
      if (tctx) {
        const g = tctx.createRadialGradient(48, 56, 6, 48, 48, 44);
        g.addColorStop(0, 'rgba(255, 245, 188, 0.95)');
        g.addColorStop(0.45, 'rgba(255, 118, 28, 0.72)');
        g.addColorStop(1, 'rgba(180, 28, 10, 0)');
        tctx.fillStyle = g;
        tctx.beginPath();
        tctx.ellipse(48 + Math.sin(i * 0.8) * 4, 52, 26, 40, 0, 0, Math.PI * 2);
        tctx.fill();
      }
      this.frames.push(tile);
    }
  }

  /** Blits a cached WebGL2 FBM fire plume sprite centered at (cx, baseY) rising upward at zero GPU-stall cost */
  drawFirePlume(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    width: number,
    height: number,
    time: number,
    wind = 0,
    intensity = 1.0,
    seed = 1.0,
    angle = 0
  ): void {
    this.ensureBaked();
    if (this.frames.length === 0) return;

    const rawIdx = Math.floor(Math.max(0, time * 18 + seed * 5.7));
    const frameIdx = rawIdx % this.frames.length;
    const mirrorX = Math.floor(seed) % 2 === 1 ? -1 : 1;
    const shear = Math.max(-0.45, Math.min(0.45, wind * 0.45));

    ctx.save();
    ctx.translate(cx, baseY);
    if (angle !== 0) ctx.rotate(angle);
    if (shear !== 0 || mirrorX < 0) ctx.transform(mirrorX, 0, shear, 1, 0, 0);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0.25, Math.min(1, intensity * 0.9));
    ctx.drawImage(this.frames[frameIdx], -width * 0.5, -height, width, height);
    ctx.restore();
  }
}

export const webglFire = new WebGLFireRenderer();
