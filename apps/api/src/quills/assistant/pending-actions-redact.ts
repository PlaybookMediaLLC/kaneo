const SECRET_ARG_KEY_RE =
  /(secret|token|password|passwd|passphrase|api[_-]?key|private[_-]?key|access[_-]?key|signing[_-]?key|authorization|bearer|cookie|credential)/i;

export function isSecretArgKey(key: string): boolean {
  return SECRET_ARG_KEY_RE.test(key);
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SECRET_ARG_KEY_RE.test(key)
      ? "[REDACTED]"
      : redactValue(entry, depth + 1);
  }
  return out;
}

export function redactApprovalArgs(
  raw: Record<string, unknown> | null | undefined,
): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  return redactValue(raw, 0) as Record<string, unknown>;
}

export function redactPreviewDiff<
  T extends {
    fields?: Array<{ field: string; before: unknown; after: unknown }>;
  } | null,
>(diff: T): T {
  if (!diff || !Array.isArray(diff.fields)) return diff;
  return {
    ...diff,
    fields: diff.fields.map((item) =>
      SECRET_ARG_KEY_RE.test(item.field)
        ? {
            ...item,
            before: item.before == null ? item.before : "[REDACTED]",
            after: item.after == null ? item.after : "[REDACTED]",
          }
        : item,
    ),
  };
}
