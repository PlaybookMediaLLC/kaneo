import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { parseEnv } from "node:util";
import { isPortInUse, PORTS } from "../dev-demo/lib.mjs";
import { secretsFile as defaultDemoSecretsFile } from "../dev-demo/secrets.mjs";

export const PROGRESS_PREFIX = "__SEED_PROGRESS__";
export const CACHE_DEMO_DB_PORT = 55432;

const readEnvSafe = (filePath) =>
  existsSync(filePath) ? parseEnv(readFileSync(filePath, "utf8")) : {};

export function redactDatabaseUrl(urlString) {
  if (!urlString) return "(unset)";
  try {
    const parsed = new URL(urlString);
    const port = parsed.port || "5432";
    const db = parsed.pathname.replace(/^\//, "") || "postgres";
    return `${parsed.hostname}:${port}/${db}`;
  } catch {
    return "(invalid DATABASE_URL)";
  }
}

export function buildLocalPostgresUrl(password, port) {
  return `postgresql://kaneo:${encodeURIComponent(password)}@127.0.0.1:${port}/kaneo`;
}

async function resolveDemoContainerDb({
  root,
  isPortOpen,
  readEnvFile,
  demoSecretsFile,
}) {
  const candidates = [
    {
      file: demoSecretsFile,
      displayPath: demoSecretsFile,
      port: PORTS.db,
    },
    {
      file: join(root, ".cache/dev-demo/secrets.env"),
      displayPath: ".cache/dev-demo/secrets.env",
      port: CACHE_DEMO_DB_PORT,
    },
  ];
  for (const candidate of candidates) {
    const saved = readEnvFile(candidate.file);
    if (!saved.POSTGRES_PASSWORD && !saved.DATABASE_URL) continue;
    if (!(await isPortOpen(candidate.port))) continue;
    const databaseUrl =
      saved.DATABASE_URL ||
      buildLocalPostgresUrl(saved.POSTGRES_PASSWORD, candidate.port);
    return {
      databaseUrl,
      target: redactDatabaseUrl(databaseUrl),
      source: "dev-demo",
      secretsPath: candidate.displayPath,
      demoPassword: saved.QUILLS_DEMO_PASSWORD || null,
      demoStack: true,
    };
  }
  return null;
}

export async function resolveDatabaseConfig(options = {}) {
  const {
    env = process.env,
    root = process.cwd(),
    isPortOpen = isPortInUse,
    readEnvFile = readEnvSafe,
    demoSecretsFile = defaultDemoSecretsFile,
  } = options;

  if (env.DATABASE_URL) {
    return {
      databaseUrl: env.DATABASE_URL,
      target: redactDatabaseUrl(env.DATABASE_URL),
      source: "env",
      secretsPath: null,
      demoPassword: env.QUILLS_DEMO_PASSWORD || null,
      demoStack: false,
    };
  }

  const demo = await resolveDemoContainerDb({
    root,
    isPortOpen,
    readEnvFile,
    demoSecretsFile,
  });
  if (demo) return demo;

  const rootEnv = readEnvFile(join(root, ".env"));
  if (rootEnv.DATABASE_URL) {
    return {
      databaseUrl: rootEnv.DATABASE_URL,
      target: redactDatabaseUrl(rootEnv.DATABASE_URL),
      source: ".env",
      secretsPath: null,
      demoPassword: rootEnv.QUILLS_DEMO_PASSWORD || null,
      demoStack: false,
    };
  }

  throw new Error(
    "No DATABASE_URL found. Start `pnpm dev:demo`, set DATABASE_URL, or configure a root .env file.",
  );
}

export function readLocalCredentials(options = {}) {
  const {
    env = process.env,
    root = process.cwd(),
    readEnvFile = readEnvSafe,
    demoSecretsFile = defaultDemoSecretsFile,
  } = options;

  if (env.QUILLS_DEMO_PASSWORD) {
    return { demoPassword: env.QUILLS_DEMO_PASSWORD, secretsPath: null };
  }
  const files = [
    { file: demoSecretsFile, displayPath: demoSecretsFile },
    {
      file: join(root, ".cache/dev-demo/secrets.env"),
      displayPath: ".cache/dev-demo/secrets.env",
    },
    { file: join(root, ".env"), displayPath: ".env" },
  ];
  for (const candidate of files) {
    const saved = readEnvFile(candidate.file);
    if (saved.QUILLS_DEMO_PASSWORD) {
      return {
        demoPassword: saved.QUILLS_DEMO_PASSWORD,
        secretsPath: candidate.displayPath,
      };
    }
  }
  return { demoPassword: null, secretsPath: null };
}

export async function tryResolveDatabaseConfig(options = {}) {
  try {
    return await resolveDatabaseConfig(options);
  } catch (error) {
    if (error instanceof Error && error.message.includes("No DATABASE_URL")) {
      return null;
    }
    throw error;
  }
}

export function parseProgressLine(line) {
  if (typeof line !== "string" || !line.startsWith(PROGRESS_PREFIX)) {
    return null;
  }
  const payload = line.slice(PROGRESS_PREFIX.length).trim();
  if (!payload) return null;
  try {
    const parsed = JSON.parse(payload);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function parseFinalSummary(lines) {
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const trimmed = lines[i].trim();
    if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) continue;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && parsed.workspaceId) {
        return parsed;
      }
    } catch {
      continue;
    }
  }
  return null;
}

