// Pure WCAG 2.x color contrast helpers for widget launcher and iframe theming (#317).
// Ensures any admin-selected brand color meets AA contrast (>= 4.5:1 text, >= 3:1 UI).

type Rgb = readonly [number, number, number];

export function parseHexColor(raw: string | undefined | null): Rgb | null {
  if (typeof raw !== "string") return null;
  const c = raw.trim().replace(/^#/, "");
  const h = c.length === 3 ? c.replace(/./g, "$&$&") : c;
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = Number.parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

export const relativeLuminance = ([r, g, b]: Rgb) =>
  0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const NEAR_BLACK: Rgb = [0, 0, 0];
const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const toHex = (rgb: Rgb) =>
  `#${rgb.map((n) => clampByte(n).toString(16).padStart(2, "0")).join("")}`;
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  clampByte(a[0] + (b[0] - a[0]) * t),
  clampByte(a[1] + (b[1] - a[1]) * t),
  clampByte(a[2] + (b[2] - a[2]) * t),
];
const bestAnchor = (against: Rgb): Rgb =>
  contrastRatio(WHITE, against) >= contrastRatio(NEAR_BLACK, against)
    ? WHITE
    : NEAR_BLACK;

function nudgeContrast(from: Rgb, against: Rgb, minRatio: number): Rgb {
  const anchor = bestAnchor(against);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (contrastRatio(mixRgb(from, anchor, mid), against) >= minRatio) hi = mid;
    else lo = mid;
  }
  const nudged = mixRgb(from, anchor, hi);
  return contrastRatio(nudged, against) >= minRatio ? nudged : anchor;
}

export function ensureAccessibleForeground(
  backgroundHex: string | undefined,
  preferredFgHex?: string,
  minRatio = 4.5,
): string {
  const bg = parseHexColor(backgroundHex);
  if (!bg) return preferredFgHex ?? "#ffffff";
  const pref = parseHexColor(preferredFgHex);
  if (!pref) return toHex(bestAnchor(bg));
  return toHex(
    contrastRatio(pref, bg) >= minRatio
      ? pref
      : nudgeContrast(pref, bg, minRatio),
  );
}

/**
 * Adjusts an accent color so it meets at least `minRatio` against `surfaceHex`
 * (useful for borders, icons, or links rendered directly on a light/dark surface).
 */
export function ensureSurfaceContrast(
  accentHex: string | undefined,
  surfaceHex: string,
  minRatio = 3.0,
): string | undefined {
  const accent = parseHexColor(accentHex);
  const surface = parseHexColor(surfaceHex);
  if (!accent || !surface) return accentHex;
  return toHex(
    contrastRatio(accent, surface) >= minRatio
      ? accent
      : nudgeContrast(accent, surface, minRatio),
  );
}
