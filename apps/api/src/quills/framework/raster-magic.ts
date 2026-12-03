const PREFIXES: ReadonlyArray<[string, readonly number[]]> = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38]],
  ["image/webp", [0x52, 0x49, 0x46, 0x46]],
];

const WEBP_TAG = [0x57, 0x45, 0x42, 0x50];

function hasBytesAt(
  buf: Uint8Array,
  offset: number,
  expected: readonly number[],
): boolean {
  return expected.every((byte, idx) => buf[offset + idx] === byte);
}

/** Verify raster image magic bytes for local-driver uploads (PNG, JPEG, GIF, WebP). */
export function matchesRasterMagicBytes(
  buf: Uint8Array,
  contentType: string,
): boolean {
  const entry = PREFIXES.find(([mime]) => mime === contentType);
  if (!entry) return false;
  if (buf.length < 12) return false;
  if (!hasBytesAt(buf, 0, entry[1])) return false;
  return contentType !== "image/webp" || hasBytesAt(buf, 8, WEBP_TAG);
}
