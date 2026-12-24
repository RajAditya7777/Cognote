'use client';

import ShaderCanvas from './ShaderCanvas';

// Both scenes use a centred square of side 2, with y pointing up.
const SPACE = `
vec2 square() { vec2 q = (pixel() - uRes * 0.5) / (min(uRes.x, uRes.y) * 0.5); q.y = -q.y; return q; }
float ease(float a, float b, float t) { t = clamp((t - a) / (b - a), 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0); }
vec3 page() { return vec3(0.008, 0.004, 0.05); }
// Fades the drawing out before the canvas ends, so its edges never show.
vec3 finish(vec3 c) {
  vec2 e = min(pixel(), uRes - pixel()) / uRes;
  return dither(mix(page(), c, smoothstep(0.0, 0.16, e.x) * smoothstep(0.0, 0.14, e.y)));
}`;

const COMET = `${SPACE}
void main() {
  vec2 p = square();
  float on = ease(0.0, 1.6, uTime);
  vec3 col = page();

  // Planet, lit from the upper right.
  float len = length(p);
  float edge = 0.8 - len;
  float facing = dot(p / max(len, 0.001), normalize(vec2(0.75, 0.55)));
  float lit = smoothstep(-0.55, 0.75, facing);
  if (edge > 0.0) col += (vec3(0.42, 0.28, 0.95) * exp(-edge / 0.05) * 0.75 + vec3(0.16, 0.07, 0.6) * exp(-edge / 0.2) * 0.6) * lit * on;
  col += vec3(0.78, 0.7, 1.0) * exp(-abs(edge) / 0.006) * lit * lit * 0.8 * on;

  // Comet: a white head with a fan of violet light behind it.
  vec2 head = mix(vec2(-0.35, 0.1), vec2(0.16, 0.4), on) + vec2(sin(uTime * 0.8), cos(uTime * 0.6)) * 0.012;
  vec2 dir = normalize(vec2(-0.86, -0.48));
  vec2 v = p - head;
  float a = dot(v, dir);
  float b = dot(v, vec2(-dir.y, dir.x));
  float width = 0.03 + 0.5 * max(a, 0.0);
  float s = b / width;
  float rays = 0.62 + 0.75 * noise(vec2(s * 4.0 + 7.0, uTime * 0.35)) * noise(vec2(s * 9.0, 4.0 - uTime * 0.2));
  float fan = exp(-s * s * 1.7) * exp(-max(a, 0.0) * 1.55) * smoothstep(-0.02, 0.05, a);
  col += (vec3(0.42, 0.14, 0.95) * fan * rays * 1.15 + vec3(0.75, 0.6, 1.0) * exp(-s * s * 14.0) * exp(-max(a, 0.0) * 5.0) * smoothstep(-0.02, 0.04, a) * 0.8) * on;
  float along = clamp(a, 0.0, 0.3);
  float rod = length(v - dir * along) - 0.02 * (1.0 - along * 2.2);
  col += mix(vec3(1.0), vec3(0.7, 0.55, 1.0), along * 3.0) * (1.0 - smoothstep(-0.006, 0.012, rod)) * (1.0 - along * 2.9) * on;

  // The heading sits on the lower part of the planet.
  col = mix(col, page(), smoothstep(0.1, -0.72, p.y) * 0.96);
  gl_FragColor = vec4(finish(col), 1.0);
}`;

const ECLIPSE = `${SPACE}
void main() {
  vec2 p = square();
  float on = ease(0.2, 3.2, uTime);
  float breathe = 1.0 + 0.04 * sin(uTime * 0.9);
  vec3 col = page();
  float radius = 0.42;
  float len = length(p);
  float edge = radius - len;
  float facing = -p.x / max(len, 0.001); // 1 where the light is

  // Light pouring from behind the left side.
  vec2 s = p - vec2(-radius - 0.03, 0.0);
  float spread = length(s * vec2(0.72, 1.0));
  float beam = exp(-abs(s.y) / (0.05 + 0.42 * max(-s.x, 0.0))) * smoothstep(0.05, -0.1, s.x);
  vec3 sun = vec3(0.03, 0.03, 0.95) * exp(-length(p * vec2(0.8, 1.0)) * 1.55) * 1.5;
  sun += vec3(0.42, 0.22, 1.0) * exp(-spread * mix(9.0, 2.2, on)) * 1.35 * breathe;
  sun += vec3(1.0, 0.9, 1.0) * exp(-spread * mix(24.0, 4.4, on)) * 1.6 * breathe;
  sun += vec3(0.55, 0.45, 1.0) * beam * exp(-max(-s.x, 0.0) * 2.6) * 0.5;
  col += sun * smoothstep(-0.012, 0.0, -edge) * (0.25 + 0.75 * on);

  if (edge > 0.0) {
    float reach = mix(0.97, -0.25, on); // how far the crescent wraps around
    float lit = smoothstep(reach, reach + 0.55, facing);
    vec3 disc = vec3(0.004, 0.002, 0.03);
    disc += vec3(0.05, 0.02, 0.75) * smoothstep(radius, -radius, p.x) * on * 0.85;
    disc += vec3(0.5, 0.22, 1.0) * exp(-edge / (0.02 + 0.13 * max(facing, 0.0) * on)) * lit;
    disc += vec3(1.0, 0.86, 1.0) * exp(-edge / (0.008 + 0.05 * max(facing, 0.0) * on)) * lit;
    disc += vec3(1.0, 0.2, 0.5) * exp(-edge / 0.007) * lit * (1.0 - smoothstep(0.3, 0.9, facing));
    // Lens flares
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float spot = length(p - vec2(-0.06 + 0.17 * f, -0.01 * f)) - (0.02 + 0.014 * f);
      disc += vec3(0.25, 0.25, 1.0) * (1.0 - smoothstep(-0.004, 0.014, spot)) * 0.17 * on;
    }
    col = mix(col, disc, smoothstep(0.0, 0.007, edge));
  }
  gl_FragColor = vec4(finish(col), 1.0);
}`;

export const Comet = ({ className }) => <ShaderCanvas fragment={COMET} className={className} />;
export const Eclipse = ({ className }) => <ShaderCanvas fragment={ECLIPSE} className={className} />;
