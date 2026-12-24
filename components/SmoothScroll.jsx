'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

/** Gentle momentum scrolling for the landing page. */
export default function SmoothScroll({ children }) {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.2, anchors: true, autoRaf: true });
    return () => lenis.destroy();
  }, []);

  return children;
}
