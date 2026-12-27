// Diagrams are kept inside answers as a fenced block of JSON, and drawn by Diagram.jsx.
const FENCE = /```diagram\n[\s\S]*?(?:```|$)/g;

export const ICON_NAMES = [
  'laptop', 'desktop', 'phone', 'server', 'database', 'cloud', 'globe', 'router', 'chip', 'code', 'file', 'folder', 'mail', 'message', 'video',
  'user', 'people', 'lock', 'key', 'shield', 'gear', 'clock', 'check', 'cross', 'question', 'warning', 'idea', 'search', 'chart',
  'money', 'bank', 'shop', 'factory', 'truck', 'home', 'book', 'law', 'brain', 'heart', 'cell', 'atom', 'flask', 'bolt', 'fire',
  'water', 'leaf', 'sun', 'magnet', 'package', 'layers', 'refresh', 'rocket', 'start', 'end',
];

const clean = (value, max) => (['string', 'number'].includes(typeof value) ? String(value).replace(/[`\s]+/g, ' ').trim().slice(0, max) : '');
const items = (list, max) => (Array.isArray(list) ? list.slice(0, max) : []);
const icon = (value) => (ICON_NAMES.includes(value) ? value : null);

function readNodes(list, max) {
  const ids = new Set();
  return items(list, max).flatMap((item, i) => {
    const text = clean(item?.label, 44);
    let id = clean(item?.id, 40) || String(i + 1);
    if (!text) return [];
    if (ids.has(id)) id = `${id}-${i}`;
    ids.add(id);
    return [{ id, label: text, detail: clean(item.detail, 80), icon: icon(item.icon) }];
  });
}

/** Links between known nodes, named by id or by label. */
function readLinks(list, nodes) {
  const find = (ref) => {
    const name = clean(ref, 44);
    return (nodes.find((n) => n.id === name) ?? nodes.find((n) => n.label === name))?.id;
  };
  const seen = new Set();
  return items(list, 16).flatMap((item) => {
    const [from, to] = [find(item?.from), find(item?.to)];
    if (!from || !to || from === to || seen.has(`${from}>${to}`)) return [];
    seen.add(`${from}>${to}`);
    return [{ from, to, text: clean(item.text, 28) }];
  });
}

const chain = (nodes) => nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id, text: '' }));

/** One parent for every node but the first root, and no loops. */
function treeLinks(nodes, links) {
  const root = nodes.find((n) => !links.some((l) => l.to === n.id)) ?? nodes[0];
  const parent = new Map();
  const leadsTo = (id, target) => id === target || (parent.has(id) && leadsTo(parent.get(id), target));
  for (const { from, to } of links) if (to !== root.id && !parent.has(to) && !leadsTo(from, to)) parent.set(to, from);
  return nodes.filter((n) => n !== root).map((n) => ({ from: parent.get(n.id) ?? root.id, to: n.id, text: '' }));
}

/** Checks a diagram written by the AI. Returns only the parts that can be drawn, or null. */
export function readDiagram(value) {
  if (!value || typeof value !== 'object') return null;
  const { kind } = value;
  const title = clean(value.title, 80);

  if (kind === 'flow' || kind === 'cycle' || kind === 'tree' || kind === 'layers') {
    const nodes = readNodes(value.nodes, kind === 'cycle' ? 8 : 12);
    if (nodes.length < 2) return null;
    if (kind === 'cycle' || kind === 'layers') return { kind, title, nodes };
    const links = readLinks(value.links, nodes);
    if (kind === 'tree') return { kind, title, nodes, links: treeLinks(nodes, links) };
    return { kind, title, nodes, links: links.length ? links : chain(nodes) };
  }
  if (kind === 'exchange') {
    const actors = [];
    for (const item of items(value.actors, 4)) {
      const name = clean(item?.name ?? item, 24);
      if (name && !actors.some((a) => a.name === name)) actors.push({ name, icon: icon(item?.icon) });
    }
    const known = (name) => actors.some((a) => a.name === name);
    const messages = items(value.messages, 12)
      .map((m) => ({ from: clean(m?.from, 24), to: clean(m?.to, 24), text: clean(m?.text, 60), lost: m?.lost === true }))
      .filter((m) => m.text && m.from !== m.to && known(m.from) && known(m.to));
    const used = actors.filter((a) => messages.some((m) => m.from === a.name || m.to === a.name));
    return messages.length ? { kind, title, actors: used, messages } : null;
  }

  // The first version of voice mode saved these two.
  if (kind === 'steps') {
    const nodes = readNodes(items(value.steps, 8).map((label) => ({ label })), 8);
    return nodes.length > 1 ? { kind: 'flow', title, nodes, links: chain(nodes) } : null;
  }
  if (kind === 'compare') {
    const columns = items(value.columns, 4).map((c) => clean(c, 30)).filter(Boolean);
    const rows = items(value.rows, 8)
      .map((row) => ({ name: clean(row?.name, 40), values: items(row?.values, columns.length).map((v) => clean(v, 90)) }))
      .filter((row) => row.name && row.values.length === columns.length);
    return columns.length > 1 && rows.length ? { kind, title, columns, rows } : null;
  }
  return null;
}

export const writeDiagram = (diagram) => `\`\`\`diagram\n${JSON.stringify(diagram)}\n\`\`\``;

export function parseDiagram(text) {
  try {
    return readDiagram(JSON.parse(text));
  } catch {
    return null;
  }
}

/** For the AI, which has no use for the drawing data in earlier answers. */
export const stripDiagrams = (text) => text.replace(FENCE, '(a diagram was shown)');
