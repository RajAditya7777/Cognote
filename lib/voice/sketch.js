// Turns the exact lines of a diagram into ones that look drawn by hand.

/** The same seed always gives the same wobble, so a drawing does not change when it is drawn again. */
function randomFrom(seed) {
  let state = 7;
  for (const letter of seed) state = Math.imul(state ^ letter.codePointAt(0), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) + 1013904223;
    return ((state ^ (state >>> 13)) >>> 0) / 4294967296;
  };
}

/** Points along a path made of M, L, V, C and Q. */
export function flatten(d) {
  const points = [];
  for (const [, command, rest] of d.matchAll(/([MLVCQ])([^MLVCQ]*)/g)) {
    const n = rest.match(/-?[\d.]+/g).map(Number);
    const [x0, y0] = points[points.length - 1] ?? [];
    if (command === 'V') points.push([x0, n[0]]);
    else if (command === 'M' || command === 'L') points.push(n);
    else {
      const [x1, y1] = n;
      const [x2, y2] = command === 'C' ? [n[2], n[3]] : [n[0], n[1]];
      const [x3, y3] = n.slice(-2);
      for (let i = 1; i <= 12; i += 1) {
        const t = i / 12;
        const u = 1 - t;
        const mix = command === 'C'
          ? (a, b, c, e) => u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * e
          : (a, b, c, e) => u * u * a + 2 * u * t * b + t * t * e;
        points.push([mix(x0, x1, x2, x3), mix(y0, y1, y2, y3)]);
      }
    }
  }
  return points;
}

/** Evenly spaced points on the same line. */
function space(points, step) {
  const at = [0];
  for (let i = 1; i < points.length; i += 1) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = at[at.length - 1];
  const count = Math.max(2, Math.round(total / step));
  const out = [];
  let i = 1;
  for (let k = 0; k <= count; k += 1) {
    const goal = (total * k) / count;
    while (i < points.length - 1 && at[i] < goal) i += 1;
    const share = (goal - at[i - 1]) / (at[i] - at[i - 1] || 1);
    out.push([points[i - 1][0] + (points[i][0] - points[i - 1][0]) * share, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * share]);
  }
  return out;
}

const n = (value) => value.toFixed(1);

/** One stroke of the pen along the points. */
export function stroke(points, seed, wobble = 1.1, step = 24) {
  const random = randomFrom(seed);
  const p = space(points, step).map(([x, y]) => [x + (random() - 0.5) * 2 * wobble, y + (random() - 0.5) * 2 * wobble]);
  let d = `M${n(p[0][0])},${n(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i += 1) d += `Q${n(p[i][0])},${n(p[i][1])} ${n((p[i][0] + p[i + 1][0]) / 2)},${n((p[i][1] + p[i + 1][1]) / 2)}`;
  const [x, y] = p[p.length - 1];
  return `${d}L${n(x)},${n(y)}`;
}

/** A box in one go, ending a little past where it started, as people draw them. */
export function boxStroke({ x, y, w, h }, seed, r = 12) {
  const corner = (cx, cy, from) => [0, 1, 2, 3].map((i) => {
    const a = from + (i / 3) * (Math.PI / 2);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  const points = [
    [x + r, y], ...corner(x + w - r, y + r, -Math.PI / 2), ...corner(x + w - r, y + h - r, 0),
    ...corner(x + r, y + h - r, Math.PI / 2), ...corner(x + r, y + r, Math.PI), [x + r + 16, y - 1],
  ];
  return stroke(points, seed, 1, 13);
}

/** An arrow: its shaft, then the two sides of its head. A lost one is a row of dashes and has no head. */
export function arrowStrokes(d, seed, lost) {
  const points = flatten(d);
  if (lost) {
    const fine = space(points, 7);
    return fine.flatMap((p, i) => (i % 2 || !fine[i + 1] ? [] : [stroke([p, fine[i + 1]], `${seed}${i}`, 0.4)]));
  }
  const [x, y] = points[points.length - 1];
  const near = space(points, 6);
  const [bx, by] = near[Math.max(0, near.length - 3)];
  const angle = Math.atan2(y - by, x - bx);
  const side = (turn) => stroke([[x - Math.cos(angle + turn) * 11, y - Math.sin(angle + turn) * 11], [x, y]], `${seed}${turn}`, 0.5);
  return [stroke(points, seed, 1.2, 30), side(0.5), side(-0.5)];
}

/** The parts of a diagram in the order a teacher would draw them: an arrow comes just before the box it leads to. */
export function drawingOrder(diagram, plan) {
  const boxes = plan.boxes.map((box) => ({ key: `box-${box.id}`, name: box.label }));
  const lines = plan.lines.map((line, i) => ({ key: `line-${i}`, name: line.text || '', from: line.from, to: line.to }));
  if (diagram.kind === 'exchange') return [...boxes, ...lines];
  const there = new Set();
  const order = [];
  plan.boxes.forEach((box, i) => {
    there.add(box.id);
    for (const line of lines) if (!order.includes(line) && there.has(line.from) && there.has(line.to)) order.push(line);
    order.push(boxes[i]);
  });
  return order;
}
