import { and, eq, gt, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { apiRouter, z } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import { kvStore } from "../../database/quills/schema/kv";
import {
  pageViews,
  visitorDevices,
} from "../../database/quills/schema/visitor-analytics";
import {
  hashToken,
  markWidgetFirstSeen,
  widgetEnabled,
} from "../framework/audience";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { bool, parseJson, portalOn } from "../settings/area";

// The anonymous page-view beacon for portal and widget visitor analytics (the source's
// routes/api/track.ts). Raw IP and User-Agent are used only for the bot filter, the device fields
// and the daily-salted visitor hash; neither is stored with a view. visitor-rollup.ts reads the rows.

/** A salt lives for its own UTC day and the next one; then that day's hashes cannot be linked. */
const SALT_TTL_MS = 48 * 60 * 60 * 1000;
const salts = new Map<string, string>();

/** The workspace's salt for a UTC day. The first writer wins across instances. */
async function dailySalt(db: Database, workspaceId: string, day: string) {
  const cached = salts.get(`${workspaceId}:${day}`);
  if (cached) return cached;
  const key = `visitor:salt:${day}`;
  const inserted = await db
    .insert(kvStore)
    .values({
      workspaceKey: "_",
      key,
      value: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString(
        "hex",
      ),
      expiresAt: new Date(Date.parse(day) + SALT_TTL_MS),
    })
    .onConflictDoNothing()
    .returning({ key: kvStore.key });
  const [row] = await db
    .select({ value: kvStore.value })
    .from(kvStore)
    .where(
      and(
        eq(kvStore.workspaceKey, "_"),
        eq(kvStore.key, key),
        gt(kvStore.expiresAt, sql`now()`),
      ),
    );
  if (typeof row?.value !== "string") return null;
  // A salt this transaction wrote is cached only once a later request reads it committed.
  if (inserted.length) return row.value;
  for (const cachedKey of salts.keys())
    if (!cachedKey.endsWith(day)) salts.delete(cachedKey);
  salts.set(`${workspaceId}:${day}`, row.value);
  return row.value;
}

// ponytail: a short pattern list instead of the source's isbot and Bowser (not installed here).
// Add a parser package if the device, browser or OS breakdowns need more precision.
const BOT =
  /bot|crawl|spider|slurp|archiver|headless|lighthouse|pingdom|monitor|preview|facebookexternalhit|curl|wget|python|httpclient|okhttp|go-http|java\//i;
const first = (ua: string, names: [RegExp, string][]) =>
  names.find(([pattern]) => pattern.test(ua))?.[1] ?? null;
const describeAgent = (ua: string) => ({
  // Separate tests: a lookahead after "android" would scan the rest of the string for each match.
  device:
    /ipad|tablet/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))
      ? "tablet"
      : /mobi|iphone|ipod|android/i.test(ua)
        ? "mobile"
        : "desktop",
  browser: first(ua, [
    [/edg(e|a|ios)?\//i, "Microsoft Edge"],
    [/opr\/|opera/i, "Opera"],
    [/samsungbrowser/i, "Samsung Internet for Android"],
    [/firefox|fxios/i, "Firefox"],
    [/chrome|crios|chromium/i, "Chrome"],
    [/safari/i, "Safari"],
  ]),
  os: first(ua, [
    [/windows/i, "Windows"],
    [/iphone|ipad|ipod/i, "iOS"],
    [/android/i, "Android"],
    [/cros/i, "Chrome OS"],
    [/mac os x|macintosh/i, "macOS"],
    [/linux/i, "Linux"],
  ]),
});

/**
 * Campaign parameters win, then the external referrer's host name. A same-origin referrer is
 * internal navigation (direct). The query string is read here and never stored.
 */
function deriveSource(url: URL, referrer: string) {
  const campaign =
    url.searchParams.get("utm_source") ??
    url.searchParams.get("source") ??
    url.searchParams.get("ref");
  if (campaign) return campaign.slice(0, 100);
  try {
    const ref = new URL(referrer);
    return ref.hostname === url.hostname ? null : ref.hostname;
  } catch {
    return null;
  }
}

