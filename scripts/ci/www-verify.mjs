import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const REQUIRED_SITEMAP_ROUTES = [
  "/pricing",
  "/roi-calculator",
  "/demo",
  "/integrations",
  "/blueprint",
];

function readRequiredFile(outDir, relPath, errors) {
  const fullPath = join(outDir, relPath);
  if (!existsSync(fullPath)) {
    errors.push(`Missing required static artifact: ${relPath}`);
    return null;
  }
  const content = readFileSync(fullPath, "utf8");
  if (!content.trim()) {
    errors.push(`Static artifact is empty: ${relPath}`);
    return null;
  }
  return content;
}

function parseJsonArtifact(outDir, relPath, errors) {
  const raw = readRequiredFile(outDir, relPath, errors);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      errors.push(`${relPath} must contain a JSON object`);
      return null;
    }
    return parsed;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    errors.push(`${relPath} is not valid JSON: ${message}`);
    return null;
  }
}

export function verifyMcpServerCard(outDir) {
  const errors = [];
  const relPath = ".well-known/mcp/server-card.json";
  const card = parseJsonArtifact(outDir, relPath, errors);
  if (!card) return errors;

  const serverName = card.name || card.serverInfo?.name;
  if (typeof serverName !== "string" || !serverName.trim()) {
    errors.push(`${relPath} is missing non-empty server name metadata`);
  }
  const endpoint =
    card.serverUrl ||
    card.url ||
    (Array.isArray(card.remotes) ? card.remotes[0]?.url : undefined);
  if (typeof endpoint !== "string" || !endpoint.startsWith("https://")) {
    errors.push(`${relPath} is missing a valid HTTPS MCP endpoint`);
  }
  if (!Array.isArray(card.tools) || card.tools.length === 0) {
    errors.push(`${relPath} must declare at least one MCP tool`);
    return errors;
  }
  const invalidTool = card.tools.find(
    (tool) =>
      !tool ||
      typeof tool.name !== "string" ||
      !tool.name.trim() ||
      typeof tool.description !== "string" ||
      !tool.description.trim(),
  );
  if (invalidTool !== undefined) {
    errors.push(
      `${relPath} contains a tool without non-empty name and description`,
    );
  }
  return errors;
}

export function verifyApiCatalog(outDir) {
  const errors = [];
  const relPath = ".well-known/api-catalog";
  const catalog = parseJsonArtifact(outDir, relPath, errors);
  if (!catalog) return errors;

  if (!Array.isArray(catalog.linkset) || catalog.linkset.length === 0) {
    errors.push(`${relPath} must contain a non-empty linkset array`);
    return errors;
  }
  const entry = catalog.linkset[0];
  if (!entry || typeof entry.anchor !== "string" || !entry.anchor.trim()) {
    errors.push(`${relPath} linkset entry is missing a non-empty anchor`);
  }
  const hasServiceLink = ["service-desc", "service-doc"].some(
    (key) =>
      Array.isArray(entry?.[key]) &&
      entry[key].some(
        (link) => typeof link?.href === "string" && link.href.trim().length > 0,
      ),
  );
  if (!hasServiceLink) {
    errors.push(
      `${relPath} linkset entry must include a service-desc or service-doc href`,
    );
  }
  return errors;
}

export function verifyLlmsTxt(outDir) {
  const errors = [];
  const raw = readRequiredFile(outDir, "llms.txt", errors);
  if (raw === null) return errors;
  if (!/^#\s+\S+/m.test(raw)) {
    errors.push(
      "llms.txt must start with or contain a top-level Markdown heading",
    );
  }
  if (!raw.includes("https://")) {
    errors.push("llms.txt must contain canonical https:// discovery links");
  }
  return errors;
}

export function verifyAgentMarkdown(outDir) {
  const errors = [];
  for (const relPath of ["auth.md", "getting-started.md"]) {
    const raw = readRequiredFile(outDir, relPath, errors);
    if (raw === null) continue;
    if (/\ba\s+albus\b/i.test(raw)) {
      errors.push(
        `${relPath} contains invalid grammar "a albus" (expected "an albus")`,
      );
    }
    if (/\balbus\b/i.test(raw) && !/\ban\s+albus\b/i.test(raw)) {
      errors.push(`${relPath} is missing expected "an albus" phrasing`);
    }
  }
  return errors;
}

function normalizeRoute(route) {
  const trimmed = String(route || "").replace(/\/+$/, "");
  return trimmed || "/";
}

export function verifySitemapPages(
  outDir,
  requiredRoutes = REQUIRED_SITEMAP_ROUTES,
) {
  const errors = [];
  const relPath = "sitemap-pages.xml";
  const xml = readRequiredFile(outDir, relPath, errors);
  if (xml === null) return errors;

  if (!xml.includes("<urlset") || !xml.includes("</urlset>")) {
    errors.push(`${relPath} is not a valid XML sitemap urlset`);
    return errors;
  }
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    m[1].trim(),
  );
  if (locs.length === 0) {
    errors.push(`${relPath} contains no <loc> entries`);
    return errors;
  }
  const routes = new Set();
  for (const loc of locs) {
    try {
      routes.add(normalizeRoute(new URL(loc).pathname));
    } catch {
      errors.push(`${relPath} contains invalid URL in <loc>: ${loc}`);
    }
  }
  for (const route of requiredRoutes) {
    const normalized = normalizeRoute(route);
    if (!routes.has(normalized)) {
      errors.push(`${relPath} is missing required parity route: ${normalized}`);
    }
  }
  return errors;
}

export function verifyWwwExport(
  outDir = resolve("apps/www/out"),
  { requiredRoutes = REQUIRED_SITEMAP_ROUTES } = {},
) {
  const checks = [
    ["mcp-server-card", verifyMcpServerCard(outDir)],
    ["api-catalog", verifyApiCatalog(outDir)],
    ["llms-txt", verifyLlmsTxt(outDir)],
    ["agent-markdown", verifyAgentMarkdown(outDir)],
    ["sitemap-pages", verifySitemapPages(outDir, requiredRoutes)],
  ];
  const errors = checks.flatMap(([, list]) => list);
  return {
    ok: errors.length === 0,
    outDir,
    checks: Object.fromEntries(
      checks.map(([name, list]) => [
        name,
        { ok: list.length === 0, errors: list },
      ]),
    ),
    errors,
  };
}

function main() {
  const targetDir = resolve(process.argv[2] || "apps/www/out");
  const result = verifyWwwExport(targetDir);
  for (const [name, status] of Object.entries(result.checks)) {
    console.log(`[www-verify] ${name}: ${status.ok ? "ok" : "FAIL"}`);
    for (const err of status.errors) console.error(`  - ${err}`);
  }
  if (!result.ok) {
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main();
}
