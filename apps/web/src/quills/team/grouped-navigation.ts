import { PanelsTopLeft, Puzzle, Workflow, UserRound } from "lucide-react";
import { teamHref } from "./team-href";
import type { TeamNavSection, TeamNavItem, TeamModules } from "./nav";

const labels: Record<string, string> = {
  status: "team.desk.publicStatus",
  share: "team.desk.share",
  "help-center": "team.desk.help",
  knowledge: "team.desk.kb",
};
const groups = [
  ["home", "team.desk.home", ["overview"]],
  ["feedback", "team.desk.productFeedback", ["triage", "duplicates", "boards"]],
  ["planning", "team.desk.planning", ["roadmap", "releases", "changelog"]],
  [
    "self",
    "team.desk.selfService",
    ["help-center", "knowledge", "status-page", "status"],
  ],
  ["automation", "team.desk.automations", ["autopilot", "workflows"]],
  ["analytics", "team.desk.analytics", ["insights", "surveys"]],
  ["admin", "team.desk.admin", ["members", "share", "integrations"]],
] as const;

/** Keep each destination on its rail. Settings already has an icon on the left. */
export function groupedNavigation(
  workspaceId: string,
  section: TeamNavSection,
  modules: TeamModules | undefined,
  manage: boolean,
): TeamNavSection[] {
  if (section.id === "conversations" && modules?.supportInbox !== false) {
    const mine = {
      id: "mine",
      to: teamHref(workspaceId, "/conversations/mine"),
      labelKey: "team.desk.myWork",
      icon: UserRound,
    };
    return [{ ...section, items: [mine, ...section.items] }];
  }
  if (section.id !== "workspace") return [section];
  const items = new Map<string, TeamNavItem>(
    section.items.map((item) => [item.id, item]),
  );
  if (modules?.feedback === false) {
    items.delete("triage");
    items.delete("duplicates");
  } else if (manage)
    items.set("boards", {
      id: "boards",
      to: teamHref(workspaceId, "/settings/boards"),
      icon: PanelsTopLeft,
      labelKey: "team.desk.boards",
    });
  if (manage) {
    items.set("integrations", {
      id: "integrations",
      to: teamHref(workspaceId, "/settings/integrations"),
      icon: Puzzle,
      labelKey: "team.desk.integrations",
    });
    if (modules?.supportInbox !== false)
      items.set("workflows", {
        id: "workflows",
        to: teamHref(workspaceId, "/settings/conversations/workflows"),
        icon: Workflow,
        labelKey: "settings.nav.workflows",
      });
  }
  return groups
    .map(([id, labelKey, ids]) => ({
      id,
      labelKey,
      items: ids.flatMap((key) => {
        const item = items.get(key);
        if (!item) return [];
        return [labels[key] ? { ...item, labelKey: labels[key] } : item];
      }),
    }))
    .filter((group) => group.items.length);
}
