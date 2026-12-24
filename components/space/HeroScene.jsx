'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { INTRO_RADIUS, INTRO_Y, finishIntro } from './intro';
import ShaderCanvas from './ShaderCanvas';

const WORD = 'COGNOTE';

// Lengths are in ring radii, with the ring's final centre at the origin and y pointing down.
const FRAGMENT = `
uniform vec2 uCentre;
uniform float uRadius;
uniform vec3 uIntro;     // centre and radius of the small ring it grows from, in pixels
uniform sampler2D uText;
uniform vec4 uTextBox;   // x, y, width, height in pixels
uniform float uFont;     // letter size in pixels
uniform float uGap;      // distance between letters in pixels
uniform float uPhone;    // 1 on upright phones, where the screen shows only the lower part of the ring
uniform vec4 uPointer;   // position, then smear direction, in pixels

float ease(float a, float b, float t) { t = clamp((t - a) / (b - a), 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0); }

float letters(vec2 p) {
  vec2 uv = (p - uTextBox.xy) / uTextBox.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
  return texture2D(uText, uv).r;
}

float liquidText(vec2 p) {
  float mid = uTextBox.x + uTextBox.z * 0.5;
  float spread = 1.0 + 0.3 * (1.0 - ease(0.6, 2.8, uTime));
  vec2 q = vec2(mid + (p.x - mid) / spread, p.y);
  if (q.y < uTextBox.y || q.y > uTextBox.y + uTextBox.w) return 0.0;

  // Every letter condenses at its own moment.
  float index = floor((q.x - mid) / uGap + 0.5);
  float delay = 0.55 + 0.6 * hash(vec2(index + 9.0, 3.7));
  float settled = ease(delay, delay + 2.1, uTime);
  float shown = smoothstep(delay, delay + 0.5, uTime);

  vec2 flow = vec2(noise(q / uFont * 1.9 + uTime * 0.5), noise(q / uFont * 1.9 + 31.0 - uTime * 0.4)) - 0.5;
  vec2 smear = flow * uFont * 2.3 * pow(1.0 - settled, 1.4);
  vec2 away = (p - uPointer.xy) / (uFont * 0.75);
  smear += (uPointer.zw + flow * length(uPointer.zw) * 1.6) * exp(-dot(away, away));

  float sum = 0.0;
  for (int i = 0; i < 12; i++) sum += letters(q + smear * (0.35 + 0.65 * float(i) / 11.0));
  return clamp(sum / 12.0 * (1.0 + 0.9 * (1.0 - settled)), 0.0, 1.0) * shown;
}

void main() {
  vec2 p = pixel();
  vec2 q = (p - uCentre) / uRadius;
  float px = 1.0 / uRadius;

  // The small ring of the intro grows into the big one, rising from its lowest point, while its light builds up.
  // It stays put for the first moment, while the drawn ring fades out on top of it.
  float grown = smoothstep(0.0, 1.0, pow(clamp((uTime - 0.2) / 2.2, 0.0, 1.0), 0.8));
  float light = smoothstep(0.7, 2.6, uTime);
  float size = uIntro.z * pow(uRadius / uIntro.z, grown); // in pixels; equal steps look like equal growth
  float radius = size / uRadius;
  vec2 r = (p - mix(uIntro.xy, uCentre, (size - uIntro.z) / (uRadius - uIntro.z))) / uRadius;
  float len = length(r);
  float turn = len / radius;
  // 1 at the bottom of the ring, 0 at the sides; softened near the centre, where direction means little
  float low = r.y / radius / mix(0.9, turn, smoothstep(0.0, 0.9, turn));
  float lift = pow(smoothstep(0.98, mix(-0.02, 0.66, uPhone), low), 1.7);
  float d = abs(len - radius);
  // Upright phones would show the whole circle, cut off at the sides; there it fades into the dark towards the top.
  float shown = mix(1.0, smoothstep(-0.5, 0.45, r.y / radius), uPhone * grown);
  float inside = smoothstep(0.0, 0.02, radius - len);

  vec3 col = vec3(0.004, 0.002, 0.045);
  float reach = lift * light;
  float thick = 0.0022 + 0.047 * reach + 0.5 * px * (1.0 - grown);
  col += vec3(0.02, 0.03, 1.0) * exp(-d / (0.06 + mix(0.42, 0.2, uPhone) * reach)) * (0.22 + 0.95 * reach) * shown;
  col += vec3(0.005, 0.005, 0.42) * exp(-pow(dot(q, q) - 0.9, 2.0) * 1.1) * smoothstep(0.95, -0.2, q.y) * light * shown;
  col += vec3(0.5, 0.2, 1.0) * exp(-max(d - thick, 0.0) / (0.02 + 0.075 * reach)) * (0.4 + 0.75 * reach) * shown;
  col += vec3(0.75, 0.2, 0.75) * exp(-max(d - thick, 0.0) / 0.05) * reach * reach * 0.8 * shown;
  col += vec3(0.8, 0.8, 1.0) * exp(-max(d - thick, 0.0) / (0.007 + 0.014 * reach)) * 0.7 * shown;
  col += vec3(1.0) * (1.0 - smoothstep(thick * 0.45, thick + 1.5 * px, d)) * shown;

  // Inner orbit: a faint dome, and a comet that sweeps over it.
  vec2 o = q - vec2(0.0, 0.965);
  float od = length(o);
  float angle = atan(-o.y, o.x); // 0 on the right, pi on the left
  float inner = inside * step(o.y, 0.02) * smoothstep(1.6, 2.6, uTime);
  float dome = od - 0.285;
  col += vec3(0.08, 0.05, 1.0) * (exp(-abs(dome) / 0.006) * 0.75 + exp(-abs(dome) / 0.045) * 0.16) * inner;

  float lap = fract(max(uTime - 1.5, 0.0) / 7.5);
  float head = mix(3.05, 0.1, smoothstep(0.0, 1.0, lap));
  float strength = smoothstep(0.0, 0.14, lap) * smoothstep(1.0, 0.86, lap) * smoothstep(1.5, 2.2, uTime) * inside;
  float behind = angle - head;
  float along = behind > 0.0 ? exp(-behind * 1.7) * smoothstep(1.45, 0.2, behind) : exp(behind * 3.2);
  float bulge = exp(-pow(behind / 0.15, 2.0));
  float cd = od - 0.44 + 0.018 * bulge;
  float body = 0.0025 + 0.021 * bulge * (0.75 + 0.5 * noise(vec2(angle * 14.0, uTime * 0.7)));
  col += vec3(1.0, 0.96, 1.0) * (1.0 - smoothstep(body * 0.5, body + 0.008, abs(cd))) * along * strength;
  col += vec3(0.62, 0.42, 1.0) * exp(-abs(cd) / 0.02) * along * strength * 0.8;
  vec2 tip = vec2(cos(head), -sin(head)) * 0.44;
  float glow = length(o - tip);
  col += (vec3(0.02, 0.1, 1.0) * exp(-glow * 4.6) * 1.15 + vec3(0.8, 0.45, 1.0) * exp(-glow * 17.0) * 0.55) * strength;
  // Pink sparks where the comet's orbit meets the ring.
  float spark = exp(-abs(od - 0.405) / 0.007) * (exp(-pow((angle - 0.16) / 0.1, 2.0)) * smoothstep(1.3, 0.3, head) + exp(-pow((angle - 2.98) / 0.1, 2.0)) * smoothstep(1.9, 2.9, head));
  col += vec3(1.0, 0.22, 0.62) * spark * strength;

  col = mix(col, vec3(1.0), liquidText(p));
  // Melt into the page below.
  col = mix(col, vec3(0.008, 0.004, 0.05), smoothstep(0.82, 1.0, p.y / uRes.y));
  gl_FragColor = vec4(dither(col), 1.0);
}`;

