import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import path from "node:path";

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const HTTPS_URL_RE = /^https:\/\/[^\s]+$/;
const GITHUB_URL_RE = /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+$/;

export function readJsonFile(pluginDir, relPath, errors) {
  const fullPath = path.join(pluginDir, relPath);
  if (!existsSync(fullPath)) {
    errors.push(`Missing required file: ${relPath}`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(fullPath, "utf8"));
  } catch (error) {
    errors.push(`Invalid JSON in ${relPath}: ${error.message}`);
    return null;
  }
}

function resolveSafeRelative(pluginDir, relPath, label, errors) {
  if (typeof relPath !== "string" || !relPath.trim()) {
    errors.push(`${label} must be a non-empty relative path`);
    return null;
  }
  if (path.isAbsolute(relPath)) {
    errors.push(`${label} must be a relative path, not absolute: ${relPath}`);
    return null;
  }
  const rootReal = realpathSync(pluginDir);
  const resolved = path.resolve(rootReal, relPath);
  if (resolved !== rootReal && !resolved.startsWith(rootReal + path.sep)) {
    errors.push(`${label} escapes plugin directory: ${relPath}`);
    return null;
  }
  if (!existsSync(resolved)) {
    errors.push(`${label} does not exist: ${relPath}`);
    return null;
  }
  for (let current = resolved; ; current = path.dirname(current)) {
    if (lstatSync(current).isSymbolicLink()) {
      errors.push(`${label} contains a symlink: ${relPath}`);
      return null;
    }
    if (current === rootReal) break;
  }
  const targetReal = realpathSync(resolved);
  if (targetReal !== rootReal && !targetReal.startsWith(rootReal + path.sep)) {
    errors.push(`${label} resolves outside plugin directory: ${relPath}`);
    return null;
  }
  return targetReal;
}

export function assertRelativeFile(pluginDir, relPath, label, errors) {
  const target = resolveSafeRelative(pluginDir, relPath, label, errors);
  if (!target) return;
  if (!lstatSync(target).isFile()) {
    errors.push(`${label} must point to a file, not a directory: ${relPath}`);
  }
}

export function assertRelativeDir(pluginDir, relPath, label, errors) {
  const target = resolveSafeRelative(pluginDir, relPath, label, errors);
  if (!target) return;
  if (!lstatSync(target).isDirectory()) {
    errors.push(`${label} must point to a directory: ${relPath}`);
  }
}

export function checkMcpManifests(
  pluginDir,
  { brandName, expectedMcpUrl, expectedRegistryName },
  errors,
) {
  const claudeMcp = readJsonFile(pluginDir, ".mcp.json", errors);
  const serverEntry = claudeMcp?.mcpServers?.[brandName];
  if (claudeMcp) {
    if (!serverEntry || serverEntry.type !== "http") {
      errors.push(
        `.mcp.json must define mcpServers.${brandName} with type "http"`,
      );
    } else if (serverEntry.url !== expectedMcpUrl) {
      errors.push(
        `.mcp.json URL (${serverEntry.url}) does not match ${expectedMcpUrl}`,
      );
    }
  }

  const agentMcp = readJsonFile(pluginDir, "mcp.json", errors);
  const agentEntry = agentMcp?.mcpServers?.[brandName];
  if (agentMcp) {
    if (!HTTPS_URL_RE.test(agentMcp.$schema ?? "")) {
      errors.push("mcp.json must declare an HTTPS $schema");
    }
    if (!agentEntry || agentEntry.type !== "streamable-http") {
      errors.push(
        `mcp.json must define mcpServers.${brandName} with type "streamable-http"`,
      );
    } else if (agentEntry.url !== expectedMcpUrl) {
      errors.push(
        `mcp.json URL (${agentEntry.url}) does not match ${expectedMcpUrl}`,
      );
    }
    const auth = agentEntry?.extensions?.["com.openai"]?.auth;
    if (auth?.type !== "oauth" || auth?.client?.mode !== "dcr") {
      errors.push(
        'mcp.json must configure com.openai OAuth with client mode "dcr"',
      );
    }
  }

  const registry = readJsonFile(pluginDir, "server.json", errors);
  if (registry) {
    if (registry.name !== expectedRegistryName) {
      errors.push(
        `server.json name (${registry.name}) must match ${expectedRegistryName}`,
      );
    }
    if (!SEMVER_RE.test(registry.version ?? "")) {
      errors.push(
        `server.json version must be valid semver: ${registry.version}`,
      );
    }
    if (
      registry.repository?.source === "github" &&
      !GITHUB_URL_RE.test(registry.repository?.url ?? "")
    ) {
      errors.push(
        `server.json repository.url (${registry.repository?.url}) must be a github.com URL when source is "github"`,
      );
    }
    const remote = Array.isArray(registry.remotes) ? registry.remotes[0] : null;
    if (
      !remote ||
      remote.type !== "streamable-http" ||
      remote.url !== expectedMcpUrl
    ) {
      errors.push(
        `server.json remotes[0] must be streamable-http pointing to ${expectedMcpUrl}`,
      );
    }
  }
}

