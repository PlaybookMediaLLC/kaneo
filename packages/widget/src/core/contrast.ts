// Pure WCAG 2.x color contrast helpers for widget launcher and iframe theming (#317).
// Ensures any admin-selected brand color meets AA contrast (>= 4.5:1 text, >= 3:1 UI).

type Rgb = readonly [number, number, number];

export function parseHexColor(raw: string | undefined | null): Rgb | null {
  if (typeof raw !== "string") return null;
  const clean = raw.trim().replace(/^#/, "");
  const hex = clean.length === 3 ? clean.replace(/./g, "$&$&") : clean;
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  const n = Number.parseInt(hex, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function linearize(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(rgb: Rgb): number {
  return (
    0.2126 * linearize(rgb[0]) +
    0.7152 * linearize(rgb[1]) +
    0.0722 * linearize(rgb[2])
  );
}

export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const WHITE: Rgb = [255, 255, 255];
const NEAR_BLACK: Rgb = [0, 0, 0]; // Guarantees >= sqrt(21) ≈ 4.58:1 for every sRGB color.

const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));

function toHex(rgb: Rgb): string {
  return `#${rgb.map((n) => clampByte(n).toString(16).padStart(2, "0")).join("")}`;
}

function mixRgb(a: Rgb, b: Rgb, t: number): Rgb {
  return [
    clampByte(a[0] + (b[0] - a[0]) * t),
    clampByte(a[1] + (b[1] - a[1]) * t),
    clampByte(a[2] + (b[2] - a[2]) * t),
  ];
}

function nudgeContrast(from: Rgb, against: Rgb, minRatio: number): Rgb {
  const anchor =
    contrastRatio(WHITE, against) >= contrastRatio(NEAR_BLACK, against)
      ? WHITE
      : NEAR_BLACK;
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

/**
 * Returns a foreground hex color guaranteed to meet `minRatio` (default 4.5 for WCAG AA text)
 * against `backgroundHex`. Keeps `preferredFgHex` when it already passes; otherwise nudges it
 * toward black or white, falling back to `#ffffff` or `#000000` (whichever yields higher contrast).
 */
export function ensureAccessibleForeground(
  backgroundHex: string | undefined,
  preferredFgHex?: string,
  minRatio = 4.5,
): string {
  const bg = parseHexColor(backgroundHex);
  if (!bg) return preferredFgHex ?? "#ffffff";
  const pref = parseHexColor(preferredFgHex);
  if (pref) {
    return toHex(
      contrastRatio(pref, bg) >= minRatio
        ? pref
        : nudgeContrast(pref, bg, minRatio),
    );
  }
  return toHex(
    contrastRatio(WHITE, bg) >= contrastRatio(NEAR_BLACK, bg)
      ? WHITE
      : NEAR_BLACK,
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
