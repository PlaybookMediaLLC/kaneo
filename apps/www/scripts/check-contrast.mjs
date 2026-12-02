// Fails when a palette text pair in app/globals.css drops below WCAG AA (4.5:1).
import { readFileSync } from "node:fs";

const css = readFileSync(
  new URL("../app/globals.css", import.meta.url),
  "utf8",
);
const tokens = Object.fromEntries(
  [...css.matchAll(/--color-([a-z]+-\d+):\s*([^;]+);/g)].map((m) => [
    m[1],
    m[2].trim(),
  ]),
);

function hexToRgb(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

// OKLCH → linear sRGB (Björn Ottosson's OKLab matrices).
function oklchToLinear(l, c, h) {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ].map((v) => Math.min(1, Math.max(0, v)));
}

function luminance(name) {
  const value = tokens[name];
  if (!value) throw new Error(`Unknown palette token: ${name}`);
  let linear;
  if (value.startsWith("#")) {
    linear = hexToRgb(value).map((v) =>
      v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
    );
  } else {
    const [, l, c, h] = value.match(/oklch\(([\d.]+)% ([\d.]+) ([\d.]+)\)/);
    linear = oklchToLinear(l / 100, Number(c), Number(h));
  }
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrast(fg, bg) {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background]: body text, muted text and primary buttons/links in both themes.
const pairs = [
  ["graphite-900", "paper-50"],
  // slate-600 measures 4.47:1 on paper, so muted text uses slate-700; slate-600 is for icons.
  ["slate-700", "paper-50"],
  ["slate-700", "stone-50"],
  ["slate-700", "stone-100"],
  ["indigo-600", "paper-50"],
  ["paper-50", "indigo-600"],
  ["paper-50", "graphite-900"],
  ["slate-400", "graphite-900"],
  ["slate-400", "graphite-800"],
  ["indigo-400", "graphite-900"],
  ["graphite-950", "indigo-400"],
];

let failed = false;
for (const [fg, bg] of pairs) {
  const ratio = contrast(fg, bg);
  const ok = ratio >= 4.5;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${fg} on ${bg}: ${ratio.toFixed(2)}:1`);
}
process.exitCode = failed ? 1 : 0;
