import { outsideMath } from './math';

/**
 * Models write citations as [1], [1, 2] or 【1】. This turns all of them into [1] or [1][2].
 * Code and formulas stay as they are, and so does a list with numbers above `count`, the number of passages.
 */
export function normalizeCitations(text, count = Infinity) {
  return outsideMath(text, (part) =>
    part
      .replace(/【\s*(\d+)[^】]*】/g, '[$1]')
      .replace(/\[(\d+(?:\s*,\s*\d+)+)\](?!\()/g, (all, list) => {
        const numbers = list.split(',').map(Number);
        return numbers.every((n) => n >= 1 && n <= count) ? numbers.map((n) => `[${n}]`).join('') : all;
      }),
  );
}

/** The passages a normalized text cites. An index in code, such as list[0], is not one. */
export function citedNumbers(text) {
  const found = new Set();
  outsideMath(text, (part) => {
    for (const [, n] of part.matchAll(/\[(\d+)\]/g)) found.add(Number(n));
    return part;
  });
  return found;
}

export const stripCitations = (text) => outsideMath(text, (part) => part.replace(/\s?\[\d+\](?!\()/g, ''));
