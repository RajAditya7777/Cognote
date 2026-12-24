/**
 * Draws every planet on a page with one hidden WebGL canvas, then copies each picture to its own
 * canvas. Browsers allow only a few WebGL canvases, so one per notebook would not work.
 */
const VERTEX = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
const FRAGMENT = `precision highp float;
uniform vec2 uRes;
uniform float uSeed, uKind, uSpin, uTime, uRadius;
uniform vec3 uLight, uDeep, uBright, uAir;
float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float surface(vec3 q) {
  vec3 o = q + uSeed * 9.0 + 20.0;
  if (uKind < 0.5) { // gas: soft bands bent by storms
    float bend = fbm(o * 1.7 + vec3(0.0, uTime * 0.02, 0.0));
    return 0.5 + 0.5 * sin(q.y * (4.5 + uSeed * 10.0) + bend * 5.5) * (0.55 + 0.45 * fbm(vec3(o.x * 1.5, o.y * 9.0, o.z * 1.5)));
  }
  if (uKind < 1.5) return smoothstep(0.28, 0.72, fbm(o * 2.4 + fbm(o * 5.0) * 0.7)); // rock
  float w = fbm(o * 1.3 + vec3(0.0, 0.0, uTime * 0.015)); // ink: slow marbled swirls
  return smoothstep(0.2, 0.8, fbm(o * 1.8 + vec3(w * 3.4, w * 2.1, -w * 2.7)));
}
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / (uRes.y * uRadius);
  float r = length(p), px = 2.0 / (uRes.y * uRadius);
  vec2 way = p / max(r, 0.001);
  float facing = dot(way, normalize(uLight.xy + 0.0001));
  float side = length(uLight.xy);
  float air = exp(-max(r - 1.0, 0.0) * 6.5) * (0.10 + 0.75 * pow(max(facing * 0.5 + 0.5, 0.0), 3.0) * side);
  air *= smoothstep(1.0 / uRadius, 0.62 / uRadius, r);
  vec3 col = uAir * air;
  float alpha = max(col.r, max(col.g, col.b));
  if (r < 1.0 + px) {
    vec3 n = vec3(p, sqrt(max(1.0 - r * r, 0.0)));
    vec3 q = n; q.xy = turn(uSeed * 1.3 - 0.45) * q.xy; q.xz = turn(uSpin) * q.xz;
    float h = surface(q);
    float light = dot(n, uLight);
    float day = smoothstep(-0.12, 0.85, light);
    vec3 ground = mix(uDeep, uBright, h * h * 0.85 + 0.08);
    float rim = pow(1.0 - n.z, 2.6);
    vec3 body = ground * day * 1.25 + uDeep * 0.05;
    body += uAir * rim * (0.10 + 1.5 * smoothstep(-0.35, 0.6, light));
    body += vec3(1.0, 0.9, 1.0) * pow(rim, 3.0) * smoothstep(0.0, 0.8, light) * 0.8;
    body += (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 110.0;
    float edge = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
    col = mix(col, clamp(body, 0.0, 1.0), edge);
    alpha = mix(alpha, 1.0, edge);
  }
  gl_FragColor = vec4(col, alpha);
}`;

// deep, bright, air: all from Cognote's blue, violet and pink
const PALETTES = [
  [[0.05, 0.03, 0.42], [0.52, 0.55, 1.0], [0.30, 0.30, 1.0]],
  [[0.17, 0.03, 0.42], [0.86, 0.60, 1.0], [0.58, 0.28, 1.0]],
  [[0.30, 0.04, 0.40], [1.0, 0.70, 0.88], [0.86, 0.36, 0.95]],
  [[0.02, 0.10, 0.36], [0.50, 0.80, 1.0], [0.20, 0.46, 1.0]],
  [[0.10, 0.08, 0.26], [0.90, 0.87, 1.0], [0.55, 0.50, 1.0]],
];
const UNIFORMS = ['uRes', 'uSeed', 'uKind', 'uSpin', 'uTime', 'uRadius', 'uLight', 'uDeep', 'uBright', 'uAir'];
export const RADIUS = 0.56; // the planet's share of its canvas; the rest is room for moons
const MAX_MOONS = 9;

