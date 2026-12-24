// The landing page opens with a small ring that grows into the hero's ring of light.
// Both sides use these numbers, so the drawn ring and the shader's ring sit in the same place.
export const INTRO_RADIUS = 44; // pixels
export const INTRO_Y = 0.49; // share of the hero's height

const CLASS = 'intro-on';
const LONGEST_MS = 8000;

/**
 * Runs before the page is first painted. Skipped for links into the middle of the page and for reduced motion.
 * The timer opens the page even if the rest of the scripts never arrive.
 */
export const INTRO_SCRIPT =
  `if(location.pathname==='/'&&!location.hash&&!matchMedia('(prefers-reduced-motion: reduce)').matches){` +
  `var c=document.documentElement.classList;c.add('${CLASS}');setTimeout(function(){c.remove('${CLASS}')},${LONGEST_MS})}`;

/** Waits until the ring is drawn and the fonts are in, then lets the hero begin. */
export async function finishIntro(ring) {
  const root = document.documentElement.classList;
  if (!root.contains(CLASS)) return;
  const drawn = (ring?.getAnimations({ subtree: true }) ?? [])
    .filter((animation) => animation.effect.getTiming().iterations === 1)
    .map((animation) => animation.finished);
  await Promise.race([
    Promise.allSettled([...drawn, document.fonts.ready]),
    new Promise((resolve) => setTimeout(resolve, LONGEST_MS / 2)),
  ]);
  root.remove(CLASS);
}