const track = defineQuillsRoute({
  audience: "public",
  method: "post",
  path: "/track",
  operationId: "createQuillsTrack",
  summary: "Record a portal or widget page view",
  description: [
    "Records one anonymous page view for visitor analytics. No sign-in is needed. The body may be sent as `text/plain` JSON (at most 8 KiB), so a browser can send it with `navigator.sendBeacon` without a CORS preflight. Answers 404 while the named surface (portal or widget) is turned off.",
    "Some views are accepted but not stored, with the same empty answer: requests with Do Not Track or Global Privacy Control, requests from bots or without a User-Agent, widget views when the widget's visitor analytics are off, URLs that are not http or https, and days outside the maintained page-view window.",
    "Only the page's origin and path, the traffic source (the `utm_source`, `source` or `ref` query parameter, else the external referrer's host name), the CDN country, the device type, browser and operating system, and a visitor hash are stored. The hash uses a salt that changes every UTC day, so visits on different days cannot be linked. The raw IP address, User-Agent and query string are not stored.",
    "Rate limited to 120 requests per minute per client IP and workspace. Records no event.",
  ].join("\n\n"),
  action: "create",
  textBody: true,
  rateLimit: { limit: 120, windowSeconds: 60 },
  body: z.object({
    url: z.string().max(2000).openapi({
      description:
        "Full URL of the viewed page. Only its origin and path are stored; the query string is read for campaign parameters and then dropped.",
      example: "https://feedback.example.com/roadmap?utm_source=newsletter",
    }),
    referrer: z.string().max(2000).optional().openapi({
      description:
        "The page's `document.referrer`. Its host name becomes the traffic source when the URL has no campaign parameter; a referrer on the same host counts as direct traffic.",
      example: "https://www.example.com/blog/launch",
    }),
    surface: z.enum(["portal", "widget"]).openapi({
      description:
        "Where the view happened. `portal`: the public feedback portal. `widget`: the embedded widget.",
    }),
    // The source's deviceId. Named as in POST /widget/device: a caller-chosen value, not a reference.
    device: z.string().min(1).max(128).optional().openapi({
      description:
        "Caller-chosen device identifier, the same value sent to the widget device endpoint. Stored with the view, except for widget views when the widget's device tracking is off. When a widget session already linked this device, its last-seen time and country are updated.",
      example: "d7c1e5a2-4b3f-4e8a-9c6d-2f1b0a9e8d7c",
    }),
  }),
  response: z.object({}).openapi({
    description:
      "Empty object. The answer is the same whether the view was stored or not.",
  }),
  responseDescription: "Accepted",
  event: { none: "Visitor analytics only; no record of a person changes" },
  handler: async ({ db, body, request, workspaceId }) => {
    const [row] = await db
      .select({
        id: settings.id,
        portalConfig: settings.portalConfig,
        widgetConfig: settings.widgetConfig,
        widgetInstalledFirstSeenAt: settings.widgetInstalledFirstSeenAt,
      })
      .from(settings)
      .limit(1);
    const widget = parseJson(row?.widgetConfig ?? null);
    const fromWidget = body.surface === "widget";
    // A surface that is off counts nothing: 404, as its other routes answer.
    const enabled = fromWidget
      ? widgetEnabled(row?.widgetConfig ?? null)
      : portalOn(row?.portalConfig ?? null);
    if (!enabled)
      throw new HTTPException(404, {
        message: fromWidget ? "Widget not found" : "Portal not found",
      });
    const ua = request.userAgent;
    if (request.doNotTrack || !ua || BOT.test(ua)) return {};
    if (fromWidget && !bool(widget.visitorAnalytics, true)) return {};
    let url: URL;
    try {
      url = new URL(body.url);
    } catch {
      return {};
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return {};
    const deviceId =
      body.device && (!fromWidget || bool(widget.visitorDeviceTracking, true))
        ? body.device
        : null;
    // Only an existing day partition takes the row: this route never creates one, and a day
    // outside the maintained window stores nothing.
    const occurredAt = new Date();
    const day = occurredAt.toISOString().slice(0, 10);
    const partition = await db.execute<{ ok: boolean }>(
      sql`select to_regclass(${`quills.page_views_${day.replaceAll("-", "")}`}) is not null as ok`,
    );
    if (!partition.rows[0]?.ok) return {};
    const salt = await dailySalt(db, workspaceId, day);
    if (!salt) return {};
    await db.insert(pageViews).values({
      occurredAt,
      siteOrigin: url.origin,
      surface: body.surface,
      path: url.pathname,
      source: deriveSource(url, body.referrer ?? ""),
      country: request.country,
      ...describeAgent(ua),
      visitorHash: hashToken(
        `${salt}\u0000${url.origin}\u0000${request.ip ?? "unknown"}\u0000${ua}`,
      ),
      deviceId,
    });
    if (fromWidget && row)
      await markWidgetFirstSeen(db, row.id, row.widgetInstalledFirstSeenAt);
    // Only a device that a widget session linked (POST /widget/device) is touched. Unlike the
    // source, an anonymous beacon creates no device row: nothing would ever remove one.
    if (deviceId)
      await db
        .update(visitorDevices)
        .set({
          lastSeenAt: sql`now()`,
          lastCountry: sql`coalesce(${request.country}, ${visitorDevices.lastCountry})`,
        })
        .where(eq(visitorDevices.deviceId, deviceId));
    return {};
  },
});

export default apiRouter().openapi(...track);