/** Turns a notebook's ID into looks that never change. */
export function planetLooks(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  // Scrambled again for each trait, so notebooks made one after another still look different.
  const pick = (salt) => {
    let x = Math.imul(h ^ salt, 0x9e3779b1);
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
    return ((x ^ (x >>> 13)) >>> 0) / 2 ** 32;
  };
  const from = PALETTES[Math.floor(pick(1) * PALETTES.length)];
  const to = PALETTES[Math.floor(pick(2) * PALETTES.length)];
  const share = pick(3) * 0.5;
  const palette = from.map((colour, i) => colour.map((v, k) => v + (to[i][k] - v) * share));
  return { seed: pick(4), kind: Math.floor(pick(5) * 3), palette };
}

const items = new Set();
let painter = null; // null: not tried yet, false: WebGL is not available
let handle = 0;
let last = 0;
let turnCount = 0;
let quality = 1; // goes down on devices that cannot keep up
let slowFrames = 0;
let slowTime = 0;
let slowBefore = 0;
let watching = true;

function createPainter() {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!gl) return false;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Planet shader', gl.getShaderInfoLog(shader));
      return false;
    }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  canvas.addEventListener('webglcontextlost', () => { painter = false; }, { once: true });
  return { canvas, gl, at: Object.fromEntries(UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)])) };
}

function paintBody(ctx, item, size) {
  const { looks: { seed, kind, palette }, light } = item;
  if (!painter) {
    // Without WebGL: a plain shaded ball in the same colours.
    const c = size / 2;
    const r = c * RADIUS;
    const rgb = (v) => `rgb(${v.map((x) => Math.round(x * 255)).join()})`;
    const fill = ctx.createRadialGradient(c + light[0] * r * 0.6, c - light[1] * r * 0.6, 0, c, c, r * 1.5);
    fill.addColorStop(0, rgb(palette[1]));
    fill.addColorStop(0.55, rgb(palette[0]));
    fill.addColorStop(1, '#02010d');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, 7);
    ctx.fill();
    return;
  }
  const { canvas, gl, at } = painter;
  if (canvas.width < size) canvas.width = canvas.height = size;
  gl.viewport(0, 0, size, size);
  gl.uniform2f(at.uRes, size, size);
  gl.uniform1f(at.uRadius, RADIUS);
  gl.uniform1f(at.uSeed, seed);
  gl.uniform1f(at.uKind, kind);
  gl.uniform1f(at.uSpin, item.spin);
  gl.uniform1f(at.uTime, item.clock);
  gl.uniform3fv(at.uLight, light);
  gl.uniform3fv(at.uDeep, palette[0]);
  gl.uniform3fv(at.uBright, palette[1]);
  gl.uniform3fv(at.uAir, palette[2]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.drawImage(canvas, 0, canvas.height - size, size, size, 0, 0, size, size);
}

function paintMoons(ctx, item, size, front) {
  const c = size / 2;
  const r = c * RADIUS;
  const count = Math.min(item.moons, MAX_MOONS);
  const tilt = -0.32 + item.looks.seed * 0.2;
  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(tilt);
  for (let i = 0; i < count; i++) {
    const lane = i % 3;
    const orbit = r * (1.32 + lane * 0.17);
    const flat = 0.2 + lane * 0.035;
    if (i < 3) {
      ctx.strokeStyle = `rgb(196 176 255 / ${(front ? 0.26 : 0.1) * item.dawn})`;
      ctx.lineWidth = Math.max(1, size / 900);
      ctx.beginPath();
      ctx.ellipse(0, 0, orbit, orbit * flat, 0, front ? 0 : Math.PI, front ? Math.PI : Math.PI * 2);
      ctx.stroke();
    }
    const angle = item.looks.seed * 6 + i * 2.4 + (item.orbit * 0.5) / (1 + lane * 0.4);
    if (Math.sin(angle) > 0 !== front) continue;
    const x = Math.cos(angle) * orbit;
    const y = Math.sin(angle) * orbit * flat;
    const m = r * (0.045 + ((i * 7) % 4) * 0.009) * (1 + Math.sin(angle) * 0.18) * item.dawn;
    const shade = ctx.createRadialGradient(x - m * 0.4, y - m * 0.4, 0, x, y, m);
    shade.addColorStop(0, '#fff');
    shade.addColorStop(0.5, '#cfc0ff');
    shade.addColorStop(1, '#4a34b8');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0, m), 0, 7);
    ctx.fill();
  }
  ctx.restore();
}

const ease = (x) => 1 - (1 - x) ** 3;

