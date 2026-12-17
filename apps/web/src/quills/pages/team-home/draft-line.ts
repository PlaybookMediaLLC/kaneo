/** Request titles are customer input. Keep each one a literal line of draft text. */
export function draftLine(title: string) {
  return (
    "- " +
    title
      .replace(/\s+/gu, " ")
      .trim()
      .replace(/[!"#$%&'()*+,\-./:;<=>?@[\\\]^_{|}~\x60]/gu, "\\$&")
  );
}

export function makeDraft(
  chosen: Record<string, string>,
  idempotencyKey: string,
  fallback: string,
) {
  const titles = Object.values(chosen);
  return {
    title:
      titles.length === 1 && titles[0]!.length <= 200 ? titles[0]! : fallback,
    content: titles.map(draftLine).join("\n"),
    idempotencyKey,
    linkedPostIds: Object.keys(chosen),
    publishState: { type: "draft" as const },
  };
}
