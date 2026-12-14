export const SEED_MODULES = [
  {
    value: "portal",
    label: "Portal & Feedback",
    hint: "Boards, feedback posts, changelog, help center, status page, demo logins",
    requires: [],
  },
  {
    value: "team",
    label: "Teammate Workspace",
    hint: "Teammate accounts, companies, contacts, tags, team workspace setup",
    requires: ["portal"],
  },
  {
    value: "kaneo",
    label: "Kaneo Projects & Boards",
    hint: "Projects, tasks, board columns, sprints, labels, linked work items",
    requires: ["portal"],
  },
  {
    value: "ai-studio",
    label: "AI Studio & Releases",
    hint: "Skills, guardrails, releases, simulations, evaluations, QA monitors",
    requires: ["portal", "team"],
  },
  {
    value: "support-ops",
    label: "Support & Content Ops",
    hint: "Inbox conversations, macros, SLAs, workflows, help center, status",
    requires: ["portal", "team"],
  },
  {
    value: "track-c",
    label: "Track C Channels & Operator",
    hint: "Operator runs, voice, social channels, outbound campaigns, surveys",
    requires: ["portal", "team"],
  },
];

export const VALID_MODULE_NAMES = SEED_MODULES.map((mod) => mod.value);

const MODULE_BY_NAME = new Map(SEED_MODULES.map((mod) => [mod.value, mod]));

export const SEED_PRESETS = [
  {
    value: "maximal",
    label: "Maximal workspace",
    hint: "Everything: Kaneo + Portal + Support + AI Studio + Ops + Track C",
    modules: [...VALID_MODULE_NAMES],
  },
  {
    value: "ai-ops",
    label: "AI Ops & Channels",
    hint: "Skills, Guardrails, Releases, QA, Operator, Voice, Social",
    modules: ["portal", "team", "ai-studio", "track-c"],
  },
  {
    value: "support-content",
    label: "Support & Content",
    hint: "Inbox, Macros, SLAs, Workflows, Help Center, Status",
    modules: ["portal", "team", "support-ops"],
  },
  {
    value: "custom",
    label: "Custom selection",
    hint: "Pick individual seed modules interactively",
    modules: null,
  },
];

const PRESET_BY_NAME = new Map(
  SEED_PRESETS.map((preset) => [preset.value, preset]),
);

export function getPreset(name) {
  const preset = PRESET_BY_NAME.get(name);
  if (!preset || !preset.modules) {
    const valid = SEED_PRESETS.filter((item) => item.modules)
      .map((item) => item.value)
      .join(", ");
    throw new Error(`Unknown preset "${name}". Valid presets: ${valid}`);
  }
  return preset;
}

export function parseModuleList(input) {
  const raw = Array.isArray(input) ? input : String(input ?? "").split(",");
  const names = raw.map((item) => String(item).trim()).filter(Boolean);
  if (names.length === 0) {
    throw new Error(
      `At least one module is required. Valid modules: ${VALID_MODULE_NAMES.join(", ")}`,
    );
  }
  const unknown = names.filter((name) => !MODULE_BY_NAME.has(name));
  if (unknown.length > 0) {
    throw new Error(
      `Unknown seed module(s): ${unknown.join(", ")}. Valid modules: ${VALID_MODULE_NAMES.join(", ")}`,
    );
  }
  return [...new Set(names)];
}

export function resolveModules(selected) {
  const initial = parseModuleList(selected);
  const included = new Set();
  const queue = [...initial];
  while (queue.length > 0) {
    const current = queue.shift();
    if (included.has(current)) continue;
    included.add(current);
    const meta = MODULE_BY_NAME.get(current);
    for (const dep of meta.requires) {
      if (!included.has(dep)) queue.push(dep);
    }
  }
  return VALID_MODULE_NAMES.filter((name) => included.has(name));
}

export function addedDependencies(selected, resolved) {
  const chosen = new Set(parseModuleList(selected));
  return resolved.filter((name) => !chosen.has(name));
}

export function isMaximalSelection(modules) {
  return (
    modules.length === VALID_MODULE_NAMES.length &&
    VALID_MODULE_NAMES.every((name) => modules.includes(name))
  );
}

export function labelForStage(stage) {
  return MODULE_BY_NAME.get(stage)?.label ?? stage;
}