function paint(item, dt) {
  const { canvas, ctx } = item;
  item.clock += dt;
  item.dawn = item.still ? 1 : ease(Math.min(1, Math.max(0, item.clock - item.delay) / 2.4));
  item.warmth += ((item.active ? 1 : 0) - item.warmth) * Math.min(1, dt * 5);
  // A pushed planet keeps turning and slowly settles back to its own pace.
  item.push *= Math.exp(-dt * 1.4);
  item.spin += (0.07 + item.warmth * 0.25 + item.push) * dt;
  item.orbit += (0.35 + item.warmth * 0.5) * dt;
  for (const k of [0, 1]) item.lean[k] += (item.aim[k] - item.lean[k]) * Math.min(1, dt * 3);

  // Dawn: light starts behind the planet, as in an eclipse, and swings round to the side.
  const back = 2.75 - item.dawn * (1.75 + item.warmth * 0.35);
  const way = 2.45 + item.looks.seed * 0.25;
  const l = [Math.sin(back) * Math.cos(way) + item.lean[0], Math.sin(back) * Math.sin(way) + item.lean[1], Math.cos(back)];
  const length = Math.hypot(...l);
  item.light = l.map((v) => v / length);

  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  paintMoons(ctx, item, size, false);
  paintBody(ctx, item, size);
  paintMoons(ctx, item, size, true);
}

/** Lowers the sharpness a step after about a second of slow frames. */
function watchSpeed(gap) {
  if (!watching || gap <= 0 || gap > 0.12) return; // a long gap is a pause, not a slow device
  if (gap < 0.024) {
    slowFrames = slowTime = 0;
    return;
  }
  slowTime += gap;
  if (++slowFrames < 45) return;
  const pace = slowTime / slowFrames;
  slowFrames = slowTime = 0;
  if (slowBefore && pace > slowBefore * 0.85) {
    // Less detail did not help, so the screen itself runs slowly (battery saver). Go back to sharp.
    quality = 1;
    watching = false;
  } else {
    slowBefore = pace;
    quality *= 0.7;
    watching = quality > 0.4;
  }
  for (const item of items) item.resize();
}

function frame(now) {
  const gap = last ? (now - last) / 1000 : 0;
  last = now;
  turnCount++;
  watchSpeed(gap);
  let moving = false;
  let place = 0;
  for (const item of items) {
    if (!item.visible || !item.canvas.width) continue;
    if (item.still && !item.stale) continue;
    place++;
    item.owed += Math.min(0.05, gap);
    moving ||= !item.still;
    // Small planets that are just drifting take turns, which halves the work.
    const busy = item.stale || item.active || item.warmth > 0.02 || item.dawn < 1 || item.canvas.width > 700 * quality;
    if (!busy && (place + turnCount) % 2) continue;
    paint(item, item.owed);
    item.owed = 0;
    item.stale = false;
  }
  handle = moving ? requestAnimationFrame(frame) : 0;
}

function wake() {
  if (handle) return;
  last = 0;
  handle = requestAnimationFrame(frame);
}

/** Puts a planet on a canvas. Returns controls for hovering, tilting the light and spinning it. */
export function addPlanet(canvas, { id, moons, delay = 0 }) {
  painter ??= createPainter();
  const item = {
    canvas, moons, delay, ctx: canvas.getContext('2d'), looks: planetLooks(id), light: [0, 0, 1],
    clock: 0, dawn: 0, warmth: 0, push: 0, spin: 0, orbit: 0, lean: [0, 0], aim: [0, 0],
    owed: 0, active: false, visible: false, stale: true, still: matchMedia('(prefers-reduced-motion: reduce)').matches,
  };
  items.add(item);
  item.resize = () => {
    const size = Math.round(Math.min(1000, canvas.clientWidth * Math.min(devicePixelRatio || 1, 2)) * quality);
    if (!size || size === canvas.width) return;
    canvas.width = canvas.height = size;
    item.stale = true;
    wake();
  };
  const resizer = new ResizeObserver(item.resize);
  resizer.observe(canvas);
  const watcher = new IntersectionObserver(([entry]) => {
    item.visible = entry.isIntersecting;
    if (item.visible) wake();
  }, { rootMargin: '80px' });
  watcher.observe(canvas);
  return {
    hover: (on) => { item.active = on; },
    aim: (x, y) => { item.aim = [x, y]; },
    drag: (angle, speed) => { item.spin += angle; item.push = speed; },
    remove() {
      items.delete(item);
      resizer.disconnect();
      watcher.disconnect();
    },
  };
}
