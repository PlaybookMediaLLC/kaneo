import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import type { MacroActionOptions } from "./macro-action-row";
import type { MacroAction } from "./macro-types";

export function useMacroActionOptions(
  workspaceId: string,
  macros?: readonly { actions: readonly Pick<MacroAction, "type">[] }[],
): MacroActionOptions {
  const { viewer } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const forAction = (type: MacroAction["type"]) => ({
    workspaceId:
      !macros ||
      macros.some((macro) => macro.actions.some((a) => a.type === type))
        ? workspaceId
        : "",
  });
  const principals = useListPrincipals(
    { param: forAction("assign_agent"), query: { limit: "100" } },
    viewer,
  );
  const teams = useListTeams({ param: forAction("assign_team") }, viewer);
  const tags = useListConversationTags(
    { param: forAction("add_tag"), query: {} },
    viewer,
  );
  return useMemo<MacroActionOptions>(
    () => ({
      teammates: (principals.data?.items ?? []).map((p) => ({
        id: p.id,
        label: p.name ?? t("team-conversations.unknown"),
      })),
      teams: (teams.data?.teams ?? []).map((item) => ({
        id: item.id,
        label: item.name,
      })),
      tags: (tags.data?.items ?? []).map((tag) => ({
        id: tag.id,
        label: tag.name,
      })),
    }),
    [principals.data, teams.data, tags.data, t],
  );
}
