import { RADIUS } from './planets';

/**
 * Flies into a planet (a canvas), or through a ring that opens at `from`, while the next page loads.
 * It lives outside React so it can stay on screen across the page change.
 */
export function dive(from, href) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = from.getBoundingClientRect();
  const planet = from instanceof HTMLCanvasElement && from.width > 0;
  const size = planet ? box.width : 120;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  const veil = document.createElement('div');
  veil.setAttribute('aria-hidden', 'true');
  veil.style.cssText = 'position:fixed;inset:0;z-index:100;overflow:hidden;contain:strict';
  const night = document.createElement('div');
  night.style.cssText = 'position:absolute;inset:0;background:#02010d';
  const body = document.createElement(planet ? 'canvas' : 'div');
  body.style.cssText = `position:absolute;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;will-change:transform`;
  if (planet) {
    body.width = from.width;
    body.height = from.height;
    body.getContext('2d').drawImage(from, 0, 0);
  } else {
    body.style.cssText += ';border-radius:50%;border:2px solid #fff;box-shadow:0 0 14px 2px #8f6bff,0 0 40px 8px #4a22ff,inset 0 0 26px 4px #5a2cff';
  }
  veil.append(night, body);
  document.body.append(veil);

  const reach = Math.hypot(innerWidth, innerHeight) / (size * (planet ? RADIUS : 1));
  const move = `translate(${innerWidth / 2 - x}px, ${innerHeight / 2 - y}px) scale(${reach * 1.15})`;
  const time = { duration: 850, easing: 'cubic-bezier(0.7, 0, 0.25, 1)', fill: 'both' };
  body.animate([{ transform: planet ? 'none' : 'scale(0.05)' }, { transform: move }], time);
  body.animate([{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration: 850, fill: 'both' });
  night.animate([{ opacity: 0 }, { opacity: 1, offset: 0.42 }, { opacity: 1 }], { duration: 850, fill: 'both' });

  // Lift the veil once the next page is ready, or after a few seconds whatever happens.
  const started = performance.now();
  const check = setInterval(() => {
    const waited = performance.now() - started;
    const ready = location.pathname === href && !document.querySelector('[data-loading]');
    if (waited < 850 || (!ready && waited < 6000)) return;
    clearInterval(check);
    veil.style.pointerEvents = 'none';
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'both' });
    setTimeout(() => veil.remove(), 460);
  }, 60);
}
