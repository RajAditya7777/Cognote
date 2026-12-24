'use client';

import { useCallback, useState } from 'react';
import ShaderCanvas from './ShaderCanvas';

const FRAGMENT = `
uniform float uRise; // 0 while the footer is below the screen, 1 at the end of the page

void main() {
  vec2 p = pixel();
  float radius = max(uRes.x * 0.62, uRes.y * 0.34);
  float unit = max(radius, uRes.y * 0.6); // keeps the band thick enough on phones
  float top = uRes.y * mix(0.66, 0.24, uRise);
  vec2 q = p - vec2(uRes.x * 0.5, top + radius);
  float angle = atan(q.x, -q.y); // 0 at the top of the arc
  float side = abs(angle);
  float d = (length(q) - radius) / unit; // negative inside
  float power = smoothstep(0.02, 0.85, uRise) * (1.0 + 0.035 * sin(uTime * 0.8));

  power *= smoothstep(2.0, 1.1, side); // an arc, never a full ring

  vec3 page = vec3(0.008, 0.004, 0.05);
  vec3 col = page;

  // Violet haze around the arc, and a softer one underneath it.
  col += vec3(0.13, 0.045, 0.42) * exp(-max(d, 0.0) / 0.17) * step(0.0, d) * power;
  col += vec3(0.11, 0.05, 0.46) * exp(min(d, 0.0) / 0.13) * step(d, 0.0) * exp(-side * side * 0.9) * power;

  // A second, fainter arc drifts above the first.
  vec2 far = q - vec2(radius * (0.05 + 0.02 * sin(uTime * 0.23)), -radius * 0.015);
  float e = (length(far) - radius * 1.075) / unit;
  float farAngle = atan(far.x, -far.y);
  float farWidth = 0.03 + 0.02 * abs(farAngle);
  vec3 farLight = mix(vec3(0.42, 0.24, 0.95), vec3(0.11, 0.07, 0.72), smoothstep(0.05, 0.6, abs(farAngle)));
  col += farLight * exp(-e * e / (farWidth * farWidth)) * exp(-farAngle * farAngle * 2.2) * 0.62 * smoothstep(0.35, 1.0, uRise) * power;

  // The arc: white hot on top, then lilac, then purple down the sides. Its inner edge is the sharper one.
  float sway = angle + 0.1 * sin(uTime * 0.35);
  float spread = 0.6 + 0.4 * uRise;
  float inner = 0.02 + 0.03 * smoothstep(0.1, 1.0, side);
  float outer = 0.036 + 0.045 * smoothstep(0.0, 1.0, side);
  float width = (d < 0.0 ? inner : outer) * spread;
  float band = exp(-d * d / (width * width));
  vec3 light = mix(vec3(0.95, 0.89, 1.0), vec3(0.79, 0.5, 0.96), smoothstep(0.08, 0.44, abs(sway)));
  light = mix(light, vec3(0.5, 0.2, 0.8), smoothstep(0.32, 0.75, side));
  light = mix(light, vec3(0.22, 0.09, 0.52), smoothstep(0.65, 1.15, side));
  col = mix(col, light, band * clamp(power, 0.0, 1.0));
  col += vec3(0.36, 0.12, 0.7) * exp(-abs(d) / 0.055) * (1.0 - band) * exp(-side * side * 0.8) * 0.6 * power;

  col += (hash(floor(gl_FragCoord.xy)) - 0.5) * 0.035 * (0.25 + length(col)); // film grain
  col = mix(page, col, smoothstep(0.0, 0.16, p.y / uRes.y) * smoothstep(1.0, 0.72, p.y / uRes.y));
  gl_FragColor = vec4(dither(col), 1.0);
}`;

/** Ties the arc to the scroll position, a little behind it so the movement stays soft. */
function setup(gl, program, canvas) {
  const uRise = gl.getUniformLocation(program, 'uRise');
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let rise = 0;
  let last = 0;
  return {
    frame(clock) {
      const box = canvas.getBoundingClientRect();
      const seen = Math.min(1, Math.max(0, (window.innerHeight - box.top) / box.height));
      rise += (seen - rise) * (1 - Math.exp((last - clock) * 5));
      last = clock;
      gl.uniform1f(uRise, still ? 1 : 1 - (1 - rise) ** 2);
    },
  };
}

/** An arc of light that rises as the end of the page scrolls into view. */
export default function Dawn({ className = '' }) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  if (!failed) return <ShaderCanvas fragment={FRAGMENT} setup={setup} onFail={fail} className={className} />;
  return (
    <div aria-hidden="true" className={`overflow-hidden ${className}`}>
      <div className="absolute left-1/2 top-[24%] aspect-square w-[max(124%,68svh)] -translate-x-1/2 rounded-full border-t-[28px] border-[#d9b8ff] blur-lg [mask:linear-gradient(#000,transparent_45%)]" />
    </div>
  );
}
