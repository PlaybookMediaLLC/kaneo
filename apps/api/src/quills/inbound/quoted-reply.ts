// Pure quoted-reply splitter that runs BEFORE sanitizeInboundHtml so class/id markers
// (gmail_quote, divRplyFwdMsg, outlook reply wrappers) are still intact (#301).

const HTML_QUOTE_MARKERS = [
  /<div\b[^>]*class=["'][^"']*gmail_quote[^"']*["'][^>]*>/i,
  /<div\b[^>]*id=["']divRplyFwdMsg["'][^>]*>/i,
  /<div\b[^>]*id=["']appendonsend["'][^>]*>/i,
  /<div\b[^>]*class=["'][^"']*yahoo_quoted[^"']*["'][^>]*>/i,
  /<blockquote\b[^>]*type=["']cite["'][^>]*>/i,
  /<hr\b[^>]*id=["']stopSpelling["'][^>]*>/i,
];

const TEXT_QUOTE_START_RES = [
  /^On .+wrote:\s*$/i,
  /^-{2,}\s*Original Message\s*-{2,}\s*$/i,
  /^From:\s+.+$/i,
  /^_{5,}\s*$/,
];

/** Splits plain-text email content into new reply text and quoted history. */
export function splitQuotedText(text: string): {
  bodyText: string;
  quotedText: string | null;
} {
  const normalized = text.replace(/\r\n/g, "\n");
  const lines = normalized.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();
    const isMarker = TEXT_QUOTE_START_RES.some((re) => re.test(trimmed));
    const isLeadingBlock =
      trimmed.startsWith(">") &&
      lines.slice(i).every((l) => !l.trim() || l.trim().startsWith(">"));
    if (isMarker || isLeadingBlock) {
      const body = lines.slice(0, i).join("\n").trim();
      const quoted = lines.slice(i).join("\n").trim();
      if (body.length > 0 && quoted.length > 0) {
        return { bodyText: body, quotedText: quoted };
      }
      break;
    }
  }
  return { bodyText: normalized.trim(), quotedText: null };
}

/** Splits raw email HTML (BEFORE sanitization) into reply HTML and quoted HTML. */
export function splitQuotedHtml(html: string): {
  bodyHtml: string;
  quotedHtml: string | null;
} {
  let splitAt = -1;
  for (const re of HTML_QUOTE_MARKERS) {
    const match = re.exec(html);
    if (match && (splitAt === -1 || match.index < splitAt)) {
      splitAt = match.index;
    }
  }
  if (splitAt <= 0) {
    return { bodyHtml: html, quotedHtml: null };
  }
  const bodyHtml = html.slice(0, splitAt).trim();
  const quotedHtml = html.slice(splitAt).trim();
  if (!bodyHtml) return { bodyHtml: html, quotedHtml: null };
  return { bodyHtml, quotedHtml };
}
