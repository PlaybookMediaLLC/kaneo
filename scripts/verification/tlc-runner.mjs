import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function resolveTlaJarPath(rootDir) {
  const candidates = [
    process.env.TLA2TOOLS_JAR,
    join(rootDir, ".cache/verification/tla2tools.jar"),
    "/usr/local/share/tla2tools/tla2tools.jar",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function extractModuleName(tlaSource) {
  const match = tlaSource.match(/MODULE\s+([A-Za-z][A-Za-z0-9_]*)/);
  return match ? match[1] : null;
}

function parseTlcStateCounts(output) {
  const m = output.match(
    /(\d+)\s+states generated,\s+(\d+)\s+distinct states found/,
  );
  if (!m) return { statesGenerated: 0, distinctStates: 0 };
  return { statesGenerated: Number(m[1]), distinctStates: Number(m[2]) };
}

/**
 * Executes real TLC (`tlc2.TLC`) on a `.tla` + `.cfg` pair by staging them
 * into a temporary directory under `<ModuleName>.tla` / `<ModuleName>.cfg`.
 */
export function runTlcOnSpec(rootDir, tlaSpecRel, tlaConfigRel, jarPath) {
  const specAbs = join(rootDir, tlaSpecRel);
  const cfgAbs = join(rootDir, tlaConfigRel);
  if (!existsSync(specAbs) || !existsSync(cfgAbs)) {
    return { executed: false, ok: false, error: "Missing .tla or .cfg file" };
  }
  const source = readFileSync(specAbs, "utf8");
  const modName = extractModuleName(source);
  if (!modName) {
    return { executed: false, ok: false, error: "No MODULE header in .tla" };
  }
  const workDir = mkdtempSync(join(tmpdir(), "kaneo-tlc-"));
  try {
    const stagedSpec = join(workDir, `${modName}.tla`);
    const stagedCfg = join(workDir, `${modName}.cfg`);
    copyFileSync(specAbs, stagedSpec);
    copyFileSync(cfgAbs, stagedCfg);
    const proc = spawnSync(
      "java",
      [
        "-XX:+UseParallelGC",
        "-cp",
        jarPath,
        "tlc2.TLC",
        "-workers",
        "1",
        "-deadlock",
        "-metadir",
        join(workDir, "states"),
        "-config",
        stagedCfg,
        stagedSpec,
      ],
      { cwd: workDir, encoding: "utf8", timeout: 60_000 },
    );
    const output = `${proc.stdout ?? ""}\n${proc.stderr ?? ""}`;
    const counts = parseTlcStateCounts(output);
    const ok =
      !proc.error &&
      proc.status === 0 &&
      output.includes("Model checking completed. No error has been found.");
    return {
      executed: true,
      ok,
      moduleName: modName,
      ...counts,
      error: ok
        ? null
        : proc.error
          ? proc.error.message
          : output.trim().slice(-400),
    };
  } finally {
    rmSync(workDir, { recursive: true, force: true });
  }
}
