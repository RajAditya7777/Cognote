const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]+`)/;
const MATH = /(\$\$[\s\S]+?\$\$)/;

const apply = (text, pattern, fn) => text.split(pattern).map((part, i) => (i % 2 ? part : fn(part))).join('');

const block = (_, indent, body) => {
  const lines = body.split('\n').filter((line) => line.trim()).map((line) => indent + line.trim());
  return [`${indent}$$`, ...lines, `${indent}$$`].join('\n');
};
const inline = (_, body) => `$$${body.trim().replace(/\s*\n\s*/g, ' ')}$$`;

/**
 * Models write formulas as \(x\), \[x\] or $x$. This turns them all into $$x$$, the one form the page reads.
 * A single $ counts only around something that looks like maths, so prices stay prices.
 */
export function normalizeMath(text) {
  return apply(text, CODE, (part) =>
    apply(
      part
        .replace(/^([ \t]*)\\\[\s*([\s\S]+?)\s*\\\][ \t]*$/gm, block)
        .replace(/^([ \t]*)\$\$[ \t]*(\S.*?)[ \t]*\$\$[ \t]*$/gm, block)
        .replace(/\\\[([\s\S]+?)\\\]/g, inline)
        .replace(/\\\(([\s\S]+?)\\\)/g, inline),
      MATH,
      (rest) => rest.replace(/(?<![\\$\w])\$([A-Za-z]|(?!\s)[^$\n]*[\\^_=][^$\n]*(?<!\s))\$(?![\w$])/g, inline),
    ),
  );
}

/** Changes only the ordinary text of a normalized answer, never its code or formulas. */
export const outsideMath = (text, fn) => apply(text, CODE, (part) => apply(part, MATH, fn));
