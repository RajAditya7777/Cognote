import { useEffect, useRef } from 'react';

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';

// Slow curtains of light inside a glass ball. `loud` swells it, `heat` is higher while the AI has the word.
const FRAGMENT = `
precision highp float;
uniform vec2 size; uniform float time, loud, heat, dim;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float cloud(vec2 p) { return noise(p) * .55 + noise(p * 2.1 + 3.7) * .3 + noise(p * 4.3 + 9.1) * .15; }
void main() {
  vec2 p = (gl_FragCoord.xy / size * 2. - 1.) * 1.36;
  float r = length(p);
  vec2 way = p / max(r, .001);
  float edge = .84 + loud * .1 + (noise(way * 1.7 + time * .9) - .5) * (.03 + loud * .16);
  float inside = r / edge;
  float turn = time * .22 + (1. - inside) * 1.5;
  vec2 q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p * (1. - .22 * inside * inside);
  vec2 warp = vec2(cloud(q * 1.5 + vec2(time * .32, 0.)), cloud(q * 1.5 + vec2(4.2, -time * .27)));
  float veil = cloud(q * vec2(1.2, 2.1) + warp * 2.3 + vec2(0., time * .18));
  float bands = pow(1. - abs(sin((q.y * 1.7 + veil * 3.4 + time * .15) * 1.9)), 2.6);
  vec3 color = mix(vec3(.035, .022, .13), vec3(.24, .16, .93), smoothstep(.28, .72, veil));
  color = mix(color, vec3(.62, .42, 1.), smoothstep(.5, .8, warp.x) * .8);
  color = mix(color, vec3(.36, .66, 1.), smoothstep(.56, .82, warp.y) * .5);
  color += vec3(.9, .86, 1.) * bands * (.2 + .3 * heat + .5 * loud) * smoothstep(1.02, .3, inside);
  color += vec3(.74, .7, 1.) * pow(clamp(inside, 0., 1.), 9.) * (.45 + .4 * loud);
  float ball = smoothstep(edge + .012, edge - .018, r);
  float glow = exp(-max(r - edge, 0.) * 7.5) * (.22 + .2 * heat + .5 * loud) * smoothstep(1.34, .95, r);
  vec3 light = color * ball + vec3(.36, .26, 1.) * glow * (1. - ball);
  float alpha = max(ball, glow * .9 * (1. - ball));
  gl_FragColor = vec4(light, alpha) * dim;
}`;

const PACE = { starting: 1.5, thinking: 2.4, hearing: 1.3, speaking: 1.5, listening: 0.6, muted: 0.15 };

function prepare(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'p'), 2, gl.FLOAT, false, 0, 0);
  return { gl, at: (name) => gl.getUniformLocation(program, name) };
}

/** The voice you are talking to: a ball of northern light that moves with whoever is speaking. */
export default function VoiceOrb({ status, getLevels }) {
  const canvas = useRef(null);
  const latest = useRef({ status, getLevels });

  useEffect(() => {
    latest.current = { status, getLevels };
  });

  useEffect(() => {
    const element = canvas.current;
    const ready = prepare(element);
    if (!ready) return; // the plain CSS light behind the canvas stays
    element.parentElement.dataset.drawn = '';
    const { gl, at } = ready;
    const uniforms = { size: at('size'), time: at('time'), loud: at('loud'), heat: at('heat'), dim: at('dim') };
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;
    let [time, loud, heat, dim, pace, last] = [Math.random() * 40, 0, 0, 0, 1, performance.now()];
    let request;
    const draw = (now) => {
      request = requestAnimationFrame(draw);
      const passed = Math.min(0.1, (now - last) / 1000);
      last = now;
      const { status: state, getLevels: levels } = latest.current;
      const { ai, user } = levels();
      const goal = Math.max(ai, user);
      const ease = (from, to, speed) => from + (to - from) * (1 - Math.exp(-passed * speed));
      loud = ease(loud, goal, goal > loud ? 18 : 6);
      heat = ease(heat, state === 'speaking' ? 1 : 0, 3);
      dim = ease(dim, state === 'muted' ? 0.4 : 1, 4);
      pace = ease(pace, PACE[state] ?? 1, 2.5);
      time += passed * (pace + loud * 1.6) * calm;

      const pixels = Math.round(element.clientWidth * Math.min(2, window.devicePixelRatio));
      if (element.width !== pixels) {
        element.width = pixels;
        element.height = pixels;
        gl.viewport(0, 0, pixels, pixels);
      }
      gl.uniform2f(uniforms.size, pixels, pixels);
      gl.uniform1f(uniforms.time, time);
      gl.uniform1f(uniforms.loud, loud * calm);
      gl.uniform1f(uniforms.heat, heat);
      gl.uniform1f(uniforms.dim, dim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    request = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(request);
  }, []);

  return <span aria-hidden="true" data-status={status} className="voice-orb"><canvas ref={canvas} /></span>;
}