function checkOpenAiPlugin(pluginDir, brandName, registeredTools, errors) {
  const plugin = readJsonFile(pluginDir, "plugin.json", errors);
  if (!plugin) return;
  if (plugin.name !== brandName) {
    errors.push(`plugin.json name must be "${brandName}"`);
  }
  if (!SEMVER_RE.test(plugin.version ?? "")) {
    errors.push(`plugin.json version must be valid semver: ${plugin.version}`);
  }
  const ext = plugin.extensions?.["com.openai"];
  const iface = ext?.interface;
  if (
    !iface?.displayName ||
    !Array.isArray(iface?.capabilities) ||
    !iface.capabilities.length
  ) {
    errors.push(
      "plugin.json must define com.openai interface displayName and capabilities",
    );
  }
  assertRelativeFile(
    pluginDir,
    iface?.composerIcon,
    "plugin.json composerIcon",
    errors,
  );
  assertRelativeFile(pluginDir, iface?.logo, "plugin.json logo", errors);
  assertRelativeFile(
    pluginDir,
    ext?.onboardingSkill,
    "plugin.json onboardingSkill",
    errors,
  );

  const positives = ext?.review?.test_cases?.positive;
  if (!Array.isArray(positives) || positives.length === 0) {
    errors.push("plugin.json must define positive review test cases");
  } else {
    for (const tc of positives) {
      const names = String(tc.tools_triggered ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
      if (names.length === 0) {
        errors.push(
          `plugin.json positive test case "${tc.description}" lists no tools_triggered`,
        );
      }
      for (const toolName of names) {
        if (!registeredTools.has(toolName)) {
          errors.push(
            `plugin.json references unregistered MCP tool "${toolName}" in test case "${tc.description}"`,
          );
        }
      }
    }
  }
  const negatives = ext?.review?.test_cases?.negative;
  if (!Array.isArray(negatives) || negatives.length === 0) {
    errors.push("plugin.json must define negative review test cases");
  }
  if (ext?.review?.commerce !== false) {
    errors.push("plugin.json review.commerce must be explicitly false");
  }
}

function checkClaudeManifests(pluginDir, brandName, errors) {
  const claudePlugin = readJsonFile(
    pluginDir,
    ".claude-plugin/plugin.json",
    errors,
  );
  if (claudePlugin) {
    if (claudePlugin.name !== brandName) {
      errors.push(`.claude-plugin/plugin.json name must be "${brandName}"`);
    }
    if (!SEMVER_RE.test(claudePlugin.version ?? "")) {
      errors.push(
        `.claude-plugin/plugin.json version must be valid semver: ${claudePlugin.version}`,
      );
    }
    for (const key of [
      "homepage",
      "documentationUrl",
      "supportUrl",
      "privacyPolicyUrl",
      "termsOfServiceUrl",
    ]) {
      if (!HTTPS_URL_RE.test(claudePlugin[key] ?? "")) {
        errors.push(`.claude-plugin/plugin.json ${key} must be an HTTPS URL`);
      }
    }
  }

  const marketplace = readJsonFile(
    pluginDir,
    ".claude-plugin/marketplace.json",
    errors,
  );
  if (marketplace) {
    if (marketplace.name !== brandName) {
      errors.push(
        `.claude-plugin/marketplace.json name must be "${brandName}"`,
      );
    }
    if (
      !Array.isArray(marketplace.plugins) ||
      marketplace.plugins.length === 0
    ) {
      errors.push(
        ".claude-plugin/marketplace.json must list at least one plugin",
      );
    } else {
      for (const entry of marketplace.plugins) {
        assertRelativeDir(
          pluginDir,
          entry.source,
          `.claude-plugin/marketplace.json plugin "${entry.name}" source`,
          errors,
        );
      }
    }
  }
}

export function checkPluginManifests(
  pluginDir,
  brandName,
  registeredTools,
  errors,
) {
  checkOpenAiPlugin(pluginDir, brandName, registeredTools, errors);
  checkClaudeManifests(pluginDir, brandName, errors);
}
