/**
 * Hardware-Accelerated WebGL2 GLSL Volumetric FBM Fire & Meteor Plasma Shader Engine.
 * Renders multi-octave turbulent buoyancy flames with blackbody thermal ramp,
 * directional wind shear (reacts to character movement), embedded ember sparks,
 * and soft radial firelight bloom onto a fast offscreen GPU buffer that composites
 * in exact Z-order inside any 2D Canvas character or scene!
 */

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 outColor;

uniform float u_time;
uniform float u_wind;
uniform float u_intensity;
uniform float u_seed;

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
  for (int i = 0; i < 5; i++) {
    v += amp * noise(p);
    p = p * 2.06 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return v;
}

void main() {
  // v_uv.y = 0 at bottom (fire root), 1 at top (rising tips)
  vec2 uv = v_uv;
  float h = uv.y;

  // Apply velocity wind shear increasing with height
  float shearX = (uv.x - 0.5) - u_wind * h * h * 0.55;
  // Taper into irregular licking tongues toward top
  float halfWidth = mix(0.36, 0.08, pow(h, 0.72));
  float radial = abs(shearX) / max(0.05, halfWidth);

  // Rising multi-octave turbulent displacement
  vec2 flow = vec2(shearX * 4.2 + u_seed * 3.1, h * 3.8 - u_time * 3.1);
  float n1 = fbm(flow);
  float n2 = fbm(flow * 2.1 - vec2(u_time * 0.8, u_time * 4.6));
  float turb = n1 * 0.65 + n2 * 0.35;

  // Carve ragged flame shape & detached rising lick wisps
  float shape = (1.0 - radial * 0.92) * (1.0 - pow(h, 1.35)) + (turb - 0.44) * (0.68 + h * 0.45);
  shape *= smoothstep(0.0, 0.12, h);

  // Rising GPU spark grains inside fire column
  float sparkGrid = hash(floor(vec2(uv.x * 28.0 + sin(u_time * 2.0 + h * 5.0), (h - u_time * 1.45) * 28.0)));
  float sparks = step(0.986, sparkGrid) * (1.0 - radial * 0.7) * (1.0 - h * 0.5);

  float heat = clamp(shape * 1.45 * u_intensity, 0.0, 1.6);
  float alpha = smoothstep(0.06, 0.38, heat + sparks * 0.55);

  // Physical dark-fantasy blackbody ember gradient
  vec3 cSmoke = vec3(0.28, 0.04, 0.02);
  vec3 cRed   = vec3(0.86, 0.17, 0.05);
  vec3 cOrange= vec3(1.00, 0.48, 0.10);
  vec3 cGold  = vec3(1.00, 0.84, 0.36);
  vec3 cCore  = vec3(1.00, 0.98, 0.86);

  vec3 col = mix(cSmoke, cRed, smoothstep(0.05, 0.32, heat));
  col = mix(col, cOrange, smoothstep(0.28, 0.64, heat));
  col = mix(col, cGold, smoothstep(0.58, 0.96, heat));
  col = mix(col, cCore, smoothstep(0.92, 1.32, heat));
  col += vec3(1.0, 0.78, 0.35) * sparks * 1.6;

  // Soft outer amber aura halo
  float distC = length(vec2((uv.x - 0.5) * 1.2, (uv.y - 0.35) * 1.0));
  float glow = exp(-distC * 3.8) * 0.36 * u_intensity;
  col += vec3(0.95, 0.36, 0.08) * glow;
  alpha = clamp(max(alpha, glow * 0.9), 0.0, 1.0);

  outColor = vec4(col * alpha, alpha);
}`;

class WebGLFireRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uWind: WebGLUniformLocation | null = null;
  private uInt: WebGLUniformLocation | null = null;
  private uSeed: WebGLUniformLocation | null = null;
  private ready = false;
  private failed = false;

  private ensureInit(): boolean {
    if (this.ready) return true;
    if (this.failed || typeof document === 'undefined') return false;

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const gl = c.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) {
      this.failed = true;
      return false;
    }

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
    if (!vs || !fs) {
      this.failed = true;
      return false;
    }

    const prog = gl.createProgram();
    if (!prog) {
      this.failed = true;
      return false;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.failed = true;
      return false;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    gl.useProgram(prog);
    this.uTime = gl.getUniformLocation(prog, 'u_time');
    this.uWind = gl.getUniformLocation(prog, 'u_wind');
    this.uInt = gl.getUniformLocation(prog, 'u_intensity');
    this.uSeed = gl.getUniformLocation(prog, 'u_seed');
    this.canvas = c;
    this.gl = gl;
    this.prog = prog;
    this.ready = true;
    return true;
  }

  /** Renders a live WebGL2 turbulent fire plume centered at (cx, baseY) rising upward */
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
    if (!this.ensureInit() || !this.gl || !this.canvas || !this.prog) {
      // Fallback soft radial volumetric fire if WebGL2 unavailable
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.rotate(angle);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, -height * 0.4, width * 0.08, 0, -height * 0.45, height * 0.65);
      g.addColorStop(0, 'rgba(255, 245, 188, 0.9)');
      g.addColorStop(0.4, 'rgba(255, 118, 28, 0.72)');
      g.addColorStop(1, 'rgba(180, 28, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, -height * 0.45, width * 0.45, height * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const gl = this.gl;
    gl.viewport(0, 0, 256, 256);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.prog);
    gl.uniform1f(this.uTime, time);
    gl.uniform1f(this.uWind, wind);
    gl.uniform1f(this.uInt, intensity);
    gl.uniform1f(this.uSeed, seed);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    ctx.save();
    ctx.translate(cx, baseY);
    if (angle !== 0) ctx.rotate(angle);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.canvas, -width * 0.5, -height, width, height);
    ctx.restore();
  }
}

export const webglFire = new WebGLFireRenderer();
