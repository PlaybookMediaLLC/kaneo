import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vite-plus/test";

// Static import rules for src/quills/**. Tests, fixtures and the live AI eval (ai-eval/, dev only,
// never imported by the app) are test support and are not scanned.
const sources = (dir: string) => {
  const root = fileURLToPath(new URL(dir, import.meta.url));
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".ts"))
    .map((file) => ({
      path: file.replaceAll("\\", "/"),
      source: readFileSync(`${root}/${file}`, "utf8"),
    }));
};
const quills = sources("..").filter(
  (file) =>
    !/\.(test|fixture)\.ts$/.test(file.path) &&
    !file.path.startsWith("ai-eval/"),
);
const feature = quills.filter((file) => !file.path.startsWith("framework/"));
// A router that only composes route modules follows the same import rules.
const routeModules = feature.filter(
  (file) =>
    file.source.includes("/framework/define-route") ||
    file.source.includes("apiRouter"),
);
const routePaths = new Set(
  routeModules.map((file) => file.path.replace(/(\/index)?\.ts$/, "")),
);
/**
 * Route modules import packages, the helper, platform reads, Quills schema and other route modules
 * only. @quills/ai has no IO (its purity test checks the imports), so its subpaths are allowed.
 * provider.ts reaches the AI SDK only through assistant/ai/.
 */
const allowedImport = (file: string, specifier: string) => {
  if (
    /^(drizzle-orm|hono\/http-exception|@kaneo\/(ids|ids\/zod|branding)|@quills\/ai\/(learning|teach|capability|capabilities|customer-agent|qa|releases|operator|channels))$/.test(
      specifier,
    )
  )
    return true;
  // The AI SDK is the provider client, like drizzle-orm for the database. Only the AI layer may
  // import it, so every call keeps its error mapping, middleware and usage row (assistant/ai/README.md).
  if (
    file.startsWith("assistant/ai/") &&
    /^(ai|@ai-sdk\/openai-compatible)$/.test(specifier)
  )
    return true;
  // Only the transcript route may call its local renderer, whose imports are pinned below.
  if (
    file === "support/conversations.ts" &&
    specifier === "./conversation-transcript-pdf"
  )
    return true;
  // The PDF parser reads bytes it is given and does no IO; only the PDF helper imports it.
  if (file === "assistant/pdf-text.ts" && specifier === "unpdf") return true;
  // "./directory/index" and "./directory" name the same module.
  const target = posix
    .join(posix.dirname(file), specifier)
    .replace(/\/index$/, "");
  return (
    specifier.startsWith(".") &&
    (routePaths.has(target) ||
      [
        "framework/define-route",
        "framework/app",
        "framework/app-keys",
        // Kaneo's own sign-in link, mailed by Kaneo's auth module (issue #129); never the database.
        "framework/sign-in-link",
        "framework/files",
        "framework/integration-config",
        "framework/platform-reads",
        // RFC 0005: Kaneo's own task and comment controllers, called as the acting teammate.
        "framework/platform-writes",
        "framework/webhook-config",
        "framework/brand-mail",
        "framework/audience",
        "framework/signed",
        "framework/internal",
        "framework/oauth-result",
        "framework/read-batch",
        "framework/link-mirror",
        "framework/mailbox-bridge",
        // Static widget page and bundles: reads files, never the database (see the module).
        "widget/host",
        // MCP connector client: reaches a connector URL only through the destination guard, never
        // the database (see the module).
        "assistant/connector-client",
        // Link unfurl: the guarded fetch for route modules, no database (link-preview.test.ts pins its imports).
        "support/link-fetch",
        // Pure builders for every web URL emitted by API routes and mail.
        "portal/paths",
        // Pure RFC 4180 CSV text helpers; never the database.
        "transfer/runs/csv",
        // The stable avatar URL and limits, from the bucket settings; never the database.
        "files/customer-avatar",
        // Pure: the widget tab defaults of a stored settings blob; never the database.
        "settings/widget-tabs",
        // Website branding: a guarded site fetch, a logo upload and the personal email domain list;
        // never the database (see the module).
        "settings/website-fetch",
        // Pure search conditions over quills.posts (typos, prefixes, minus words); no database call.
        "feedback/post-search",
        // Pure text checks for spam and sensitive information.
        "feedback/content-checks",
        // Pure reply-time values of the widget settings.
        "settings/widget-reply-time",
        // Pure SQL LIKE/ILIKE wildcard escaper (ADR-001/ADR-003); zero IO or database access.
        "../search/like-pattern",
        // The address hash and block check, on the route's own scoped transaction only.
        "framework/ip-block",
        // Anti-spam checks (origin allow-list, CIDR/domain/visitor blocks, rate limits, PoW/Turnstile).
        "framework/anti-spam",
        // Pure zero-dependency PKZIP reader/writer; never the database.
        "framework/archive-io",
        // Full workspace .zip export/import on the route's own scoped transaction only.
        "transfer/zip-bundle",
        // Portal token sign-in: signed grants and the stored policy; the route's own transaction only.
        "framework/portal-sign-in",
        // The customer a verified host token names, on the route's own scoped transaction only.
        "widget/identify-customer",
        // Pure HMAC single-request magic link signing/verification (#313); never the database.
        "framework/request-magic-link",
        // Pure forwarded-email parser (#325), HTML/CID media helper (#326), and automated-mail detector (#311/#331); never the database.
        "inbound/forward-parser",
        "inbound/html-media",
        "inbound/automated",
        // Pure office-hours next-open, wait-time formatting, and plain customer status helper (#333); never the database.
        "support/office-hours-calc",
        // Pure domain validation & lazy default-team helper for sending domains (#95); runs only on the route's scoped tx.
        "support/sending-domain-helpers",
        // Item-scoped share lookup on the route's own scoped transaction (#94).
        "framework/item-share-access",
        // Pure PII-scrubbed implementation brief builder for GitHub agent intake (#12); never the database.
        "agent-intake/brief",
        // Pure Zod response schemas for release routes; never the database.
        "releases/schemas",
        // Pure widget config builder from a stored settings row; never the database.
        "widget/build-config",
        "../openapi",
      ].includes(target) ||
      target.startsWith("../database/quills/schema/"))
  );
};
/**
 * Portal, widget and public route modules reach the database only through withQuillsAudience
 * (inside defineQuillsRoute). Each finding names a teammate or wider path they use.
 */
