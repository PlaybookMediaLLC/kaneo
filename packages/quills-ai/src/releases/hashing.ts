const FNV1A_32_OFFSET = 0x811c9dc5;
const FNV1A_32_PRIME = 0x01000193;

const FNV1A_64_OFFSET = 0xcbf29ce484222325n;
const FNV1A_64_PRIME = 0x100000001b3n;
const FNV1A_64_MASK = 0xffffffffffffffffn;

function encodeUtf8(value: string): Uint8Array {
  return new TextEncoder().encode(value);
}

/**
 * Pure deterministic 32-bit FNV-1a hash returning an integer bucket in 0..99.
 * Uses a null separator so `(workspaceId, conversationId)` boundaries cannot collide.
 */
export function hashRolloutBucket(
  workspaceId: string,
  conversationId: string,
): number {
  const bytes = encodeUtf8(`${workspaceId}\0${conversationId}`);
  let hash = FNV1A_32_OFFSET;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= bytes[i]!;
    hash = Math.imul(hash, FNV1A_32_PRIME) >>> 0;
  }
  return (hash >>> 0) % 100;
}

function canonicalizeValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) =>
      item === undefined ? null : canonicalizeValue(item),
    );
  }
  const record = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    const entry = record[key];
    if (entry !== undefined) {
      sorted[key] = canonicalizeValue(entry);
    }
  }
  return sorted;
}

/**
 * Deterministic canonical JSON stringification with recursively sorted object keys.
 */
export function canonicalJsonStringify(value: unknown): string {
  return JSON.stringify(canonicalizeValue(value));
}

/**
 * Computes a deterministic 64-bit hex FNV-1a digest over canonical JSON of a config snapshot.
 */
export function computeConfigSnapshotDigest(snapshot: unknown): string {
  const canonical = canonicalJsonStringify(snapshot);
  const bytes = encodeUtf8(canonical);
  let hash = FNV1A_64_OFFSET;
  for (let i = 0; i < bytes.length; i += 1) {
    hash ^= BigInt(bytes[i]!);
    hash = (hash * FNV1A_64_PRIME) & FNV1A_64_MASK;
  }
  return hash.toString(16).padStart(16, "0");
}
