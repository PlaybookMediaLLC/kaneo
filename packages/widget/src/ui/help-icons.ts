import type { IconName } from "./Icon.js";

const EXACT: Record<string, IconName> = {
  book: "help",
  "book-open": "help",
  "file-text": "file-text",
  file: "file-text",
  doc: "file-text",
  docs: "file-text",
  gear: "gear",
  cog: "gear",
  settings: "gear",
  database: "database",
  data: "database",
  headset: "headset",
  support: "headset",
  lifebuoy: "support",
  robot: "robot",
  bot: "robot",
  ai: "robot",
  "app-window": "app-window",
  window: "app-window",
  widget: "app-window",
  mobile: "mobile",
  "device-mobile": "mobile",
  phone: "mobile",
  gift: "gift",
  rocket: "rocket",
  "rocket-launch": "rocket",
  code: "code",
  api: "code",
  shield: "shield",
  "shield-check": "shield",
  security: "shield",
  "credit-card": "credit-card",
  billing: "credit-card",
  megaphone: "updates",
  lightbulb: "feedback",
  chat: "messages",
  folder: "folder",
};

const KEYWORDS: readonly (readonly [RegExp, IconName])[] = [
  [/billing|payment|invoice|plan|pricing|subscri/, "credit-card"],
  [/api|sdk|webhook|developer|integrat|code|embed/, "code"],
  [/security|privacy|auth|sso|permission|complian/, "shield"],
  [/start|onboard|quickstart|welcome|intro/, "rocket"],
  [/\bai\b|assistant|bot|automat/, "robot"],
  [/mobile|ios|android|phone/, "mobile"],
  [/setting|account|config|profile|workspace|admin/, "gear"],
  [/data|import|export|migrat|sync|storage/, "database"],
  [/support|contact|help|troubleshoot|faq/, "headset"],
  [/widget|portal|board|app|dashboard/, "app-window"],
  [/refer|reward|perk|gift|credit/, "gift"],
  [/guide|doc|article|changelog|release/, "file-text"],
];

/** Maps a help category icon token or slug/name to a valid Phosphor widget icon. */
export function helpIconFor(
  icon?: string | null,
  slug?: string | null,
  name?: string | null,
): IconName {
  const token = icon
    ?.trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  if (token && EXACT[token]) return EXACT[token];
  const text = `${slug ?? ""} ${name ?? ""}`.toLowerCase();
  for (const [pattern, mapped] of KEYWORDS) {
    if (pattern.test(text)) return mapped;
  }
  return "folder";
}
