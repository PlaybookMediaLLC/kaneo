export const SEED_MODULE_LABELS = {
  portal: "Portal & Feedback",
  team: "Teammate Workspace",
  kaneo: "Projects & Boards",
  "ai-studio": "AI Studio & Releases",
  "support-ops": "Support & Content Ops",
  "track-c": "Track C Channels & Operator",
} as const;

export type SeedModule = keyof typeof SEED_MODULE_LABELS;

export const SEED_MODULES = Object.keys(
  SEED_MODULE_LABELS,
) as readonly SeedModule[];

export const KANEO_SEED_MODULE: SeedModule = SEED_MODULES[2] ?? "portal";

export type SeedCounts = Record<string, string | number>;

export type SeedProgressEvent =
  | { event: "stage_start"; stage: SeedModule; label: string }
  | {
      event: "stage_done";
      stage: SeedModule;
      label: string;
      counts: SeedCounts;
    }
  | {
      event: "stage_skipped";
      stage: SeedModule;
      label: string;
      reason: "already_seeded";
    };

export interface SeedPortalOptions {
  reset?: boolean;
  modules?: readonly SeedModule[];
  onProgress?: (event: SeedProgressEvent) => void;
}

export interface SeedCliOptions {
  reset: boolean;
  jsonProgress: boolean;
  modules?: SeedModule[];
}

export const PROGRESS_PREFIX = "__SEED_PROGRESS__";

const SEED_MODULE_REQUIRES: Record<SeedModule, readonly SeedModule[]> = {
  portal: [],
  team: ["portal"],
  kaneo: ["portal"],
  "ai-studio": ["portal", "team"],
  "support-ops": ["portal", "team"],
  "track-c": ["portal", "team"],
};

const VALID_MODULE_SET = new Set<string>(SEED_MODULES);

export function parseSeedModuleList(
  input: readonly string[] | string,
): SeedModule[] {
  const raw: readonly string[] =
    typeof input === "string" ? input.split(",") : input;
  const names = raw.map((item) => item.trim()).filter(Boolean);
  if (names.length === 0) {
    throw new Error(
      `At least one seed module is required. Valid modules: ${SEED_MODULES.join(", ")}`,
    );
  }
  const unknown = names.filter((name) => !VALID_MODULE_SET.has(name));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown seed module(s): ${unknown.join(", ")}. Valid modules: ${SEED_MODULES.join(", ")}`,
    );
  }
  return [...new Set(names)] as SeedModule[];
}

export function resolveSeedModules(
  selected?: readonly string[] | string,
): SeedModule[] {
  if (selected === undefined) return [...SEED_MODULES];
  const queue = parseSeedModuleList(selected);
  const included = new Set<SeedModule>();
  while (queue.length > 0) {
    const current = queue.shift()!;
    if (included.has(current)) continue;
    included.add(current);
    for (const dep of SEED_MODULE_REQUIRES[current]) {
      if (!included.has(dep)) queue.push(dep);
    }
  }
  return SEED_MODULES.filter((mod) => included.has(mod));
}

export function normalizeSeedPortalOptions(
  resetOrOptions?: boolean | SeedPortalOptions,
): {
  reset: boolean;
  modules: SeedModule[];
  onProgress?: (event: SeedProgressEvent) => void;
} {
  if (typeof resetOrOptions === "boolean" || resetOrOptions === undefined) {
    return { reset: Boolean(resetOrOptions), modules: [...SEED_MODULES] };
  }
  return {
    reset: Boolean(resetOrOptions.reset),
    modules: resolveSeedModules(resetOrOptions.modules),
    onProgress: resetOrOptions.onProgress,
  };
}

export function parseSeedCliArgs(argv: readonly string[]): SeedCliOptions {
  let reset = false;
  let jsonProgress = false;
  let modulesRaw: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (arg === "--reset") {
      reset = true;
    } else if (arg === "--json-progress") {
      jsonProgress = true;
    } else if (arg.startsWith("--modules=")) {
      modulesRaw = arg.slice("--modules=".length);
    } else if (arg === "--modules") {
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        throw new Error(
          `--modules requires a comma-separated list. Valid modules: ${SEED_MODULES.join(", ")}`,
        );
      }
      modulesRaw = next;
      i += 1;
    } else {
      throw new Error(`Unknown seed option: ${arg}`);
    }
  }

  return {
    reset,
    jsonProgress,
    ...(modulesRaw !== undefined
      ? { modules: resolveSeedModules(modulesRaw) }
      : {}),
  };
}

export function parseJsonRecord(
  raw: string | null | undefined,
): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function mergePortalSettingsColumns(current?: {
  metadata: string | null;
  helpCenterConfig: string | null;
}): { metadata: string; helpCenterConfig: string } {
  const metadata = {
    ...parseJsonRecord(current?.metadata),
    statusSettings: { enabled: true, audience: "public" },
  };
  const helpCenterConfig = {
    locales: { default: "en", additional: [], chrome: {} },
    seo: { indexable: true, sitemapEnabled: true },
    ...parseJsonRecord(current?.helpCenterConfig),
  };
  return {
    metadata: JSON.stringify(metadata),
    helpCenterConfig: JSON.stringify(helpCenterConfig),
  };
}
