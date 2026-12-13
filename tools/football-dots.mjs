#!/usr/bin/env node
/* Football-dot numerals for dikshafoundation.org.

   Build-time only. Nothing here runs in the browser. It draws a number as a
   5 x 7 dot matrix, the way a stadium scoreboard does. Each lit dot is a small
   football, a disc with a pentagon patch and five seams. Unlit dots are faint.
   The output is inline SVG that sits beside the real number, which stays in
   the HTML as text for screen readers, search and copy and paste.

   Print one numeral:
     node tools/football-dots.mjs 138
     node tools/football-dots.mjs 2010 --inline   (small size, plain dots)
     node tools/football-dots.mjs 404 --decor     (no text, decoration only)

   Redraw every numeral already in some pages, after a change to this file:
     node tools/football-dots.mjs --write index.html impact.html

   In a page a numeral is a span that carries the digits in data-fd and ends
   with an fd comment. Any other classes on the span are kept.
     <span class="fd fd-display" data-fd="138">...</span><!--/fd-->
*/
import { readFileSync, writeFileSync } from "node:fs";

// 5 x 7 glyphs, top row first. "1" marks a lit dot.
const GLYPHS = {
  0: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  4: ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  5: ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  6: ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  7: ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  8: ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  9: ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
};

const PITCH = 10;   // distance between dot centres
const R = 4.4;      // dot radius
const PATCH = 1.7;  // radius of the pentagon patch
const SEAM = 0.34;  // half the width of a seam
const COLS = 5, ROWS = 7, GAP = 1; // one blank column between digits

const n = (v) => String(Math.round(v * 100) / 100).replace(/^(-?)0\./, "$1.");

// A football, centred on 0 0, in two parts. The disc takes the lit colour. The
// markings, a pentagon and five seams, take the colour of the block behind, so
// they look cut out. The stylesheet hides the markings wherever the dots are
// too small to carry them, and the dot is then a plain disc.
function ball(id) {
  const disc = `M${n(-R)} 0a${R} ${R} 0 1 0 ${n(2 * R)} 0a${R} ${R} 0 1 0 ${n(-2 * R)} 0z`;
  const at = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  let d = "";
  for (let i = 0; i < 5; i++) d += `${i ? "L" : "M"}${n(PATCH * Math.cos(at(i)))} ${n(PATCH * Math.sin(at(i)))}`;
  d += "z";
  for (let i = 0; i < 5; i++) {
    const c = Math.cos(at(i)), s = Math.sin(at(i));
    const p = (r, w) => `${n(r * c - w * s)} ${n(r * s + w * c)}`;
    d += `M${p(PATCH, SEAM)}L${p(R + 0.3, SEAM)}L${p(R + 0.3, -SEAM)}L${p(PATCH, -SEAM)}z`;
  }
  return `<g id="${id}"><path d="${disc}"/><path class="fd-marks" d="${d}"/></g>`;
}

// The ball is drawn once and placed with <use>, so the id must be unique on the
// page. Pass a suffix when the same digits appear twice on one page.
export function svg(digits, suffix = "") {
  if (!/^[0-9]+$/.test(digits)) throw new Error(`Digits 0 to 9 only, got "${digits}"`);
  const id = `fd-ball-${digits}${suffix}`;
  const width = digits.length * COLS * PITCH + (digits.length - 1) * GAP * PITCH;
  const height = ROWS * PITCH;
  let groups = "";
  [...digits].forEach((ch, i) => {
    const x0 = i * (COLS + GAP) * PITCH;
    let off = "", lit = "";
    GLYPHS[ch].forEach((row, r) => {
      [...row].forEach((cell, c) => {
        const cx = x0 + c * PITCH + PITCH / 2, cy = r * PITCH + PITCH / 2;
        if (cell === "1") lit += `<use href="#${id}" x="${n(cx)}" y="${n(cy)}"/>`;
        else off += `M${n(cx)} ${n(cy)}h.01`;
      });
    });
    groups += `<g style="--i:${i}"><path class="fd-off" d="${off}"/><g class="fd-lit">${lit}</g></g>`;
  });
  return `<svg aria-hidden="true" focusable="false" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><defs>${ball(id)}</defs>${groups}</svg>`;
}

// The real number first, as text. Then the drawing, hidden from screen readers.
export function inner(digits, decor = false) {
  return (decor ? "" : `<span class="sr-only">${digits}</span>`) + svg(digits);
}

const SPAN = /(<span class="fd[^"]*" data-fd="([0-9]+)"( data-fd-decor)?>)[\s\S]*?<\/span><!--\/fd-->/g;

function rewrite(file) {
  const before = readFileSync(file, "utf8");
  let count = 0;
  const after = before.replace(SPAN, (_, open, digits, decor) => {
    count++;
    return `${open}${inner(digits, Boolean(decor))}</span><!--/fd-->`;
  });
  if (after !== before) writeFileSync(file, after);
  console.log(`${file}: ${count} numeral${count === 1 ? "" : "s"}`);
}

const args = process.argv.slice(2);
if (args[0] === "--write") {
  args.slice(1).forEach(rewrite);
} else if (args[0]) {
  const decor = args.includes("--decor");
  const size = args.includes("--inline") ? "fd-inline" : "fd-display";
  console.log(`<span class="fd ${size}" data-fd="${args[0]}"${decor ? " data-fd-decor" : ""}>${inner(args[0], decor)}</span><!--/fd-->`);
} else {
  console.log("Usage: football-dots.mjs <digits> [--inline] [--decor] | --write <file>...");
}