const audienceViolations = (file: { path: string; source: string }) =>
  /audience:\s*"(portal|widget|public|signed|internal)"/.test(file.source)
    ? [
        ...file.source.matchAll(
          /(?:from |import\()"([^"]*(with-quills-request|platform-reads|database\/quills\/client|\/database(\/index)?))"|\b(withQuillsRequest|withQuillsWorkspace|withQuillsSystemWorkspace|getDatabasePool)\b/g,
        ),
      ].map((match) => `${file.path}: ${match[1] ?? match[4]}`)
    : [];
const matching = (files: typeof quills, rule: RegExp) =>
  files
    .filter((file) => rule.test(file.source))
    .map((file) => file.path)
    .sort();

describe("Albus module boundaries", () => {
  it("imports the AI SDK only in the AI layer (assistant/ai/README.md)", () => {
    expect(
      quills
        .filter((file) =>
          /(?:from |import\()"(ai|@ai-sdk\/[^"]+)"/.test(file.source),
        )
        .map((file) => file.path)
        .filter((path) => !path.startsWith("assistant/ai/")),
    ).toEqual([]);
  });

  it("keeps PDF rendering local to the bundled font and supplied transcript", () => {
    const renderer = feature.find(
      (file) => file.path === "support/conversation-transcript-pdf.ts",
    )!;
    const imported = [
      ...renderer.source.matchAll(
        /from "([^"]+)"|import\("([^"]+)"\)|import\.meta\s*\.resolve\(\s*"([^"]+)"/g,
      ),
    ].map((match) => match[1] ?? match[2] ?? match[3]);
    expect(imported.sort()).toEqual([
      "@fontsource/unifont/files/unifont-latin-400-normal.woff",
      "hono/http-exception",
      "node:url",
      "pdfkit",
    ]);
    expect(renderer.source).not.toMatch(/\b(fetch|require|eval)\s*\(/);
  });

  it("declares every route through defineQuillsRoute", () => {
    expect(routeModules.length).toBeGreaterThan(0);
    expect(matching(feature, /\bcreateRoute\b/)).toEqual([]);
  });

  it("keeps route modules away from wider database paths and external effects", () => {
    expect(
      routeModules.flatMap((file) =>
        [...file.source.matchAll(/from "([^"]+)"|import\("([^"]+)"\)/g)]
          .map((match) => (match[1] ?? match[2])!)
          .filter((specifier) => !allowedImport(file.path, specifier))
          .map((specifier) => `${file.path}: ${specifier}`),
      ),
    ).toEqual([]);
  });

  it("keeps portal, widget and public routes off teammate and platform database paths", () => {
    const audienceModules = routeModules.filter((file) =>
      /audience:\s*"(portal|widget|public|signed|internal)"/.test(file.source),
    );
    expect(audienceModules.length).toBeGreaterThan(0);
    expect(routeModules.flatMap(audienceViolations)).toEqual([]);
    // The rule itself fires on each forbidden path.
    expect(
      audienceViolations({
        path: "broken.ts",
        source: [
          'audience: "portal",',
          'import { withQuillsRequest } from "../with-quills-request";',
          'import db from "../../database";',
          'const { isMemberOfNamedWorkspace } = await import("../framework/platform-reads");',
          "await withQuillsSystemWorkspace(id, work);",
        ].join("\n"),
      }),
    ).toEqual([
      "broken.ts: withQuillsRequest",
      "broken.ts: ../with-quills-request",
      "broken.ts: ../../database",
      "broken.ts: ../framework/platform-reads",
      "broken.ts: withQuillsSystemWorkspace",
    ]);
  });

  it("lets only internal routes run the job loop", () => {
    const wakers = routeModules.filter((file) =>
      file.source.includes("/framework/internal"),
    );
    expect(wakers.length).toBeGreaterThan(0);
    expect(
      wakers
        .filter((file) => !/audience:\s*"internal"/.test(file.source))
        .map((file) => file.path),
    ).toEqual([]);
  });

  it("keeps the exempt static widget module to files: no database, no request helpers", () => {
    const host = quills.find((file) => file.path === "widget/host.ts")!;
    expect(
      [...host.source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]),
    ).toEqual([
      "node:crypto",
      "node:fs",
      "node:path",
      "node:url",
      "node:zlib",
      "hono",
    ]);
  });

  it("keeps the exempt connector client to the MCP SDK and the destination guard: no database", () => {
    const client = quills.find(
      (file) => file.path === "assistant/connector-client.ts",
    )!;
    expect(
      [...client.source.matchAll(/from "([^"]+)"/g)].map((match) => match[1]),
    ).toEqual([
      "@modelcontextprotocol/sdk/client/auth.js",
      "@modelcontextprotocol/sdk/client/index.js",
      "@modelcontextprotocol/sdk/client/streamableHttp.js",
      "@modelcontextprotocol/sdk/server/auth/errors.js",
      "@modelcontextprotocol/sdk/shared/transport.js",
      "../../database/quills/schema/connectors",
      "../../import/destination-fetch",
      "../../import/guarded-fetch",
    ]);
  });

  it("does not spread request bodies into writes", () => {
    expect(
      matching(
        routeModules,
        /\.\.\.\s*(\w+\.)?body\b|\.(values|set)\(\s*(\w+\.)?body\b/,
      ),
    ).toEqual([]);
  });

  it("reads public tables only through trusted modules", () => {
    expect(
      matching(quills, /from "(\.\.\/)+database(\/index|\/schema)?"/),
    ).toEqual([
      // Local-only portal demo seed; its environment guard is tested beside it.
      "dev/demo-logins.ts",
      "dev/seed-portal.ts",
      "dev/showcase/kaneo-workspace.ts",
      // An app's API key in public.apikey: mint, scope and undo (RFC 0001, D14).
      "framework/app-keys.ts",
      // Test harness: seeds the platform rows that the contract checks need.
      "framework/contract-checks.ts",
      "framework/contract-world.ts",
      // Storage lifecycle: the shared verification lease in public.job_lease.
      "framework/files.ts",
      "framework/platform-reads.ts",
      // Trusted maintenance: cache delivery and retention, not request paths.
      "jobs/retention.ts",
      "jobs/worker.ts",
      // The request entry point: platform access and project checks.
      "with-quills-request.ts",
    ]);
  });

  it("does not manage connections, roles or row security in feature code", () => {
    expect(
      matching(
        feature,
        /from "pg"|getDatabasePool|SET (LOCAL )?ROLE|set_config|row_security/i,
      ),
    ).toEqual([
      // Local-only portal demo seed closes the shared pool before its process exits.
      "dev/seed-portal.ts",
      // Test-only setup: one disposable database for each Vitest worker.
      "test/global-setup.ts",
      "test/worker-database.ts",
      // Operator import: a read-only client on the original Quackback database.
      "transfer/legacy-archive.ts",
    ]);
  });

  it("reuses board_projects and post_tasks for native links", () => {
    const tables = sources("../../database/quills/schema").flatMap((file) =>
      [...file.source.matchAll(/\.table\(\s*"([a-z_]+)"/g)].map(
        (match) => match[1]!,
      ),
    );
    expect(tables).toEqual(
      expect.arrayContaining(["board_projects", "post_tasks"]),
    );
    expect(
      tables.filter(
        (table) =>
          /_(projects|tasks)$/.test(table) &&
          !["board_projects", "post_tasks"].includes(table),
      ),
    ).toEqual([]);
  });
});