function setup(gl, program, canvas) {
  const at = (name) => gl.getUniformLocation(program, name);
  const texture = gl.createTexture();
  const pointer = { x: -999, y: -999, dx: 0, dy: 0 };
  let size = null;
  let disposed = false;

  const layout = (w, h) => {
    if (w < 640 && h > w) {
      // The ring ends just above the buttons, which `Hero` keeps at the bottom of the screen.
      const bottom = h - Math.max(40, h * 0.07) - 262;
      const radius = w * 0.74;
      return { radius, centreY: bottom - radius, font: w * 0.086, gap: (w * 0.78) / (WORD.length - 1), y: bottom - w * 0.41, phone: 1 };
    }
    const radius = Math.min(h * 0.59, w * 0.58);
    const font = Math.min(w * 0.066, h * 0.1);
    return { radius, centreY: h * 0.567 - radius, font, gap: (w * 0.83) / (WORD.length - 1), y: h * 0.49, phone: 0 };
  };

  const drawText = () => {
    if (!size || disposed) return;
    const { w, h, dpr } = size;
    const { font, gap, y } = layout(w, h);
    const box = { x: 0, y: y - font * 1.7, w, h: font * 3.4 };
    const paper = document.createElement('canvas');
    paper.width = Math.min(Math.round(box.w * dpr), gl.getParameter(gl.MAX_TEXTURE_SIZE));
    paper.height = Math.round(box.h * dpr);
    const ctx = paper.getContext('2d');
    ctx.scale(paper.width / box.w, dpr);
    ctx.fillStyle = '#000'; // without a solid ground, the letters lose their smooth edges in the texture
    ctx.fillRect(0, 0, box.w, box.h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `${font}px ${getComputedStyle(canvas).fontFamily}`;
    // The font has one weight; the outline makes it bolder.
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = font * 0.075;
    ctx.lineJoin = 'round';
    [...WORD].forEach((letter, i) => {
      const x = w / 2 + (i - (WORD.length - 1) / 2) * gap;
      ctx.fillText(letter, x, box.h / 2);
      ctx.strokeText(letter, x, box.h / 2);
    });
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, paper);
    for (const [key, value] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ]) gl.texParameteri(gl.TEXTURE_2D, key, value);
    gl.uniform4f(at('uTextBox'), box.x, box.y, box.w, box.h);
    gl.uniform1f(at('uFont'), font);
    gl.uniform1f(at('uGap'), gap);
  };
  // The display font may arrive after the first drawing.
  document.fonts.load(`40px ${getComputedStyle(canvas).fontFamily}`, WORD).then(drawText).catch(() => {});

  const move = (event) => {
    const box = canvas.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    if (pointer.x > -900) {
      pointer.dx = clamp(pointer.dx + (x - pointer.x) * 0.5);
      pointer.dy = clamp(pointer.dy + (y - pointer.y) * 0.5);
    }
    pointer.x = x;
    pointer.y = y;
  };
  const clamp = (value) => Math.max(-60, Math.min(60, value));
  window.addEventListener('pointermove', move, { passive: true });

  const uPointer = at('uPointer');
  return {
    resize(w, h, dpr) {
      size = { w, h, dpr };
      const { radius, centreY, phone } = layout(w, h);
      gl.uniform1f(at('uPhone'), phone);
      gl.uniform2f(at('uCentre'), w / 2, centreY);
      gl.uniform1f(at('uRadius'), radius);
      gl.uniform3f(at('uIntro'), w / 2, h * INTRO_Y, INTRO_RADIUS);
      drawText();
    },
    frame() {
      pointer.dx *= 0.94;
      pointer.dy *= 0.94;
      gl.uniform4f(uPointer, pointer.x, pointer.y, pointer.dx, pointer.dy);
    },
    dispose() {
      disposed = true;
      window.removeEventListener('pointermove', move);
      gl.deleteTexture(texture);
    },
  };
}

