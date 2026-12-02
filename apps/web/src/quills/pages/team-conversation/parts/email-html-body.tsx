import DOMPurify from "dompurify";
import { ChevronDown, ChevronRight, ImageOff } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";

export interface EmailHtmlBodyProps {
  html: string;
  quotedText?: string | null;
  quotedHtml?: string | null;
}

const IMG_TAG_RE = /<img\b[^>]*>/gi;
const REMOTE_DATA_ATTR_RE = /\bdata-remote-src=(["'])(https?:\/\/[^"']+)\1/i;
const EXTERNAL_SRC_RE = /\bsrc=(["'])((?:https?:)?\/\/[^"']+)\1/i;
const QUILLS_INLINE_RE = /\bdata-quills-inline=(["'])1\1/i;
const QUILLS_FILE_RE = /quills-file:\/\/[^\s"'<>]+/gi;
const ANCHOR_TAG_RE = /<a\b([^>]*)>/gi;

function hardenAnchorTags(html: string): string {
  return html.replace(ANCHOR_TAG_RE, (_full, rawAttrs: string) => {
    const cleaned = rawAttrs
      .replace(/\s+(?:target|rel)=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
      .trim();
    const attrs = cleaned ? ` ${cleaned}` : "";
    return `<a${attrs} target="_blank" rel="noopener noreferrer">`;
  });
}

function processImageTags(
  html: string,
  allowRemoteImages: boolean,
): { html: string; blockedImages: number } {
  let blockedImages = 0;
  const rewritten = html.replace(IMG_TAG_RE, (tag) => {
    const remoteMatch = REMOTE_DATA_ATTR_RE.exec(tag);
    if (remoteMatch) {
      if (allowRemoteImages) {
        return tag.replace(
          REMOTE_DATA_ATTR_RE,
          `src=${remoteMatch[1]}${remoteMatch[2]}${remoteMatch[1]}`,
        );
      }
      blockedImages += 1;
      return tag;
    }
    if (QUILLS_INLINE_RE.test(tag)) return tag;
    const extMatch = EXTERNAL_SRC_RE.exec(tag);
    if (!extMatch || allowRemoteImages) return tag;
    blockedImages += 1;
    return tag.replace(
      EXTERNAL_SRC_RE,
      `data-blocked-src=${extMatch[1]}${extMatch[2]}${extMatch[1]}`,
    );
  });
  return { html: rewritten, blockedImages };
}

export function sanitizeEmailHtml(
  rawHtml: string,
  allowRemoteImages: boolean,
): { html: string; blockedImages: number } {
  const cleaned = DOMPurify.sanitize(rawHtml.replace(QUILLS_FILE_RE, ""), {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["data-remote-src", "data-quills-inline"],
    FORBID_TAGS: [
      "script",
      "style",
      "iframe",
      "object",
      "embed",
      "form",
      "base",
      "meta",
      "link",
    ],
    FORBID_ATTR: [
      "onerror",
      "onload",
      "onclick",
      "onmouseover",
      "onfocus",
      "style",
      "srcset",
      "background",
      "poster",
    ],
  });
  const hardened = hardenAnchorTags(cleaned);
  return processImageTags(hardened, allowRemoteImages);
}

function buildSrcDoc(bodyHtml: string): string {
  // Explicit light email surface guarantees WCAG 1.4.3 contrast even in dark UI themes.
  const style = [
    ":root{color-scheme:light}",
    "body{margin:0;padding:12px;font-family:system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.5;background:white;color:black;word-break:break-word}",
    "img{max-width:100%;height:auto}",
    "a{color:LinkText}",
    "blockquote{margin:8px 0;padding-left:12px;border-left:3px solid lightgray;color:dimgray}",
  ].join("");
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>${style}</style></head><body>${bodyHtml}</body></html>`;
}

/** Sandboxed HTML email renderer with remote-image blocking and collapsible quoted replies. */
export function EmailHtmlBody({
  html,
  quotedText,
  quotedHtml,
}: EmailHtmlBodyProps) {
  const { t } = useTranslation("quills");
  const [allowRemote, setAllowRemote] = useState(false);
  const [showQuoted, setShowQuoted] = useState(false);

  const sanitized = useMemo(
    () => sanitizeEmailHtml(html, allowRemote),
    [html, allowRemote],
  );
  const quotedSanitized = useMemo(
    () => (quotedHtml ? sanitizeEmailHtml(quotedHtml, allowRemote) : null),
    [quotedHtml, allowRemote],
  );
  const totalBlockedImages =
    sanitized.blockedImages + (quotedSanitized?.blockedImages ?? 0);
  const hasQuoted = Boolean(quotedText || quotedHtml);

  return (
    <div className="mt-1 space-y-2">
      {totalBlockedImages > 0 && !allowRemote ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/50 px-2.5 py-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <ImageOff className="size-3.5" aria-hidden="true" />
            {t("team-conversations.mailbox.remoteImagesBlocked")}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setAllowRemote(true)}
          >
            {t("team-conversations.mailbox.loadRemoteImages")}
          </Button>
        </div>
      ) : null}
      <iframe
        sandbox="allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        title={t("team-conversations.mailbox.htmlEmailTitle")}
        srcDoc={buildSrcDoc(sanitized.html)}
        className="min-h-36 w-full rounded-md border border-border bg-background"
      />
      {hasQuoted ? (
        <div>
          <button
            type="button"
            aria-expanded={showQuoted}
            onClick={() => setShowQuoted((prev) => !prev)}
            className="inline-flex min-h-6 items-center gap-1 py-0.5 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            {showQuoted ? (
              <ChevronDown className="size-3.5" aria-hidden="true" />
            ) : (
              <ChevronRight className="size-3.5" aria-hidden="true" />
            )}
            {t(
              showQuoted
                ? "team-conversations.mailbox.hideQuoted"
                : "team-conversations.mailbox.showQuoted",
            )}
          </button>
          {showQuoted ? (
            quotedSanitized ? (
              <iframe
                sandbox="allow-popups allow-popups-to-escape-sandbox"
                referrerPolicy="no-referrer"
                title={t("team-conversations.mailbox.showQuoted")}
                srcDoc={buildSrcDoc(quotedSanitized.html)}
                className="mt-1 min-h-24 w-full rounded-md border border-border bg-background"
              />
            ) : (
              <pre className="mt-1 whitespace-pre-wrap rounded-md border border-border bg-muted/40 p-2 text-xs text-muted-foreground">
                {quotedText}
              </pre>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
