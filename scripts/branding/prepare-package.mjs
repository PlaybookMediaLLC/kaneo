import { cp, mkdir, readFile, stat, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  brand,
  brandResources,
  brandText,
  assertPackageBrand,
} from "../../branding/index.cjs";
import { brandMarkdown } from "./markdown.mjs";
import { root, safePath, filesUnder, safeCacheOutput } from "./assets.mjs";

export function packageMetadata(manifest, workspaceVersions = {}) {
  const result = { ...manifest };
  if (result.name === "@quills/widget" && brand.widgetNpmPackage)
    result.name = brand.widgetNpmPackage;
  else if (brand.npmScope)
    result.name = result.name.replace(
      /^@(?:kaneo|quills)\//,
      `@${brand.npmScope}/`,
    );
  if (result.description) result.description = brandText(result.description);
  if (result.homepage) result.homepage = brandText(result.homepage);
  if (typeof result.bugs === "string")
    result.bugs = `${brand.repositoryUrl.replace(/\/+$/, "")}/issues`;
  // Original authorship remains in the packaged license and attribution notices.
  delete result.author;
  if (result.mcpName) result.mcpName = brand.mcpRegistryName;
  if (result.repository)
    result.repository = { ...result.repository, url: brand.repositoryUrl };
  if (result.keywords)
    result.keywords = result.keywords.filter((word) => !/kaneo/i.test(word));
  if (result.dependencies) {
    const rewritten = {};
    for (const [dep, spec] of Object.entries(result.dependencies)) {
      const targetName =
        brand.npmScope && dep.startsWith("@kaneo/")
          ? dep.replace(/^@kaneo\//, `@${brand.npmScope}/`)
          : dep;
      let targetSpec = spec;
      if (typeof spec === "string" && spec.startsWith("workspace:")) {
        const resolved = workspaceVersions[dep] ?? result.version;
        if (!resolved)
          throw new Error(
            `Cannot resolve workspace dependency ${dep} (${spec}) without a package version`,
          );
        targetSpec = resolved;
      }
      rewritten[targetName] = targetSpec;
    }
    result.dependencies = rewritten;
  }
  if (Array.isArray(result.files) && !result.files.includes("NOTICE"))
    result.files = [...result.files, "NOTICE"];
  delete result.devDependencies;
  delete result.scripts;
  return result;
}

export function registryMetadata(manifest) {
  const result = brandResources(manifest);
  if (brand.npmScope)
    for (const pkg of result.packages ?? [])
      if (pkg.registryType === "npm")
        pkg.identifier = pkg.identifier.replace(
          /^@kaneo\//,
          `@${brand.npmScope}/`,
        );
  return {
    ...result,
    name: brand.mcpRegistryName,
    repository: { ...manifest.repository, url: brand.repositoryUrl },
  };
}

async function resolveWorkspaceVersions(dependencies = {}) {
  const versions = {};
  for (const [dep, spec] of Object.entries(dependencies)) {
    if (typeof spec !== "string" || !spec.startsWith("workspace:")) continue;
    const shortName = dep.replace(/^@kaneo\//, "");
    const manifestPath = safePath(
      root,
      path.join("packages", shortName, "package.json"),
    );
    const pkg = JSON.parse(await readFile(manifestPath, "utf8"));
    if (pkg.version) versions[dep] = pkg.version;
  }
  return versions;
}

export async function preparePackage(directory) {
  const isWidget = directory === "packages/widget";
  if (isWidget && brand.widgetNpmPackage) {
    if (
      !/^@[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/.test(
        brand.widgetNpmPackage,
      )
    )
      throw new Error(`Invalid widgetNpmPackage: ${brand.widgetNpmPackage}`);
  } else {
    assertPackageBrand();
  }
  const source = safePath(root, directory);
  const output = await safeCacheOutput(
    path.join(root, ".cache/npm", path.basename(source)),
  );
  const manifest = JSON.parse(
    await readFile(path.join(source, "package.json"), "utf8"),
  );
  await rm(output, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  const entries = [
    ...new Set([
      ...(Array.isArray(manifest.files) ? manifest.files : ["dist"]),
      "README.md",
      "LICENSE",
    ]),
  ];
  let hasReadme = false;
  for (const file of entries) {
    const srcPath = safePath(source, file);
    try {
      await stat(srcPath);
    } catch (error) {
      if (error.code === "ENOENT" && file === "README.md") continue;
      throw error;
    }
    if (file === "README.md") hasReadme = true;
    await cp(srcPath, safePath(output, file), {
      recursive: true,
    });
  }
  await cp(safePath(root, "NOTICE"), safePath(output, "NOTICE"));
  for (const file of await filesUnder(path.join(output, "dist")))
    if (file.endsWith(".map")) await rm(file);
  if (hasReadme) {
    await writeFile(
      path.join(output, "README.md"),
      brandMarkdown(await readFile(path.join(source, "README.md"), "utf8")),
    );
  }
  const workspaceVersions = await resolveWorkspaceVersions(
    manifest.dependencies,
  );
  await writeFile(
    path.join(output, "package.json"),
    JSON.stringify(packageMetadata(manifest, workspaceVersions), null, 2) +
      "\n",
  );
  if (path.basename(source) === "mcp") {
    const registry = registryMetadata(
      JSON.parse(await readFile(path.join(source, "server.json"), "utf8")),
    );
    await writeFile(
      path.join(output, "server.json"),
      JSON.stringify(registry, null, 2) + "\n",
    );
  }
  const { checkOutput } = await import("./check.mjs");
  const findings = await checkOutput(path.relative(root, output));
  if (findings.length)
    throw new Error(
      findings
        .map(
          (finding) =>
            `${finding.file}:${finding.line}: ${finding.rule}: ${finding.term}`,
        )
        .join("\n"),
    );
  return output;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (
    !/^packages\/(cli|mcp|planka-import|plugin-sdk|config|widget)$/.test(
      process.argv[2] ?? "",
    )
  )
    throw new Error(
      "Usage: prepare-package.mjs packages/{cli,mcp,planka-import,plugin-sdk,config,widget}",
    );
  preparePackage(process.argv[2]).then(
    (out) => console.log(out),
    (err) => {
      console.error(err);
      process.exitCode = 1;
    },
  );
}
