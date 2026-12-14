import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { REQUIRED_SITEMAP_ROUTES, verifyWwwExport } from "./www-verify.mjs";

function writeFixture(root, relPath, content) {
  const fullPath = join(root, relPath);
  mkdirSync(dirname(fullPath), { recursive: true });
  writeFileSync(fullPath, content, "utf8");
}

function createValidExport(t) {
  const dir = mkdtempSync(join(tmpdir(), "www-verify-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  writeFixture(
    dir,
    ".well-known/mcp/server-card.json",
    JSON.stringify({
      name: "io.github.playbookmediallc/albus",
      serverUrl: "https://app.usealbus.app/api/mcp",
      tools: [{ name: "quills_list_boards", description: "List boards." }],
    }),
  );
  writeFixture(
    dir,
    ".well-known/api-catalog",
    JSON.stringify({
      linkset: [
        {
          anchor: "https://app.usealbus.app/api",
          "service-desc": [
            {
              href: "https://usealbus.app/openapi.json",
              type: "application/openapi+json",
            },
          ],
        },
      ],
    }),
  );
  writeFixture(
    dir,
    "llms.txt",
    "# albus — llms.txt\n\n- [Pricing](https://usealbus.app/pricing)\n",
  );
  writeFixture(
    dir,
    "auth.md",
    "# albus auth.md\n\nAuthenticate against an albus workspace.\n",
  );
  writeFixture(
    dir,
    "getting-started.md",
    "# Set up albus\n\nConnect an albus workspace safely.\n",
  );
  writeFixture(
    dir,
    "sitemap-pages.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[
      "/",
      ...REQUIRED_SITEMAP_ROUTES,
    ]
      .map((route) => `  <url><loc>https://usealbus.app${route}</loc></url>`)
      .join("\n")}\n</urlset>\n`,
  );

  return dir;
}

test("verifyWwwExport passes for a complete static export", (t) => {
  const dir = createValidExport(t);
  const result = verifyWwwExport(dir);
  assert.equal(result.ok, true);
  assert.deepEqual(result.errors, []);
});

test("verifyWwwExport rejects missing or invalid MCP server card and api-catalog", (t) => {
  const dir = createValidExport(t);
  writeFixture(dir, ".well-known/mcp/server-card.json", "{bad json");
  writeFixture(dir, ".well-known/api-catalog", JSON.stringify({ linkset: [] }));
  const result = verifyWwwExport(dir);
  assert.equal(result.ok, false);
  assert.equal(result.checks["mcp-server-card"].ok, false);
  assert.equal(result.checks["api-catalog"].ok, false);
  assert.match(result.errors.join("\n"), /not valid JSON/);
  assert.match(result.errors.join("\n"), /non-empty linkset/);
});

test("verifyWwwExport rejects malformed 'a albus' grammar in auth.md and getting-started.md", (t) => {
  const dir = createValidExport(t);
  writeFixture(
    dir,
    "getting-started.md",
    "# Set up albus\n\nConnect a albus workspace safely.\n",
  );
  const result = verifyWwwExport(dir);
  assert.equal(result.ok, false);
  assert.equal(result.checks["agent-markdown"].ok, false);
  assert.match(result.errors.join("\n"), /invalid grammar "a albus"/);
});

test("verifyWwwExport rejects empty llms.txt and missing sitemap parity routes", (t) => {
  const dir = createValidExport(t);
  writeFixture(dir, "llms.txt", "   \n");
  writeFixture(
    dir,
    "sitemap-pages.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset><url><loc>https://usealbus.app/pricing</loc></url></urlset>`,
  );
  const result = verifyWwwExport(dir);
  assert.equal(result.ok, false);
  assert.equal(result.checks["llms-txt"].ok, false);
  assert.equal(result.checks["sitemap-pages"].ok, false);
  assert.match(result.errors.join("\n"), /\/roi-calculator/);
  assert.match(result.errors.join("\n"), /\/blueprint/);
});

test("verifyWwwExport reports missing artifacts cleanly", (t) => {
  const emptyDir = mkdtempSync(join(tmpdir(), "www-verify-empty-"));
  t.after(() => rmSync(emptyDir, { recursive: true, force: true }));
  const result = verifyWwwExport(emptyDir);
  assert.equal(result.ok, false);
  assert.ok(result.errors.length >= 6);
});
