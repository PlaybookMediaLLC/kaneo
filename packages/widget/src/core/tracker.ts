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

/** Hooks History pushState/replaceState + popstate (+ optional hashchange) and returns an unhook fn. */
export function watchHistory(cb: () => void, hash = false): () => void {
  const h = window.history;
  const saved: Array<
    ["pushState" | "replaceState", History["pushState"], History["pushState"]]
  > = [];
  for (const key of ["pushState", "replaceState"] as const) {
    const orig = h[key];
    const wrapped: History["pushState"] = function (this: History, ...args) {
      const res = orig.apply(this, args);
      cb();
      return res;
    };
    saved.push([key, orig, wrapped]);
    h[key] = wrapped;
  }
  window.addEventListener("popstate", cb);
  if (hash) window.addEventListener("hashchange", cb);
  return () => {
    for (const [key, orig, wrapped] of saved) {
      if (h[key] === wrapped) h[key] = orig;
    }
    window.removeEventListener("popstate", cb);
    if (hash) window.removeEventListener("hashchange", cb);
  };
}

export function createTracker(
  instanceUrl: string,
  deviceId: string | null = null,
): Tracker {
  let active = false;
  let lastHref: string | null = null;
  let unwatch: (() => void) | null = null;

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
      unwatch = watchHistory(send, true);
      send();
    },

    stop() {
      if (!active) return;
      active = false;
      unwatch?.();
      unwatch = null;
      lastHref = null;
    },
  };
}
