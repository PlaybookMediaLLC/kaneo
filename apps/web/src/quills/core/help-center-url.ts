import { portalHref } from "./portal-href";

export interface HelpCenterDomainEntry {
  kind: string;
  domain: string;
  active: boolean;
}

/**
 * Relative path inside the Help Center for an article in a given locale, e.g.
 * `hc/en/articles/42-reset-your-password`.
 */
export function helpCenterArticleSubpath(
  locale: string,
  urlId: number,
  slug: string,
): string {
  const safeLocale = encodeURIComponent(locale || "en");
  const safeSlug = encodeURIComponent(`${urlId}-${slug}`);
  return `hc/${safeLocale}/articles/${safeSlug}`;
}

/**
 * Relative portal URL for an article, usable in Markdown links or internal links.
 * Always delegates to `portalHref` so workspace IDs are safely encoded.
 */
export function helpCenterArticlePortalPath(
  workspaceId: string,
  locale: string,
  urlId: number,
  slug: string,
): string {
  return portalHref(workspaceId, helpCenterArticleSubpath(locale, urlId, slug));
}

/**
 * Full public URL for a Help Center article: uses the active `help_center` custom
 * domain when configured, else resolves `portalHref` against the current origin.
 */
export function helpCenterArticleUrl(input: {
  workspaceId: string;
  locale: string;
  urlId: number;
  slug: string;
  origin: string;
  domains?: readonly HelpCenterDomainEntry[];
}): string {
  const subpath = helpCenterArticleSubpath(
    input.locale,
    input.urlId,
    input.slug,
  );
  const custom = input.domains?.find(
    (item) => item.kind === "help_center" && item.active,
  );
  if (custom) {
    const host = custom.domain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    return `https://${host}/${subpath}`;
  }
  return new URL(portalHref(input.workspaceId, subpath), input.origin).href;
}

/**
 * Full public URL for the Help Center home: active custom domain or portal `/hc`.
 */
export function helpCenterHomeUrl(
  workspaceId: string,
  origin: string,
  domains?: readonly HelpCenterDomainEntry[],
): string {
  const custom = domains?.find(
    (item) => item.kind === "help_center" && item.active,
  );
  if (custom) {
    const host = custom.domain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    return `https://${host}`;
  }
  return new URL(portalHref(workspaceId, "hc"), origin).href;
}