/** The opening scene: a ring of light, a passing comet and the name written in liquid letters. */
export default function HeroScene() {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const ring = useRef(null);
  const until = useCallback(() => finishIntro(ring.current), []);
  useEffect(() => { until(); }, [until]); // also when the scene cannot be drawn

  return (
    <>
      <h1 className={failed ? 'absolute inset-x-[5%] top-[46%] z-10 flex justify-between font-display text-[6.6vw]' : 'sr-only'}>
        {failed ? [...WORD].map((letter, i) => <span key={i} aria-hidden="true">{letter}</span>) : 'Cognote'}
        {failed && <span className="sr-only">Cognote</span>}
      </h1>
      {failed ? (
        <div aria-hidden="true" className="absolute left-1/2 top-[57%] aspect-square w-[min(118svh,116vw)] -translate-x-1/2 -translate-y-full rounded-full border-2 border-white shadow-[0_0_60px_#5b3cff,inset_0_0_90px_#1a10ff]" />
      ) : (
        <ShaderCanvas fragment={FRAGMENT} setup={setup} until={until} onFail={fail} className="absolute inset-0 size-full font-display" />
      )}
      <div ref={ring} aria-hidden="true" className="intro" style={{ '--r': `${INTRO_RADIUS}px`, '--y': `${INTRO_Y * 100}%` }}>
        <span className="intro-glow" />
        <span className="intro-half" />
        <span className="intro-half" />
      </div>
    </>
  );
}
