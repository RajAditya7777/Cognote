'use client';

import { useEffect, useRef } from 'react';

// Simplified coastlines as longitude, latitude pairs.
const LAND = [
  [-168, 66, -156, 71, -128, 70, -110, 68, -95, 72, -82, 68, -94, 59, -82, 55, -79, 52, -77, 61, -65, 59, -56, 52, -66, 45, -70, 42, -76, 35, -81, 31, -80, 26, -83, 30, -90, 30, -97, 27, -97, 21, -91, 18, -87, 21, -88, 16, -83, 11, -78, 8, -86, 12, -95, 16, -105, 21, -112, 30, -114, 28, -110, 23, -117, 33, -124, 41, -124, 48, -134, 58, -150, 60, -164, 55, -158, 59, -166, 62],
  [-73, 78, -60, 82, -30, 83, -18, 78, -22, 70, -40, 65, -44, 60, -53, 66, -56, 74],
  [-78, 8, -72, 12, -62, 10, -50, 1, -35, -6, -39, -16, -48, -26, -57, -36, -65, -42, -69, -52, -74, -51, -73, -38, -70, -20, -80, -7, -80, 1],
  [-17, 15, -16, 25, -9, 32, -5, 36, 10, 37, 11, 33, 20, 31, 32, 31, 37, 21, 43, 12, 51, 12, 41, -2, 40, -15, 35, -24, 28, -33, 19, -35, 12, -17, 13, -5, 9, 4, -7, 4],
  [43, -25, 47, -25, 50, -15, 49, -12, 44, -17],
  [-9, 37, -9, 43, -2, 43, -4, 48, 4, 52, 8, 54, 10, 57, 14, 54, 22, 55, 24, 59, 30, 60, 22, 61, 25, 65, 18, 61, 17, 57, 13, 56, 6, 58, 6, 62, 15, 68, 28, 71, 41, 67, 45, 68, 60, 69, 70, 73, 90, 75, 105, 77, 130, 72, 160, 70, 180, 68, 178, 63, 163, 60, 162, 53, 156, 52, 157, 60, 142, 59, 136, 54, 141, 50, 131, 43, 127, 39, 129, 35, 126, 35, 125, 39, 118, 39, 122, 37, 119, 34, 122, 30, 117, 23, 108, 21, 109, 13, 105, 9, 101, 13, 104, 2, 100, 7, 98, 16, 91, 22, 86, 20, 80, 14, 78, 8, 73, 19, 70, 21, 62, 25, 51, 28, 48, 30, 57, 26, 60, 22, 52, 15, 43, 13, 35, 28, 36, 36, 27, 37, 27, 41, 40, 41, 38, 46, 30, 46, 28, 41, 23, 38, 20, 40, 13, 45, 18, 40, 16, 38, 9, 44, 3, 43, 0, 39],
  [-6, 50, 1, 51, 0, 54, -3, 58, -5, 58, -3, 54],
  [-10, 52, -6, 52, -6, 55, -9, 54],
  [-24, 64, -14, 65, -16, 66, -23, 66],
  [131, 31, 136, 34, 141, 36, 142, 40, 145, 43, 142, 45, 140, 41, 137, 37],
  [95, 5, 104, -3, 106, -6, 102, -4],
  [105, -7, 115, -8, 114, -9, 106, -7],
  [109, 1, 117, 7, 119, 1, 116, -4, 110, -3],
  [120, 14, 122, 18, 126, 8, 123, 9],
  [131, -1, 141, -3, 150, -10, 143, -9, 138, -8],
  [114, -22, 122, -18, 130, -12, 137, -12, 140, -18, 142, -11, 153, -26, 150, -37, 140, -38, 131, -32, 115, -34],
  [167, -46, 174, -41, 173, -35, 178, -38, 171, -44],
];

const inPolygon = (shape, x, y) => {
  let inside = false;
  for (let i = 0, j = shape.length - 2; i < shape.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [shape[i], shape[i + 1], shape[j], shape[j + 1]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/** Evenly spaced points on land, as [x, y, z] on a unit sphere. */
function landPoints(step) {
  const points = [];
  for (let lat = -56; lat <= 82; lat += step) {
    const phi = (lat * Math.PI) / 180;
    const count = Math.round((360 / step) * Math.cos(phi));
    for (let i = 0; i < count; i++) {
      const lon = (i / count) * 360 - 180;
      if (!LAND.some((shape) => inPolygon(shape, lon, lat))) continue;
      const theta = (lon * Math.PI) / 180;
      points.push(Math.cos(phi) * Math.sin(theta), Math.sin(phi), Math.cos(phi) * Math.cos(theta));
    }
  }
  return points;
}

/** A slowly turning globe drawn with dots of light. `step` is the distance between dots in degrees. */
export default function Globe({ className, step = 1.6, start = 1.5 }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const points = landPoints(step);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const [sinT, cosT] = [Math.sin(0.42), Math.cos(0.42)]; // leans towards the viewer
    let handle = 0;
    let visible = false;
    let turn = -start; // starts over Asia
    let last = 0;

    const draw = (now) => {
      if (last) turn += Math.min(0.05, (now - last) / 1000) * 0.12;
      last = now;
      const { width: w, height: h } = canvas;
      const r = Math.min(w, h) * 0.46;
      const dot = Math.max(1, r * step * 0.0072);
      ctx.clearRect(0, 0, w, h);

      const halo = ctx.createRadialGradient(w / 2, h / 2, r * 0.7, w / 2, h / 2, r * 1.08);
      halo.addColorStop(0, 'rgba(20,14,90,0.25)');
      halo.addColorStop(0.72, 'rgba(60,48,255,0.34)');
      halo.addColorStop(0.8, 'rgba(70,60,255,0.16)');
      halo.addColorStop(1, 'rgba(40,30,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      for (let i = 0; i < points.length; i += 3) {
        const x = points[i] * cos + points[i + 2] * sin;
        const z0 = points[i + 2] * cos - points[i] * sin;
        const y = points[i + 1] * cosT - z0 * sinT;
        const z = z0 * cosT + points[i + 1] * sinT;
        if (z < 0.02) continue;
        const rim = 1 - z;
        const light = Math.round(90 + 150 * rim * rim);
        ctx.fillStyle = `rgba(${light},${light + 5},255,${0.45 + 0.55 * rim})`;
        ctx.fillRect(w / 2 + x * r - dot / 2, h / 2 - y * r - dot / 2, dot, dot * (0.55 + 0.45 * z));
      }
      handle = visible && !still ? requestAnimationFrame(draw) : 0;
    };
    const begin = () => {
      if (handle) return;
      last = 0;
      handle = requestAnimationFrame(draw);
    };
    const resizer = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      begin();
    });
    resizer.observe(canvas);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) begin();
    });
    watcher.observe(canvas);
    return () => {
      cancelAnimationFrame(handle);
      resizer.disconnect();
      watcher.disconnect();
    };
  }, [step, start]);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
