'use client';

import { useEffect, useRef } from 'react';

const VERTEX = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }';
const HEADER = `precision highp float;
uniform vec2 uRes;    // size in CSS pixels
uniform float uDpr;
uniform float uTime;  // seconds since the drawing first came into view
vec2 pixel() { return vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr; } // y points down
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
vec3 dither(vec3 c) { return c + (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0; } // hides colour banding
`;

const STILL_TIME = 5.2; // the moment shown to people who prefer reduced motion

/**
 * Draws a fragment shader and runs it only while it is on screen.
 * `setup(gl, program, canvas)` may return { resize, frame, dispose } to feed extra uniforms.
 * `until()` may return a promise: the clock stays at zero until it settles.
 */
export default function ShaderCanvas({ fragment, setup, until, onFail, className }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    const program = gl && link(gl, fragment);
    if (!program) {
      onFail?.();
      return;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name) => gl.getUniformLocation(program, name);
    const uRes = uniform('uRes');
    const uDpr = uniform('uDpr');
    const uTime = uniform('uTime');
    const extra = setup?.(gl, program, canvas);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let handle = 0;
    let visible = false;
    let clock = 0;
    let last = 0;
    let held = Boolean(until);
    until?.().finally(() => { held = false; });

    const draw = (now) => {
      // Pauses while hidden, and never jumps ahead after a slow frame.
      if (last && !held) clock += Math.min(0.1, (now - last) / 1000);
      last = now;
      gl.uniform1f(uTime, still ? STILL_TIME : clock);
      extra?.frame?.(clock);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      handle = visible && !still ? requestAnimationFrame(draw) : 0;
    };
    const start = () => {
      if (handle) return;
      last = 0;
      handle = requestAnimationFrame(draw);
    };

    const resizer = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uDpr, dpr);
      extra?.resize?.(w, h, dpr);
      start();
    });
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    watcher.observe(canvas);

    const lost = (event) => {
      event.preventDefault();
      cancelAnimationFrame(handle);
      onFail?.();
    };
    canvas.addEventListener('webglcontextlost', lost);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      cancelAnimationFrame(handle);
      resizer.disconnect();
      watcher.disconnect();
      extra?.dispose?.();
      gl.deleteProgram(program);
    };
  }, [fragment, setup, until, onFail]);

  return <canvas ref={canvasRef} aria-hidden="true" className={className} />;
}

function link(gl, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, HEADER + fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.error('Shader error', gl.getShaderInfoLog(shader));
      return null;
    }
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'p');
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}
