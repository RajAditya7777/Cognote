/** What the pet does by itself: how likely each is, and how long it takes in milliseconds. */
const IDLE = {
  look: [4, 3200],
  walk: [3, 2600],
  hop: [3, 1300],
  wave: [2, 2200],
  dance: [2, 3200],
  stretch: [2, 2400],
  read: [2, 6500],
  tap: [2, 3400],
  sleep: [1, 16000],
};

/** What it does when it is clicked. */
const CLICKED = { hop: 1300, spin: 1000, love: 2000, wave: 2200, dance: 2400, squish: 900 };

const SAYINGS = {
  hello: ['Hi!', 'Hello there.', 'Hey, you.', 'Oh, hi!'],
  alone: ['Hmm…', 'La la la…', 'Nice and quiet.', 'I’m right here.', 'Ready?', 'What are you building?'],
  clicked: ['You can do it!', 'You got this.', 'What are you building?', 'One topic at a time.', 'Hehe, that tickles.', 'Small steps count.', 'I believe in you.', 'Had some water?', 'You’re doing great.', 'Let’s learn something.', 'Boop!', 'Again, again!', 'Future you says thanks.', 'Deep breath. Go.'],
  late: ['It’s late. One more, then bed?', 'Sleep helps you remember.'],
  woken: ['Huh? I’m awake!', 'Five more minutes…', 'I was only resting my eyes.'],
  dizzy: ['Whoa, the room is spinning.', 'Too… many… boops.'],
};

const recent = [];

/** A random item, but not one that came up in the last few picks. */
function fresh(items) {
  const unused = items.filter((item) => !recent.includes(item));
  const from = unused.length ? unused : items;
  const item = from[Math.floor(Math.random() * from.length)];
  recent.push(item);
  if (recent.length > 6) recent.shift();
  return item;
}

export function say(kind) {
  const hour = new Date().getHours();
  if (kind === 'clicked' && (hour >= 23 || hour < 5) && Math.random() < 0.25) return fresh(SAYINGS.late);
  return fresh(SAYINGS[kind]);
}

/** Never the same thing twice in a row. A calm pet stays where it is, so it does not distract from reading. */
export function nextIdle(last, calm) {
  const options = Object.entries(IDLE).filter(([mood]) => mood !== last && !(calm && ['walk', 'dance', 'hop'].includes(mood)));
  let left = Math.random() * options.reduce((sum, [, [chance]]) => sum + chance, 0);
  const [mood, [, time]] = options.find(([, [chance]]) => (left -= chance) < 0) ?? options[0];
  return { mood, time: time * (0.85 + Math.random() * 0.4) };
}

export function nextClicked(last) {
  const options = Object.keys(CLICKED).filter((mood) => mood !== last);
  const mood = options[Math.floor(Math.random() * options.length)];
  return { mood, time: CLICKED[mood] };
}

/** The Santa hat comes out in December and goes back in the box after 6 January. */
export function hatSeason(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}
