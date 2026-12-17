import { describe, expect, it } from "vite-plus/test";
import { ensureQuillsI18n } from "../i18n/load";
import { i18n } from "../ui/upstream";
import { settingsSections } from "./settings-nav";

const ids = (sections: ReturnType<typeof settingsSections>) =>
  sections.flatMap((section) => section.items.map((item) => item.id));
const off = {
  feedback: false,
  changelog: false,
  helpCenter: false,
  supportInbox: false,
  ai: false,
};

describe("settingsSections", () => {
  it("links managers to automation and hides it for other teammates", () => {
    const items = settingsSections("workspace_1").flatMap(
      (section) => section.items,
    );
    expect(
      ids(settingsSections("workspace_1", {}, false, false)),
    ).not.toContain("ticket-types");
    expect(
      ids(settingsSections("workspace_1", {}, false, false)),
    ).not.toContain("knowledge");
    expect(items.find((item) => item.id === "knowledge")?.to).toBe(
      "/feedback/workspace_1/settings/conversations/ai/knowledge",
    );
    expect(items.find((item) => item.id === "ticket-types")?.to).toBe(
      "/feedback/workspace_1/settings/conversations/ticket-types",
    );
    expect(items.find((item) => item.id === "workflows")?.to).toBe(
      "/feedback/workspace_1/settings/automation",
    );
    expect(
      ids(settingsSections("workspace_1", {}, false, false)),
    ).not.toContain("workflows");
  });

  it("lists every section and item with a translated label while the settings load", async () => {
    await ensureQuillsI18n();
    const sections = settingsSections("workspace 1");
    expect(sections.map((section) => section.id)).toEqual([
      "personal",
      "workspace",
      "product",
      "conversations",
      "connections",
    ]);
    const items = sections.flatMap((section) => section.items);
    expect(items).toHaveLength(32);
    expect(new Set(ids(sections)).size).toBe(items.length);
    for (const key of [
      ...sections.map((section) => section.labelKey),
      ...items.map((item) => item.labelKey ?? ""),
    ])
      expect(i18n.exists(key, { ns: "quills" })).toBe(true);
    expect(items.find((item) => item.id === "general")?.to).toBe(
      "/feedback/workspace%201/settings/conversations/general",
    );
  });

  it("hides the items of the modules that are off and keeps a section with items", () => {
    const sections = settingsSections("workspace_1", off, true);
    expect(ids(sections)).toEqual([
      "account",
      "branding",
      "domain",
      "team",
      "billing",
      "privacy",
      "login",
      "widget",
      "moderation",
      "integrations",
      "api",
      "data",
    ]);
  });

  it("hides AI settings when ai is off even if supportInbox is on (solo_founder preset)", () => {
    const items = ids(
      settingsSections("workspace_1", { supportInbox: true, ai: false }, false),
    );
    for (const id of ["general", "channels", "macros", "slas", "workflows"]) {
      expect(items).toContain(id);
    }
    for (const id of [
      "ai",
      "knowledge",
      "skills",
      "guardrails",
      "evals",
      "releases",
      "connectors",
      "budget",
    ]) {
      expect(items).not.toContain(id);
    }
  });

  it("hides Billing when the instance does not bill workspaces", () => {
    expect(ids(settingsSections("workspace_1", {}, false))).not.toContain(
      "billing",
    );
  });
});
