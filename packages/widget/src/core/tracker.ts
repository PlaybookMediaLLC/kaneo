import { privacyOptedOut } from "./privacy.js";

/**
 * Host-page pageview tracker (visitor analytics).
 *
 * Runs in the embedding site's context: reports the host page's URL to the
 * instance's /api/track beacon on load and on SPA navigations (History API
 * patch + popstate/hashchange), deduped on the href actually changing so
 * frameworks that call replaceState repeatedly (scroll restoration and the
 * like) count a page once. Enabled only when the instance's server config
 * says so; honors DNT/GPC; never throws into the host page.
 */

export interface Tracker {
  start(): void;
  stop(): void;
}

export function createTracker(
  instanceUrl: string,
  deviceId: string | null = null,
): Tracker {
  let active = false;
  let lastHref: string | null = null;
  const saved: Array<
    ["pushState" | "replaceState", History["pushState"], History["pushState"]]
  > = [];

  function send(): void {
    if (!active) return;
    try {
      if (privacyOptedOut()) return;
      const href = window.location.href;
      if (href === lastHref) return;
      lastHref = href;
      const url = `${instanceUrl}/api/track`;
      const body = JSON.stringify({
        url: href,
        referrer: document.referrer,
        surface: "widget",
        ...(deviceId && { deviceId }),
      });
      if (!navigator.sendBeacon?.(url, body)) {
        void fetch(url, { method: "POST", body, keepalive: true }).catch(
          () => {},
        );
      }
    } catch {
      // Analytics must never break the host page.
    }
  }

  return {
    start() {
      if (active || privacyOptedOut()) return;
      active = true;
      const h = window.history;
      for (const key of ["pushState", "replaceState"] as const) {
        const orig = h[key];
        const wrapped: History["pushState"] = function (
          this: History,
          ...args
        ) {
          orig.apply(this, args);
          send();
        };
        saved.push([key, orig, wrapped]);
        h[key] = wrapped;
      }
      window.addEventListener("popstate", send);
      window.addEventListener("hashchange", send);
      send();
    },

    stop() {
      if (!active) return;
      active = false;
      const h = window.history;
      for (const [key, orig, wrapped] of saved) {
        if (h[key] === wrapped) h[key] = orig;
      }
      saved.length = 0;
      window.removeEventListener("popstate", send);
      window.removeEventListener("hashchange", send);
      lastHref = null;
    },
  };
}
