import { useTranslation } from "react-i18next";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useListTeams } from "../../hooks/team/use-list-teams";
import { useListTicketStatuses } from "../../hooks/team/use-list-ticket-statuses";
import { useListConversationTags } from "../../hooks/team/use-list-conversation-tags";
import { useTeamRuntime } from "../../team/runtime";
import {
  priorities,
  priorityKeys,
} from "../team-conversations/conversation-list";
import type { BulkAction, BulkMenu, BulkOption, ListKind } from "./bulk-types";

export interface BulkOptionsProps {
  kind: ListKind;
  menu: BulkMenu;
  canDelete: boolean;
  show: (menu: BulkMenu) => void;
  run: (action: BulkAction) => void;
}

function useActions({
  kind,
  canDelete,
  show,
  run,
}: BulkOptionsProps): BulkOption[] {
  const { t } = useTranslation("quills");
  const choose = (id: BulkMenu, label: string): BulkOption => ({
    id,
    label,
    run: () => show(id),
  });
  if (kind === "spam") {
    const restore = {
      id: "restore",
      label: t("team-conversations.bulk.restore"),
      run: () => run({ type: "restore_spam" }),
    };
    return canDelete
      ? [restore, choose("delete", t("team-conversations.bulk.delete"))]
      : [restore];
  }
  const common = [
    choose("assign", t("team-conversations.bulk.assign")),
    choose("team", t("team-conversations.bulk.team")),
    choose("priority", t("team-conversations.bulk.priority")),
  ];
  if (kind === "tickets")
    return [choose("status", t("team-conversations.bulk.status")), ...common];
  return [
    {
      id: "close",
      label: t("team-conversations.bulk.close"),
      run: () => run({ type: "close" }),
    },
    {
      id: "reopen",
      label: t("team-conversations.bulk.reopen"),
      run: () => run({ type: "reopen" }),
    },
    ...common,
    choose("tag", t("team-conversations.bulk.tag")),
    choose("snooze", t("team-conversations.snooze")),
    {
      id: "mark_spam",
      label: t("team-conversations.bulk.markSpam", {
        defaultValue: "Mark as spam",
      }),
      run: () => run({ type: "mark_spam" }),
    },
  ];
}

function useChoices(menu: BulkMenu, search: string) {
  const { workspaceId, viewer } = useTeamRuntime();
  const param = (key: BulkMenu) => ({
    workspaceId: menu === key ? workspaceId : "",
  });
  const people = useListPrincipals(
    {
      param: param("assign"),
      query: { limit: "100", search: search.trim().slice(0, 200) },
    },
    viewer,
  );
  const teams = useListTeams({ param: param("team") }, viewer);
  const tags = useListConversationTags(
    { param: param("tag"), query: {} },
    viewer,
  );
  const statuses = useListTicketStatuses({ param: param("status") }, viewer);
  const source = {
    assign: people,
    team: teams,
    tag: tags,
    "conversation-status": null,
    status: statuses,
    actions: null,
    priority: null,
    delete: null,
    snooze: null,
  }[menu];
  return {
    source,
    people: people.data?.items ?? [],
    teams: teams.data?.teams ?? [],
    tags: tags.data?.items ?? [],
    statuses: statuses.data?.items ?? [],
  };
}

export function useBulkOptions(props: BulkOptionsProps, search: string) {
  const { menu, run } = props;
  const { t } = useTranslation("quills");
  const { source, people, teams, tags, statuses } = useChoices(menu, search);
  const actions = useActions(props);
  const option = makeOption(run);
  const unassigned = t("team-conversations.unassigned");
  function current(): BulkOption[] {
    switch (menu) {
      case "assign":
        return [
          option("none", unassigned, {
            type: "assign",
            assigneePrincipalId: null,
          }),
          ...people.map((p) =>
            option(p.id, p.name || p.id, {
              type: "assign",
              assigneePrincipalId: p.id,
            }),
          ),
        ];
      case "team":
        return [
          option("none", unassigned, { type: "assign_team", teamId: null }),
          ...teams.map((team) =>
            option(team.id, team.name, {
              type: "assign_team",
              teamId: team.id,
            }),
          ),
        ];
      case "priority":
        return priorities.map((priority) =>
          option(priority, t(priorityKeys[priority]), {
            type: "priority",
            priority,
          }),
        );
      case "tag":
        return tags.map((tag) =>
          option(tag.id, tag.name, { type: "tag", tagId: tag.id }),
        );
      case "conversation-status":
        return actions.filter((option) =>
          ["close", "reopen", "snooze"].includes(option.id),
        );
      case "status":
        return statuses.map((status) =>
          option(status.id, status.name, {
            type: "set_status",
            statusId: status.id,
          }),
        );
      default:
        return actions;
    }
  }
  return { options: current(), source };
}

function makeOption(run: BulkOptionsProps["run"]) {
  const option = (
    id: string,
    label: string,
    action: BulkAction,
  ): BulkOption => ({ id, label, run: () => run(action) });
  return option;
}
