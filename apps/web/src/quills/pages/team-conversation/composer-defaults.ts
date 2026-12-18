export const composerDefaultTo = (email?: string | null) =>
  email ? [email] : undefined;

export function composerDefaultCc(
  messages: ReadonlyArray<{ emailCc?: readonly string[] | null }> | undefined,
  visitorEmail?: string | null,
): string[] | undefined {
  if (!messages?.length) return undefined;
  const skip = visitorEmail?.toLowerCase();
  const seen = new Set<string>();
  for (const msg of messages) {
    for (const addr of msg.emailCc ?? []) {
      const normalized = addr.trim().toLowerCase();
      if (normalized && normalized !== skip) seen.add(normalized);
    }
  }
  return seen.size > 0 ? [...seen] : undefined;
}
