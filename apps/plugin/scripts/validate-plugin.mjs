import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { brand, brandText } from "@kaneo/branding";
import { registerTools } from "@kaneo/mcp/tools";
import {
  checkMcpManifests,
  checkPluginManifests,
} from "./validate-manifests.mjs";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const THIRD_PARTY_LEAK_RE = /\b(?:userjot|quackback|orchestrator)\b/i;
const APPROVED_MARK_HASH = brand.assets.find(
  (asset) => asset.source === "assets/quills/public/mark-dark.png",
)?.sha256;

export function getRegisteredMcpTools() {
  const names = new Set();
  const client = {
    json: async () => {
      throw new Error("Validation never executes MCP tool handlers");
    },
  };
  registerTools(
    {
      registerTool: (name) => {
        names.add(name);
      },
    },
    { client },
  );
  return names;
}

function readPngInfo(fullPath) {
  const buf = readFileSync(fullPath);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return null;
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    sha256: createHash("sha256").update(buf).digest("hex"),
  };
}

function checkIcons(pluginDir, errors) {
  const expected = [
    ["assets/icon.png", 512, 512, APPROVED_MARK_HASH],
    ["assets/icon-400.png", 400, 400, null],
    [".claude-plugin/icon.png", 512, 512, APPROVED_MARK_HASH],
  ];
  for (const [relPath, width, height, expectedHash] of expected) {
    const fullPath = path.join(pluginDir, relPath);
    if (!existsSync(fullPath)) {
      errors.push(`Missing icon asset: ${relPath}`);
      continue;
    }
    const info = readPngInfo(fullPath);
    if (!info) {
      errors.push(`Invalid PNG header: ${relPath}`);
      continue;
    }
    if (info.width !== width || info.height !== height) {
      errors.push(
        `${relPath} must be ${width}x${height}, found ${info.width}x${info.height}`,
      );
    }
    if (expectedHash && info.sha256 !== expectedHash) {
      errors.push(`${relPath} hash does not match approved brand icon asset`);
    }
  }
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return null;
  const fields = {};
  for (const line of match[1].split(/\r?\n/)) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    if (key) fields[key] = value;
  }
  return { fields, body: match[2].trim() };
}

const TOOL_TOKEN_RE =
  /`((?:quills_|list_|get_|create_|update_|delete_|move_|attach_|detach_|set_)[a-z0-9_]+|whoami|search)`/g;

function checkToolTokens(relPath, content, registeredTools, errors) {
  for (const match of content.matchAll(TOOL_TOKEN_RE)) {
    const token = match[1];
    if (token.endsWith("_")) continue;
    if (!registeredTools.has(token)) {
      errors.push(`${relPath} references unregistered MCP tool "${token}"`);
    }
  }
}

function checkSkills(pluginDir, registeredTools, errors) {
  const skillsDir = path.join(pluginDir, "skills");
  if (!existsSync(skillsDir)) {
    errors.push("Missing skills/ directory");
    return [];
  }
  const skillNames = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (skillNames.length === 0) {
    errors.push("skills/ directory contains no skill folders");
    return [];
  }
  for (const dirName of skillNames) {
    const relPath = `skills/${dirName}/SKILL.md`;
    const fullPath = path.join(pluginDir, relPath);
    if (!existsSync(fullPath)) {
      errors.push(`Missing ${relPath}`);
      continue;
    }
    const content = readFileSync(fullPath, "utf8");
    const parsed = parseFrontmatter(content);
    if (!parsed) {
      errors.push(`${relPath} is missing valid YAML frontmatter`);
      continue;
    }
    if (parsed.fields.name !== dirName) {
      errors.push(
        `${relPath} frontmatter name (${parsed.fields.name}) must match folder "${dirName}"`,
      );
    }
    if (!parsed.fields.description || parsed.fields.description.length < 20) {
      errors.push(`${relPath} frontmatter description is missing or too short`);
    }
    if (!parsed.body) {
      errors.push(`${relPath} has an empty Markdown body`);
    }
    checkToolTokens(relPath, content, registeredTools, errors);
  }
  return skillNames;
}

function checkDocsAndCleanliness(
  pluginDir,
  expectedMcpUrl,
  skillNames,
  registeredTools,
  errors,
) {
  const docs = ["README.md", "llms-install.md", "SECURITY.md", "LICENSE"];
  for (const relPath of docs) {
    const fullPath = path.join(pluginDir, relPath);
    if (!existsSync(fullPath)) {
      errors.push(`Missing required documentation file: ${relPath}`);
      continue;
    }
    const text = readFileSync(fullPath, "utf8").trim();
    if (!text) {
      errors.push(`Documentation file is empty: ${relPath}`);
    }
    if (
      (relPath === "README.md" || relPath === "llms-install.md") &&
      !text.includes(expectedMcpUrl)
    ) {
      errors.push(
        `${relPath} must reference canonical MCP URL ${expectedMcpUrl}`,
      );
    }
    if (relPath === "llms-install.md") {
      checkToolTokens(relPath, text, registeredTools, errors);
    }
  }

  const textFiles = [
    ".mcp.json",
    "mcp.json",
    "plugin.json",
    "server.json",
    ".claude-plugin/plugin.json",
    ".claude-plugin/marketplace.json",
    ...docs,
    ...skillNames.map((name) => `skills/${name}/SKILL.md`),
  ];
  for (const relPath of textFiles) {
    const fullPath = path.join(pluginDir, relPath);
    if (!existsSync(fullPath)) continue;
    const text = readFileSync(fullPath, "utf8");
    if (THIRD_PARTY_LEAK_RE.test(text)) {
      errors.push(`Third-party template reference found in ${relPath}`);
    }
    if (brandText(text) !== text) {
      errors.push(`Unbranded upstream product reference found in ${relPath}`);
    }
  }
}

export function validatePluginDirectory(
  pluginDir,
  {
    expectedMcpUrl = `${brand.clientUrl.replace(/\/$/, "")}/api/mcp`,
    expectedRegistryName = brand.mcpRegistryName,
    registeredTools = getRegisteredMcpTools(),
  } = {},
) {
  const errors = [];
  checkMcpManifests(
    pluginDir,
    { brandName: brand.name, expectedMcpUrl, expectedRegistryName },
    errors,
  );
  checkPluginManifests(pluginDir, brand.name, registeredTools, errors);
  checkIcons(pluginDir, errors);
  const skillNames = checkSkills(pluginDir, registeredTools, errors);
  checkDocsAndCleanliness(
    pluginDir,
    expectedMcpUrl,
    skillNames,
    registeredTools,
    errors,
  );
  return {
    ok: errors.length === 0,
    errors,
    skillNames,
    registeredToolCount: registeredTools.size,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const pluginDir = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
  );
  const result = validatePluginDirectory(pluginDir);
  if (!result.ok) {
    console.error("Plugin validation failed:");
    for (const error of result.errors) {
      console.error(`  - ${error}`);
    }
    process.exit(1);
  }
  console.log(
    `Plugin validation passed: ${result.skillNames.length} skills (${result.skillNames.join(", ")}), ${result.registeredToolCount} registered MCP tools verified.`,
  );
}