export function buildSeedCommandArgs({
  modules = [],
  reset = false,
  jsonProgress = true,
} = {}) {
  const args = [
    "pnpm",
    "--filter",
    "@kaneo/api",
    "exec",
    "tsx",
    "src/quills/dev/seed-portal.ts",
  ];
  if (jsonProgress) args.push("--json-progress");
  if (reset) args.push("--reset");
  if (modules.length > 0) args.push(`--modules=${modules.join(",")}`);
  return args;
}

function sanitizeErrorText(text) {
  return String(text || "").replace(
    /postgres(?:ql)?:\/\/[^@\s]+@/gi,
    "postgresql://***@",
  );
}

export function runSeed({
  root,
  modules,
  reset = false,
  dbConfig,
  env = process.env,
  onProgress,
  spawnFn = spawn,
}) {
  const args = buildSeedCommandArgs({ modules, reset, jsonProgress: true });
  const childEnv = {
    ...env,
    DATABASE_URL: dbConfig.databaseUrl,
    ...(dbConfig.demoPassword && !env.QUILLS_DEMO_PASSWORD
      ? { QUILLS_DEMO_PASSWORD: dbConfig.demoPassword }
      : {}),
  };

  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawnFn("corepack", args, {
      cwd: root,
      env: childEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stdoutLines = [];
    const stderrLines = [];
    const events = [];

    createInterface({ input: child.stdout }).on("line", (line) => {
      const progress = parseProgressLine(line);
      if (progress) {
        events.push(progress);
        if (onProgress) onProgress(progress);
      } else if (line.trim()) {
        stdoutLines.push(line);
      }
    });

    createInterface({ input: child.stderr }).on("line", (line) => {
      if (line.trim()) stderrLines.push(line);
    });

    child.once("error", (error) => {
      rejectPromise(
        new Error(
          `Failed to start seed runner: ${sanitizeErrorText(error.message)}`,
        ),
      );
    });

    child.once("close", (code) => {
      if (code !== 0) {
        const detail =
          stderrLines.slice(-3).join(" | ") ||
          stdoutLines.slice(-2).join(" | ") ||
          `exit code ${code ?? 1}`;
        rejectPromise(
          new Error(
            `Workspace seed failed (${code ?? 1}): ${sanitizeErrorText(detail)}`,
          ),
        );
        return;
      }
      resolvePromise({
        summary: parseFinalSummary(stdoutLines),
        events,
        stdoutLines,
        stderrLines,
      });
    });
  });
}
