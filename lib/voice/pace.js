// Decides when each part of the board is drawn, from what has been heard so far. The answer reaches us only
// about a second before it is heard, so nothing here depends on how long it will be.
const LONGEST = 4; // seconds the pen rests while there is more to draw
const SHORTEST = 1.6;
const USUAL = 22; // seconds most answers take
const AHEAD = 3; // a name only counts if it is one of the next few parts, so a passing mention does not draw everything

const SMALL = new Set(('a an the of to for in on at is are was has have and or with by from into it its this that not no as be ' +
  'ka ki ke ko se me mein hai hain ho aur ya par kya yeh woh ye wo').split(' '));

// The consonants of Hindi letters, so that "सर्वर" sounds like "server".
const HINDI = {
  क: 'k', ख: 'k', ग: 'g', घ: 'g', च: 'c', छ: 'c', ज: 'j', झ: 'j', ट: 't', ठ: 't', त: 't', थ: 't', ड: 'd', ढ: 'd', द: 'd', ध: 'd',
  ण: 'n', न: 'n', ङ: 'n', ञ: 'n', 'ं': 'n', 'ँ': 'n', प: 'p', फ: 'f', ब: 'b', भ: 'b', म: 'm', र: 'r', 'ृ': 'r', ल: 'l', व: 'v', श: 's', ष: 's', स: 's',
};

function sound(word) {
  const letters = /[\u0900-\u097f]/.test(word)
    ? [...word].map((letter) => HINDI[letter] ?? '').join('')
    : word.replace(/ph/g, 'f').replace(/tion|sion/g, 'sn').replace(/ch/g, 'c').replace(/ck/g, 'k').replace(/c(?=[eiy])/g, 's').replace(/[cq](?!$|[^a-z])/g, 'k')
      .replace(/x/g, 'ks').replace(/w/g, 'v').replace(/z/g, 'j').replace(/[aeiouyh]/g, '');
  return letters.replace(/(.)\1+/g, '$1');
}

const split = (text) => text.toLowerCase().normalize('NFC').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const isHindi = (word) => /[\u0900-\u097f]/.test(word);

/** Whether two words are the same, allowing for endings ("pump", "pumped") and for Hindi spelling. */
function same(a, b) {
  if (a === b) return true;
  const [short, long] = a.length < b.length ? [a, b] : [b, a];
  if (isHindi(a) === isHindi(b)) return short.length >= 4 && long.startsWith(short) && long.length - short.length <= 4;
  const [x, y] = [sound(a), sound(b)];
  return x.length >= 3 && x === y;
}

/** What has to be heard for each part to count as named: all of its words, or enough of the ones no other part has. */
function clues(parts) {
  const words = parts.map((p) => split(p.name).filter((w) => !SMALL.has(w)));
  return parts.map((part, i) => ({
    all: words[i],
    own: words[i].filter((w) => w.length > 1 && !words.some((other, j) => parts[j].name !== part.name && other.some((o) => same(o, w)))),
  }));
}

/** The place just after a part is named, or -1. */
function named({ all, own }, said, from) {
  if (!all.length) return -1;
  for (let i = from; i < said.length; i += 1) {
    if (all.every((word, j) => said[i + j] && same(word, said[i + j]))) return i + all.length;
  }
  const enough = own.length > 4 ? Math.ceil(own.length * 0.4) : 1;
  const places = own.map((word) => said.findIndex((heard, i) => i >= from && same(word, heard))).filter((i) => i >= 0).sort((a, b) => a - b);
  return own.length && places.length >= enough ? places[enough - 1] + 1 : -1;
}

/**
 * One lesson. `parts` are { key, name, group }: the title, then pictures (group 1, 2, …), and points (group 'point').
 * `next(parts, drawn, hearing, beside)` gives the parts that are due, in order.
 */
