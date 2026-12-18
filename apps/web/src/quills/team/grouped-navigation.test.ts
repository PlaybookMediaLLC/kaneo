import { describe, it, expect } from "vite-plus/test";
import { groupedNavigation } from "./grouped-navigation";
import { teamSections, type TeamModules } from "./nav";
function groups(modules?: TeamModules, manage = false, count?: number) {
  const counts = count === undefined ? undefined : { pendingDuplicates: count };
  return teamSections("workspace_1", counts, modules).flatMap((section) =>
    groupedNavigation("workspace_1", section, modules, manage),
  );
}
describe("Grouped navigation", () => {
  it("keeps every destination once and places duplicate counts under feedback", () => {
    const sections = groups(undefined, true, 2);
    const links = sections.flatMap((g) => g.items);
    const ids = links.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const item of teamSections("workspace_1").flatMap((g) => g.items))
      if (item.id !== "settings") expect(ids).toContain(item.id);
    expect(ids).not.toContain("settings");
    expect(sections.find((g) => g.id === "feedback")?.items).toContainEqual(
      expect.objectContaining({
        id: "duplicates",
        count: 2,
        to: "/feedback/workspace_1/duplicates",
      }),
    );
  });
  it("shows no count before loading and hides administration shortcuts without permission", () => {
    const links = groups().flatMap((g) => g.items);
    expect(links.find((i) => i.id === "duplicates")?.count).toBeUndefined();
    for (const id of ["boards", "integrations", "workflows"])
      expect(links.some((i) => i.id === id)).toBe(false);
  });
  it("honors workspace routing and disabled modules", () => {
    const links = groups({
      supportTickets: false,
      surveys: false,
      ai: false,
    }).flatMap((g) => g.items.map((i) => i.id));
    expect(links).toContain("duplicates");
    for (const id of ["tickets", "surveys", "autopilot"])
      expect(links).not.toContain(id);
    const limited = groups(
      { feedback: false, supportInbox: false },
      true,
    ).flatMap((g) => g.items.map((i) => i.id));
    for (const id of [
      "mine",
      "queue",
      "workflows",
      "boards",
      "triage",
      "duplicates",
      "all-requests",
    ])
      expect(limited).not.toContain(id);
  });
});
