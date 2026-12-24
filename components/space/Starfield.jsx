'use client';

import { useEffect, useRef } from 'react';

const COLOURS = ['#ffffff', '#cbbcff', '#a996ff'];

/** A quiet night sky: twinkling stars in three depths that follow the pointer, and a comet now and then. */
export default function Starfield({ className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stop = new AbortController();
    const aim = [0, 0];
    const lean = [0, 0];
    let stars = [];
    let w = 0;
    let h = 0;
    let clock = 0;
    let last = 0;
    let handle = 0;
    let comet = null;
    let nextComet = 5;

    const draw = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      for (const k of [0, 1]) lean[k] += (aim[k] - lean[k]) * Math.min(1, dt * 2.5);
      ctx.clearRect(0, 0, w, h);
      for (const star of stars) {
        const x = (((star.x * w + lean[0] * star.depth * 26 - clock * star.depth * 1.6) % w) + w) % w;
        const y = star.y * h + lean[1] * star.depth * 18;
        ctx.globalAlpha = star.light * (0.65 + 0.35 * Math.sin(clock * star.pace + star.x * 40));
        ctx.fillStyle = star.colour;
        ctx.beginPath();
        ctx.arc(x, y, star.size, 0, 7);
        ctx.fill();
      }
      if (!comet && clock > nextComet) comet = { x: w * (0.25 + Math.random() * 0.75), y: -20, age: 0 };
      if (comet) {
        comet.age += dt;
        const x = comet.x - comet.age * 620;
        const y = comet.y + comet.age * 260;
        const tail = ctx.createLinearGradient(x, y, x + 210, y - 88);
        tail.addColorStop(0, '#fff');
        tail.addColorStop(0.12, 'rgb(170 140 255 / 0.7)');
        tail.addColorStop(1, 'rgb(106 69 255 / 0)');
        ctx.globalAlpha = Math.max(0, Math.sin(Math.min(1, comet.age / 1.5) * Math.PI));
        ctx.strokeStyle = tail;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 210, y - 88);
        ctx.stroke();
        if (comet.age > 1.5) {
          comet = null;
          nextComet = clock + 9 + Math.random() * 8;
        }
      }
      ctx.globalAlpha = 1;
      handle = still ? 0 : requestAnimationFrame(draw);
    };

    const resizer = new ResizeObserver(() => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(190, Math.round((w * h) / 7500));
      stars = Array.from({ length: count }, (_, i) => {
        const depth = 1 + (i % 3);
        return {
          x: Math.random(), y: Math.random(), depth, size: 0.35 + depth * 0.22 + Math.random() * 0.3,
          light: 0.25 + depth * 0.17, pace: 0.4 + Math.random() * 1.4, colour: COLOURS[i % COLOURS.length],
        };
      });
      cancelAnimationFrame(handle);
      last = 0;
      handle = requestAnimationFrame(draw);
    });
    resizer.observe(canvas);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      aim[0] = 0.5 - e.clientX / w;
      aim[1] = 0.5 - e.clientY / h;
    }, { signal: stop.signal, passive: true });
    return () => {
      stop.abort();
      resizer.disconnect();
      cancelAnimationFrame(handle);
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={className} />;
}
