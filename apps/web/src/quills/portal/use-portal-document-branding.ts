import { useEffect } from "react";

interface PortalDocumentBranding {
  brandName?: string;
  faviconUrl?: string | null;
}

function upsertMeta(name: string, value: string): () => void {
  const existing = document.querySelector<HTMLMetaElement>(
    `meta[name="${name}"]`,
  );
  if (existing) {
    const previous = existing.getAttribute("content");
    existing.setAttribute("content", value);
    return () => {
      if (previous === null) existing.removeAttribute("content");
      else existing.setAttribute("content", previous);
    };
  }
  const el = document.createElement("meta");
  el.name = name;
  el.content = value;
  document.head.appendChild(el);
  return () => {
    el.remove();
  };
}

function upsertFavicon(href: string): () => void {
  const existing =
    document.querySelector<HTMLLinkElement>('link[rel="icon"]') ??
    document.querySelector<HTMLLinkElement>('link[rel="shortcut icon"]');
  if (existing) {
    const previousHref = existing.getAttribute("href");
    existing.setAttribute("href", href);
    return () => {
      if (previousHref === null) existing.removeAttribute("href");
      else existing.setAttribute("href", previousHref);
    };
  }
  const link = document.createElement("link");
  link.rel = "icon";
  link.href = href;
  document.head.appendChild(link);
  return () => {
    link.remove();
  };
}

/** Syncs portal favicon and app-title meta tags for white-label workspaces, restoring on unmount. */
export function usePortalDocumentBranding({
  brandName,
  faviconUrl,
}: PortalDocumentBranding) {
  useEffect(() => {
    const cleanups: Array<() => void> = [];
    if (brandName) {
      cleanups.push(upsertMeta("application-name", brandName));
      cleanups.push(upsertMeta("apple-mobile-web-app-title", brandName));
    }
    if (faviconUrl) {
      cleanups.push(upsertFavicon(faviconUrl));
    }
    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, [brandName, faviconUrl]);
}
