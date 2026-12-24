'use client';

import { useEffect, useRef } from 'react';
import { addPlanet } from './planets';

/**
 * A notebook as a planet: its look comes from the ID, and each source is a moon.
 * It reacts to the pointer over the nearest [data-planet] parent. With `spinnable`, dragging turns it.
 */
export default function Planet({ id, moons = 0, delay = 0, spinnable = false, className = '' }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const area = canvas.closest('[data-planet]') ?? canvas;
    const planet = addPlanet(canvas, { id, moons, delay });
    const stop = new AbortController();
    const on = (target, type, run) => target.addEventListener(type, run, { signal: stop.signal });

    on(area, 'pointerenter', (e) => planet.hover(e.pointerType !== 'touch'));
    on(area, 'pointerleave', () => { planet.hover(false); planet.aim(0, 0); });
    on(area, 'focusin', () => planet.hover(true));
    on(area, 'focusout', () => planet.hover(false));
    on(area, 'pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const box = canvas.getBoundingClientRect();
      const lean = (v) => Math.max(-0.5, Math.min(0.5, v));
      planet.aim(lean((e.clientX - box.x) / box.width - 0.5), lean(0.5 - (e.clientY - box.y) / box.height));
    });

    if (spinnable) {
      let grip = null;
      on(canvas, 'pointerdown', (e) => {
        grip = { x: e.clientX, at: e.timeStamp };
        canvas.setPointerCapture(e.pointerId);
      });
      on(canvas, 'pointermove', (e) => {
        if (!grip) return;
        const angle = ((grip.x - e.clientX) / canvas.clientWidth) * 3.6;
        const seconds = Math.max(0.008, (e.timeStamp - grip.at) / 1000);
        planet.drag(angle, Math.max(-9, Math.min(9, angle / seconds)));
        grip = { x: e.clientX, at: e.timeStamp };
      });
      for (const type of ['pointerup', 'pointercancel']) on(canvas, type, () => { grip = null; });
    }
    return () => {
      stop.abort();
      planet.remove();
    };
  }, [id, moons, delay, spinnable]);

  return <canvas ref={ref} aria-hidden="true" className={`aspect-square ${spinnable ? 'cursor-grab touch-pan-y active:cursor-grabbing' : ''} ${className}`} />;
}
