import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { matchesAnyGlob } from "./config-cache.mjs";
import { readStagedBlobBuffer } from "./git-staged.mjs";

const OXLINT_CHUNK_SIZE = 500;
const LINTABLE_EXTENSIONS = new Set([
  ".js",
  ".jsx",
  ".mjs",
  ".cjs",
  ".ts",
  ".tsx",
  ".mts",
  ".cts",
]);

const activeTempDirs = new Set();
let signalHandlersInstalled = false;

function cleanupTempDirs() {
  for (const dir of activeTempDirs) {
    rmSync(dir, { recursive: true, force: true });
    activeTempDirs.delete(dir);
  }
}

function registerTempDir(dir) {
  activeTempDirs.add(dir);
  if (!signalHandlersInstalled) {
    signalHandlersInstalled = true;
    for (const sig of ["SIGINT", "SIGTERM"]) {
      process.once(sig, () => {
        cleanupTempDirs();
        process.exit(sig === "SIGINT" ? 130 : 143);
      });
    }
  }
}

export function selectLintableFiles(files, ignorePatterns) {
  return files.filter((relPath) => {
    const ext = extname(relPath).toLowerCase();
    if (!LINTABLE_EXTENSIONS.has(ext)) return false;
    return !matchesAnyGlob(relPath, ignorePatterns);
  });
}

function runOxlintChunk({ oxlintBinPath, oxlintConfigPath, cwd, files }) {
  return new Promise((resolve) => {
    const args = [
      oxlintBinPath,
      "-c",
      oxlintConfigPath,
      "--deny-warnings",
      "--no-error-on-unmatched-pattern",
      "--",
      ...files,
    ];
    const child = spawn(process.execPath, args, {
      cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      finish({
        ok: false,
        exitCode: 1,
        output: `Failed to spawn oxlint: ${error.message}`,
      });
    });
    child.on("close", (code) => {
      finish({
        ok: code === 0,
        exitCode: code ?? 1,
        output: `${stdout}${stderr}`.trim(),
      });
    });
  });
}

async function runOxlintBatched({
  oxlintBinPath,
  oxlintConfigPath,
  cwd,
  files,
}) {
  const chunks = [];
  for (let i = 0; i < files.length; i += OXLINT_CHUNK_SIZE) {
    chunks.push(files.slice(i, i + OXLINT_CHUNK_SIZE));
  }
  const results = await Promise.all(
    chunks.map((chunk) =>
      runOxlintChunk({ oxlintBinPath, oxlintConfigPath, cwd, files: chunk }),
    ),
  );
  const failed = results.filter((r) => !r.ok);
  return {
    ok: failed.length === 0,
    output: failed
      .map((r) => r.output)
      .filter(Boolean)
      .join("\n"),
  };
}

async function lintPartiallyStagedFiles({
  rootDir,
  files,
  oxlintBinPath,
  lintConfig,
}) {
  const mirrorDir = mkdtempSync(join(tmpdir(), "kaneo-precommit-lint-"));
  registerTempDir(mirrorDir);
  try {
    // Write the un-anchored oxlintrc at mirrorDir root so root-relative
    // overrides (e.g. `scripts/release/*.mjs`) apply identically to CI.
    const mirrorConfigPath = join(mirrorDir, ".oxlintrc.json");
    writeFileSync(
      mirrorConfigPath,
      `${JSON.stringify(lintConfig ?? {}, null, 2)}\n`,
      "utf8",
    );

    for (const relPath of files) {
      const target = join(mirrorDir, relPath);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, readStagedBlobBuffer(rootDir, relPath));
    }

    const result = await runOxlintBatched({
      oxlintBinPath,
      oxlintConfigPath: mirrorConfigPath,
      cwd: mirrorDir,
      files,
    });
    const normalizedOutput = result.output.replaceAll(mirrorDir, rootDir);
    return { ...result, output: normalizedOutput };
  } finally {
    activeTempDirs.delete(mirrorDir);
    rmSync(mirrorDir, { recursive: true, force: true });
  }
}

export async function lintStagedFiles({
  rootDir,
  staged,
  lintConfig,
  lintIgnorePatterns,
  oxlintBinPath,
  oxlintConfigPath,
}) {
  const fully = selectLintableFiles(staged.fullyStaged, lintIgnorePatterns);
  const partial = selectLintableFiles(
    staged.partiallyStaged,
    lintIgnorePatterns,
  );
  const totalMatched = fully.length + partial.length;

  if (totalMatched === 0) {
    return {
      ok: true,
      checked: 0,
      output: "",
      durationMs: 0,
    };
  }

  const startedAt = performance.now();
  const tasks = [];
  if (fully.length > 0) {
    tasks.push(
      runOxlintBatched({
        oxlintBinPath,
        oxlintConfigPath,
        cwd: rootDir,
        files: fully,
      }),
    );
  }
  if (partial.length > 0) {
    tasks.push(
      lintPartiallyStagedFiles({
        rootDir,
        files: partial,
        oxlintBinPath,
        lintConfig,
      }),
    );
  }

  const results = await Promise.all(tasks);
  const failed = results.filter((result) => !result.ok);
  const combinedOutput = failed
    .map((result) => result.output)
    .filter(Boolean)
    .join("\n");

  return {
    ok: failed.length === 0,
    checked: totalMatched,
    output: combinedOutput,
    durationMs: Math.round(performance.now() - startedAt),
  };
}
