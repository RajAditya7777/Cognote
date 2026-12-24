/** Models write citations as [1], [1, 2] or 【1】. This turns all of them into [1] or [1][2]. */
export function normalizeCitations(text) {
  return text
    .replace(/【\s*(\d+)[^】]*】/g, '[$1]')
    .replace(/\[(\d+(?:\s*,\s*\d+)+)\](?!\()/g, (_, list) => list.split(',').map((n) => `[${n.trim()}]`).join(''));
}

export const stripCitations = (text) => text.replace(/\s?\[\d+\](?!\()/g, '');
