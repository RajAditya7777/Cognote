// Works out where everything in a diagram goes, in pixels, for the width there is.
const LINE = 16; // height of a line of text
const CHAR = 7; // width of a typical letter

/** Breaks a label into lines that fit, cutting only what is far too long. */
export function wrap(text, width, maxLines = 3) {
  const room = Math.max(6, Math.floor(width / CHAR));
  const lines = [''];
  for (const word of text.split(' ').flatMap((w) => w.match(new RegExp(`.{1,${room}}`, 'gu')) ?? [])) {
    const last = lines[lines.length - 1];
    if (!last) lines[lines.length - 1] = word;
    else if (last.length + word.length < room) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  if (lines.length <= maxLines) return lines;
  return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1].slice(0, room - 1)}…`];
}

/** A node with its icon above the words. */
function card(node, w) {
  const lines = wrap(node.label, w - 18);
  return { ...node, w, lines, h: (node.icon ? 50 : 24) + lines.length * LINE };
}

/** Boxes in one row share the tallest height. */
const level = (boxes) => {
  const h = Math.max(...boxes.map((b) => b.h));
  boxes.forEach((b) => { b.h = h; });
  return h;
};

const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];

function isChain(nodes, links) {
  if (links.length !== nodes.length - 1) return false;
  return links.every((l, i) => links.findIndex((o) => o.from === l.from) === i && links.findIndex((o) => o.to === l.to) === i);
}

/** Steps in order, running left to right and then back again on the next row. */
function snake({ nodes, links }, width) {
  const next = new Map(links.map((l) => [l.from, l]));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let id = nodes.find((n) => !links.some((l) => l.to === n.id))?.id;
  const order = [];
  while (id && order.length < nodes.length) {
    order.push(byId.get(id));
    id = next.get(id)?.to;
  }
  if (order.length < nodes.length) return null; // a loop beside a chain

  const gap = links.some((l) => l.text) ? 92 : 44;
  const columns = Math.max(1, Math.min(4, order.length, Math.floor((width + gap) / (104 + gap))));
  const w = Math.min(156, (width - gap * (columns - 1)) / columns);
  const left = (width - columns * w - (columns - 1) * gap) / 2;
  const boxes = order.map((node) => card(node, w));
  let y = 6;
  for (let r = 0; r * columns < boxes.length; r += 1) {
    const row = boxes.slice(r * columns, (r + 1) * columns);
    const h = level(row);
    row.forEach((box, i) => {
      box.x = left + (r % 2 ? columns - 1 - i : i) * (w + gap);
      box.y = y;
    });
    y += h + 46;
  }
  const lines = boxes.slice(1).map((b, i) => {
    const a = boxes[i];
    const link = { from: a.id, to: b.id, text: next.get(a.id).text };
    const [ax, ay] = middle(a);
    const [bx] = middle(b);
    if (a.y !== b.y) return { d: `M${ax},${a.y + a.h + 4}L${bx},${b.y - 7}`, ...link, x: ax, y: a.y + a.h + 23, room: w };
    const right = bx > ax;
    return { d: `M${right ? a.x + w + 4 : a.x - 4},${ay}L${right ? b.x - 7 : b.x + w + 7},${ay}`, ...link, x: (ax + bx) / 2, y: ay - 14, room: gap - 4 };
  });
  return { width, height: y - 40, boxes, lines };
}

/** Steps that branch, join or go back, in rows from top to bottom. */
function graph({ nodes, links }, width) {
  // Links that lead back to where the path came from do not count for the rows.
  const back = new Set();
  const state = new Map();
  const visit = (id) => {
    state.set(id, 'open');
    for (const link of links.filter((l) => l.from === id)) {
      if (state.get(link.to) === 'open') back.add(link);
      else if (!state.has(link.to)) visit(link.to);
    }
    state.set(id, 'done');
  };
  [...nodes.filter((n) => !links.some((l) => l.to === n.id)), ...nodes].forEach((n) => state.has(n.id) || visit(n.id));

  const rank = new Map(nodes.map((n) => [n.id, 0]));
  for (let pass = 0; pass < nodes.length; pass += 1) {
    for (const l of links) if (!back.has(l)) rank.set(l.to, Math.max(rank.get(l.to), rank.get(l.from) + 1));
  }
  const rows = [];
  nodes.forEach((n) => (rows[rank.get(n.id)] ??= []).push(n));

  const side = links.some((l) => back.has(l) || rank.get(l.to) - rank.get(l.from) > 1) ? 40 : 0;
  const most = Math.max(...rows.map((r) => r.length));
  const total = Math.max(width, most * 96 + (most - 1) * 18 + side * 2);
  const w = Math.min(150, (total - side * 2 - (most - 1) * 18) / most);
  const place = new Map();
  let y = 6;
  for (const row of rows) {
    // Under their parents, so lines cross less.
    const pull = (n) => {
      const above = links.filter((l) => l.to === n.id && place.has(l.from)).map((l) => middle(place.get(l.from))[0]);
      return above.length ? above.reduce((a, b) => a + b, 0) / above.length : total / 2;
    };
    const boxes = row.map((n) => ({ n, at: pull(n) })).sort((a, b) => a.at - b.at).map(({ n }) => card(n, w));
    const h = level(boxes);
    const space = Math.min(w + 60, (total - side * 2) / boxes.length);
    boxes.forEach((box, i) => {
      box.x = total / 2 + (i - (boxes.length - 1) / 2) * space - w / 2;
      box.y = y;
      place.set(box.id, box);
    });
    y += h + 54;
  }
  const lines = links.map((l) => {
    const [a, b] = [place.get(l.from), place.get(l.to)];
    const [ax, ay] = middle(a);
    const [bx, by] = middle(b);
    if (back.has(l) || rank.get(l.to) - rank.get(l.from) > 1) {
      // Around the outside: back on the right, ahead on the left.
      const right = back.has(l);
      const edge = right ? Math.max(a.x + a.w, b.x + b.w) + 34 : Math.min(a.x, b.x) - 34;
      const [sx, ex] = right ? [a.x + a.w + 4, b.x + b.w + 7] : [a.x - 4, b.x - 7];
      const turn = (from, to) => from + Math.sign(to - from) * 14;
      return { d: `M${sx},${ay}L${turn(edge, sx)},${ay}Q${edge},${ay} ${edge},${turn(ay, by)}L${edge},${turn(by, ay)}Q${edge},${by} ${turn(edge, ex)},${by}L${ex},${by}`, ...l, x: edge + (right ? -12 : 12), y: (ay + by) / 2, room: 96 };
    }
    const [y1, y2] = [a.y + a.h + 4, b.y - 7];
    const half = (y1 + y2) / 2;
    return { d: `M${ax},${y1}C${ax},${half} ${bx},${half} ${bx},${y2}`, ...l, x: (ax + bx) / 2, y: half, room: 96 };
  });
  return { width: total, height: y - 48, boxes: [...place.values()], lines };
}

/** Stages that repeat, around a ring. */
function cycle({ nodes }, width) {
  const w = Math.min(128, width * 0.31);
  const boxes = nodes.map((node) => card(node, w));
  const h = level(boxes);
  const rx = Math.min(230, (width - w) / 2 - 2);
  const angle = (i) => ((i / nodes.length) * 2 - 0.5) * Math.PI;
  const clash = (ry) => {
    boxes.forEach((box, i) => {
      box.x = width / 2 + Math.cos(angle(i)) * rx - w / 2;
      box.y = ry + Math.sin(angle(i)) * ry + 6;
    });
    return boxes.some((a, i) => boxes.some((b, j) => j > i && Math.abs(a.x - b.x) < w + 12 && Math.abs(a.y - b.y) < h + 26));
  };
  let ry = 80;
  while (clash(ry) && ry < 600) ry += 10;

  const inside = (box, x, y, pad) => x > box.x - pad && x < box.x + w + pad && y > box.y - pad && y < box.y + h + pad;
  const lines = boxes.map((a, i) => {
    const b = boxes[(i + 1) % boxes.length];
    const points = [];
    for (let s = 0; s <= 60; s += 1) {
      const t = angle(i + s / 60);
      const [x, y] = [width / 2 + Math.cos(t) * rx, ry + Math.sin(t) * ry + 6 + h / 2];
      if (!inside(a, x, y, 4) && !inside(b, x, y, 7)) points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return { d: points.length > 1 ? `M${points.join('L')}` : '', from: a.id, to: b.id };
  });
  return { width, height: Math.max(...boxes.map((b) => b.y)) + h + 6, boxes, lines: lines.filter((l) => l.d) };
}

/** A main idea on the left that branches out to the right. */
function tree({ nodes, links }, width) {
  const children = (id) => links.filter((l) => l.from === id).map((l) => nodes.find((n) => n.id === l.to));
  const root = nodes.find((n) => !links.some((l) => l.to === n.id));
  const depth = (node) => 1 + Math.max(0, ...children(node.id).map(depth));
  const levels = depth(root);
  const gap = 38;
  const w = Math.max(98, Math.min(190, (width - gap * (levels - 1)) / levels));
  const total = Math.max(width, levels * w + (levels - 1) * gap);
  const left = (total - levels * w - (levels - 1) * gap) / 2;
  const boxes = [];
  const lines = [];
  let y = 4;
  const put = (node, at) => {
    const beside = Boolean(node.icon) && w >= 120;
    const words = wrap(node.label, w - (beside ? 50 : 20));
    const box = { ...node, icon: beside ? node.icon : null, beside, w, lines: words, h: 22 + words.length * LINE, x: left + at * (w + gap) };
    boxes.push(box);
    const below = children(node.id).map((child) => put(child, at + 1));
    if (below.length) box.y = (middle(below[0])[1] + middle(below[below.length - 1])[1]) / 2 - box.h / 2;
    else {
      box.y = y;
      y += box.h + 12;
    }
    for (const b of below) {
      const [x1, y1, x2, y2] = [box.x + w + 3, middle(box)[1], b.x - 7, middle(b)[1]];
      lines.push({ d: `M${x1},${y1}C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`, from: box.id, to: b.id });
    }
    return box;
  };
  put(root, 0);
  // A tall parent with one short child can reach above the top.
  const top = Math.min(...boxes.map((b) => b.y)) - 4;
  const height = Math.max(...boxes.map((b) => b.y + b.h)) - top + 4;
  return { width: total, height, boxes, lines, shift: -top };
}

/** Parts that rest on each other, as a stack of slabs. */
function layers({ nodes }, width) {
  const w = Math.min(width - 24, 520);
  let y = 16;
  const boxes = nodes.map((node) => {
    const room = w - (node.icon ? 74 : 40);
    const lines = wrap(node.label, room, 2);
    const small = node.detail ? wrap(node.detail, room * 1.12, 2) : [];
    const box = { ...node, slab: true, beside: Boolean(node.icon), w, lines, small, h: 24 + lines.length * LINE + small.length * 15, x: (width - w - 12) / 2, y };
    y += box.h + 18;
    return box;
  });
  return { width, height: y - 8, boxes, lines: [] };
}

/** Messages between sides. Time runs down, so every arrow slopes the way it travels. */
function exchange({ actors, messages }, width) {
  const total = Math.max(width, actors.length * 104);
  const share = total / actors.length;
  const boxes = actors.map((a, i) => ({ ...card({ ...a, id: a.name, label: a.name }, Math.min(132, share - 12)), i }));
  const top = level(boxes) + 6;
  boxes.forEach((box) => {
    box.x = (box.i + 0.5) * share - box.w / 2;
    box.y = 6;
  });
  const at = (name) => (actors.findIndex((a) => a.name === name) + 0.5) * share;
  let y = top + 14;
  const lines = messages.map(({ from, to, text, lost }) => {
    const [a, b] = [at(from), at(to)];
    const words = wrap(text, Math.abs(b - a) - 24, 2);
    y += words.length * LINE + 10;
    const reach = a + (b - a) * (lost ? 0.62 : 1);
    const slope = lost ? 10 : 16;
    const line = { d: `M${a},${y}L${reach + (lost ? 0 : Math.sign(a - b) * 7)},${y + slope}`, words, lost, text, x: (a + b) / 2, y: y - 6 - (words.length - 1) * LINE, end: [reach, y + slope] };
    y += slope + 10;
    return line;
  });
  return { width: total, height: y + 8, boxes, lines, rails: actors.map((a) => ({ x: at(a.name), y1: top + 4, y2: y + 4 })) };
}

export function layout(diagram, width) {
  switch (diagram.kind) {
    case 'cycle': return diagram.nodes.length > 2 ? cycle(diagram, width) : snake({ nodes: diagram.nodes, links: [{ from: diagram.nodes[0].id, to: diagram.nodes[1].id, text: '' }] }, width);
    case 'tree': return tree(diagram, width);
    case 'layers': return layers(diagram, width);
    case 'exchange': return exchange(diagram, width);
    default: return (isChain(diagram.nodes, diagram.links) && snake(diagram, width)) || graph(diagram, width);
  }
}