export function createPace() {
  let readTo = 0; // words already matched
  let reached = -1; // the furthest part that has been named
  let goal = -1; // the furthest part that may be drawn
  let since = 0; // when the voice last came to a new part, or the pen drew one by itself
  let known = null;
  let found = [];
  let line = []; // what the voice walks through
  const early = []; // pictures the voice went to before their turn

  return function next(parts, drawn, { text, seconds, done }, beside) {
    const left = parts.filter((p) => !drawn.has(p.key));
    if (done || !left.length) return left;
    if (left[0].group === 'title') return [left[0]];

    const pictures = parts.filter((p) => typeof p.group === 'number');
    const points = parts.filter((p) => p.group === 'point');
    const arrange = () => {
      known = parts;
      const rank = (p) => (drawn.has(p.key) ? -2 : early.includes(p.group) ? -1 : 0);
      line = pictures.length ? [...pictures].sort((a, b) => rank(a) - rank(b)) : points;
      found = clues(line);
    };
    if (known !== parts) arrange();

    // The last one drawn is still listened for: hearing it now means the next one is not due yet.
    const count = line.filter((p) => drawn.has(p.key)).length;
    const from = Math.max(reached + 1, count - 1, 0);
    const said = split(text);
    for (let i = from, names = 0; i < line.length && names < AHEAD; i += 1) {
      if (line[i].group !== line[from].group && names > 1) break;
      if (line[i].name) names += 1;
      const place = named(found[i], said, readTo);
      if (place < 0) continue;
      readTo = place;
      reached = i;
      goal = Math.max(goal, i);
      since = seconds;
      break;
    }

    // The voice may start with another picture. If nothing of this one has been named, the pen follows it there.
    const start = line.findIndex((p) => p.group === line[count]?.group);
    if (pictures.length && count < line.length && reached < start) {
      const here = line.filter((p) => p.group === line[count].group).map((p) => p.name);
      for (const group of new Set(line.slice(count).map((p) => p.group))) {
        if (group === line[count].group) continue;
        const [one, two] = line.flatMap((p, i) => (p.group === group && p.name ? [i] : []));
        if (two === undefined || here.includes(line[one].name) || here.includes(line[two].name)) continue;
        const first = named(found[one], said, readTo);
        const second = first < 0 ? -1 : named(found[two], said, first);
        if (second < 0) continue;
        const key = line[two].key;
        early.push(group);
        arrange();
        readTo = second;
        reached = line.findIndex((p) => p.key === key);
        goal = reached;
        since = seconds;
        break;
      }
    }

    if (goal < count && count < line.length) {
      // An arrow without words belongs to the box it leads to.
      let end = count;
      while (end < line.length - 1 && !line[end].name) end += 1;
      const steps = line.slice(count).filter((p) => p.name).length || 1;
      const rest = Math.min(LONGEST, Math.max(SHORTEST, (USUAL - seconds) / steps));
      if (!count || seconds - since >= rest) {
        since = seconds;
        goal = end;
      }
    }
    const due = line.slice(count, goal + 1);
    if (!pictures.length) return due;

    // Beside the picture, points keep up with it. Below it, they are written once it is finished, so the view does not jump.
    const written = points.filter((p) => drawn.has(p.key)).length;
    if (written < points.length) {
      const ready = beside ? count / pictures.length >= (written + 0.8) / points.length : count === pictures.length && !due.length && seconds - since >= 0.8;
      if (ready) due.push(points[written]);
    }
    return due;
  };
}

/** Tells the AI in which order the board is drawn, so that it explains each part as it appears. */
export function walkthrough(diagrams) {
  const parts = (d) => (d.kind === 'exchange'
    ? [...d.actors.map((a) => a.name), ...d.messages.map((m) => `${m.text} (${m.from} to ${m.to}${m.lost ? ', lost' : ''})`)]
    : d.nodes.map((n) => n.label)).join('; ');
  return `The board is still empty. It is drawn part by part, each at the moment you say its name, in this order. ${diagrams.map((d, i) => `Picture ${i + 1}, "${d.title}": ${parts(d)}.`).join(' ')} ` +
    'Now teach it in the language of the student, in your own natural words. Never read the names out as a list and never say "picture 1": use each name inside a full sentence that explains what happens there and why, ' +
    'and only then go to the next name. Your first sentence already explains the first part. ' +
    `${diagrams.length > 1 ? 'Finish each picture before you go to the next. ' : ''}Keep going until the last part is explained, then sum up in one sentence.`;
}
