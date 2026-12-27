const LINES = [
  (name) => `What’s next${name && `, ${name}`}?`,
  (name) => `What’s up${name && `, ${name}`}?`,
  (name) => `Where do we start${name && `, ${name}`}?`,
  (name) => `Ready when you are${name && `, ${name}`}.`,
  (name) => `What are we learning${name && `, ${name}`}?`,
  (name) => `Good to see you${name && `, ${name}`}.`,
];

function timeOfDay(hour) {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Up late';
}

const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/** A different line each time an empty notebook opens. */
export function greeting(user) {
  const name = capital((user?.name || user?.username || '').trim().split(/\s+/)[0].slice(0, 20));
  const pick = Math.floor(Math.random() * (LINES.length + 1));
  if (pick < LINES.length) return LINES[pick](name);
  const hello = timeOfDay(new Date().getHours());
  const mark = hello === 'Up late' ? '?' : '.';
  return `${hello}${name && `, ${name}`}${mark}`;
}
