import { useListConversationAttributes } from "../../hooks/team/use-list-conversation-attributes";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useTeamRuntime } from "../../team/runtime";
import { ruleOptions } from "./rule-options";

export function useRuleOptions(enabled: boolean) {
  const { workspaceId, viewer } = useTeamRuntime();
  const param = { workspaceId: enabled ? workspaceId : "" };
  const tags = useListConversationTags({ param, query: {} }, viewer);
  const teams = useListTeams({ param }, viewer);
  const people = useListPrincipals({ param, query: { limit: "100" } }, viewer);
  const attributes = useListConversationAttributes(
    { param, query: {} },
    viewer,
  );
  const queries = [tags, teams, people, attributes];
  return {
    options: ruleOptions(tags.data, teams.data, people.data, attributes.data),
    queries: enabled ? queries : [],

    loading: enabled && queries.some((query) => query.isPending),
    refresh: () => Promise.all(queries.map((query) => query.refetch())),
  };
}
