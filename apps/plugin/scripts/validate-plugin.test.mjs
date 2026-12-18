import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  getRegisteredMcpTools,
  validatePluginDirectory,
} from "./validate-plugin.mjs";

const pluginDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function clonePluginFixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(), "albus-plugin-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const entry of [
    ".claude-plugin",
    ".mcp.json",
    "LICENSE",
    "README.md",
    "SECURITY.md",
    "assets",
    "llms-install.md",
    "mcp.json",
    "plugin.json",
    "server.json",
    "skills",
  ]) {
    cpSync(path.join(pluginDir, entry), path.join(dir, entry), {
      recursive: true,
    });
  }
  return dir;
}

test("apps/plugin passes all manifest, asset, skill, and MCP tool checks", () => {
  const result = validatePluginDirectory(pluginDir);
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
  assert.deepEqual(result.skillNames, [
    "set-up-albus",
    "work-the-support-inbox",
  ]);
  assert.ok(result.registeredToolCount >= 60);
});

test("rejects unregistered MCP tools in plugin.json review test cases", (t) => {
  const dir = clonePluginFixture(t);
  const manifestPath = path.join(dir, "plugin.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  manifest.extensions[
    "com.openai"
  ].review.test_cases.positive[0].tools_triggered = "quills_nonexistent_tool";
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  const result = validatePluginDirectory(dir);
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join("\n"),
    /unregistered MCP tool "quills_nonexistent_tool"/,
  );
});

test("rejects unregistered quills_* and core MCP tools referenced in skills", (t) => {
  const dir = clonePluginFixture(t);
  const skillPath = path.join(dir, "skills/work-the-support-inbox/SKILL.md");
  writeFileSync(
    skillPath,
    `${readFileSync(skillPath, "utf8")}\nCall \`quills_imaginary_action\` and \`list_nonexistent_items\` when done.\n`,
  );

  const result = validatePluginDirectory(dir);
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join("\n"),
    /unregistered MCP tool "quills_imaginary_action"/,
  );
  assert.match(
    result.errors.join("\n"),
    /unregistered MCP tool "list_nonexistent_items"/,
  );
});

test("rejects mismatched MCP URLs and non-GitHub repository URLs when source is github", (t) => {
  const dir = clonePluginFixture(t);
  writeFileSync(
    path.join(dir, ".mcp.json"),
    JSON.stringify({
      mcpServers: {
        albus: { type: "http", url: "https://wrong.example.test/api/mcp" },
      },
    }),
  );
  const serverPath = path.join(dir, "server.json");
  const server = JSON.parse(readFileSync(serverPath, "utf8"));
  server.repository = {
    url: "https://not-github.example.test/org/repo",
    source: "github",
  };
  writeFileSync(serverPath, JSON.stringify(server, null, 2));

  const result = validatePluginDirectory(dir);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /\.mcp\.json URL .* does not match/);
  assert.match(result.errors.join("\n"), /must be a github\.com URL/);
});

test("rejects path traversal, symlinks, and directories passed where a file is required", (t) => {
  const dir = clonePluginFixture(t);
  const manifestPath = path.join(dir, "plugin.json");
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const outsideFile = path.join(tmpdir(), `escape-${Date.now()}.md`);
  writeFileSync(outsideFile, "outside");
  t.after(() => rmSync(outsideFile, { force: true }));
  symlinkSync(outsideFile, path.join(dir, "escape-link.md"));

  manifest.extensions["com.openai"].onboardingSkill = "./escape-link.md";
  manifest.extensions["com.openai"].interface.logo = "./assets";
  manifest.extensions["com.openai"].interface.composerIcon =
    "../../outside.png";
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  const result = validatePluginDirectory(dir);
  assert.equal(result.ok, false);
  assert.match(result.errors.join("\n"), /contains a symlink/);
  assert.match(
    result.errors.join("\n"),
    /must point to a file, not a directory/,
  );
  assert.match(result.errors.join("\n"), /escapes plugin directory/);
});

test("rejects corrupt or wrong-size icon PNG assets", (t) => {
  const dir = clonePluginFixture(t);
  writeFileSync(
    path.join(dir, "assets/icon-400.png"),
    Buffer.from("not-a-png"),
  );

  const result = validatePluginDirectory(dir);
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join("\n"),
    /Invalid PNG header: assets\/icon-400\.png/,
  );
});

test("rejects third-party template leaks in plugin docs or manifests", (t) => {
  const dir = clonePluginFixture(t);
  const readmePath = path.join(dir, "README.md");
  writeFileSync(
    readmePath,
    `${readFileSync(readmePath, "utf8")}\nAccidental userjot leak.\n`,
  );

  const result = validatePluginDirectory(dir);
  assert.equal(result.ok, false);
  assert.match(
    result.errors.join("\n"),
    /Third-party template reference found/,
  );
});

test("getRegisteredMcpTools exposes support, help-center, directory, feedback, and changelog tools", () => {
  const tools = getRegisteredMcpTools();
  for (const name of [
    "whoami",
    "list_workspaces",
    "quills_get_context",
    "quills_list_conversations",
    "quills_list_conversation_messages",
    "quills_reply_conversation",
    "quills_add_conversation_note",
    "quills_assign_conversation",
    "quills_set_conversation_status",
    "quills_end_conversation",
    "quills_list_help_categories",
    "quills_list_help_articles",
    "quills_get_help_article",
    "quills_create_help_article",
    "quills_update_help_article",
    "quills_list_teammates",
    "quills_list_users",
    "quills_get_user",
    "quills_list_companies",
    "quills_get_company",
    "quills_list_posts",
    "quills_find_similar_feedback",
    "quills_merge_post",
    "quills_create_changelog",
  ]) {
    assert.ok(tools.has(name), `Expected MCP tool ${name} to be registered`);
  }
});
