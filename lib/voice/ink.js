// Draws what is already on the page stroke by stroke, with a pen that follows.
const STROKES = '[data-ink], [data-icon] :is(path, rect, circle, line, polyline, ellipse), [data-glyph]';
const isGlyph = (node) => node.hasAttribute('data-glyph');

const hide = (node, value) => {
  node.style[node.namespaceURI.endsWith('svg') ? 'fillOpacity' : 'opacity'] = value;
};

/** Where the pen is after `share` of a stroke, in pixels of the window. */
function tip(node, share, length) {
  if (isGlyph(node)) {
    const box = node.getBoundingClientRect();
    return [box.left + box.width * share, box.top + box.height * (0.72 - 0.25 * Math.sin(share * Math.PI))];
  }
  const { x, y } = node.getPointAtLength(length * share).matrixTransform(node.getScreenCTM());
  return [x, y];
}

function run(duration, frame, end) {
  let request;
  let start;
  const tick = (now) => {
    start ??= now;
    const share = Math.min(1, (now - start) / duration);
    frame(share);
    if (share < 1) request = requestAnimationFrame(tick);
    else end();
  };
  request = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(request);
}

/** Draws everything in `element`. `hurry` is above 1 when the voice is ahead of the pen. Returns a function that finishes at once. */
export function ink(element, { hurry = 1, onMove, onDone }) {
  const strokes = [...element.querySelectorAll(STROKES)].map((node) => {
    const length = isGlyph(node) ? 13 : node.getTotalLength();
    if (isGlyph(node)) hide(node, 0);
    else {
      node.style.strokeDasharray = `${length} ${length + 2}`;
      node.style.strokeDashoffset = length + 1;
    }
    return { node, length };
  });
  const total = strokes.reduce((sum, s) => sum + s.length, 0);
  const longest = strokes.every((s) => isGlyph(s.node)) ? 2400 : 1500;
  const duration = Math.max(280, Math.min(longest, total / 0.62)) / hurry;
  element.querySelectorAll('[data-wash]').forEach((node) => node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duration + 250, easing: 'ease-in' }));

  let at = 0; // the stroke being drawn
  let before = 0; // the length of all strokes before it
  const clear = ({ node }) => {
    if (isGlyph(node)) return hide(node, '');
    node.style.strokeDasharray = '';
    node.style.strokeDashoffset = '';
  };
  const finish = () => {
    strokes.slice(at).forEach(clear);
    at = strokes.length;
  };
  const cancel = run(duration, (share) => {
    while (at < strokes.length && before + strokes[at].length <= share * total) {
      clear(strokes[at]);
      before += strokes[at].length;
      at += 1;
    }
    const current = strokes[at];
    if (!current) return;
    const part = (share * total - before) / current.length;
    if (!isGlyph(current.node)) current.node.style.strokeDashoffset = current.length * (1 - part);
    onMove(...tip(current.node, part, current.length));
  }, () => { finish(); onDone(); });
  return () => { cancel(); finish(); };
}

/** Moves the pen along something already drawn, to point at it again. */
export function trace(element, { onMove, onDone }) {
  const node = element.querySelector('[data-ink]');
  if (!node) { onDone(); return () => {}; }
  const length = node.getTotalLength();
  return run(1100, (share) => onMove(...tip(node, share, length)), onDone);
}
