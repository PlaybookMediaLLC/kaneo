import { useEffect, useState, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSnoozeConversation } from "../../hooks/team/use-snooze-conversation";
import { useSetConversationStatus } from "../../hooks/team/use-set-conversation-status";
import { useTeamRuntime } from "../../team/runtime";
import { useKeyShortcuts } from "../../ui/inbox/use-key-shortcuts";
import { SnoozePicker } from "../../ui/inbox/snooze-picker";
import { useCommandPaletteStore } from "../../ui/upstream";
import { ActionProblem } from "../team-conversation/parts/action-problem";
import type { Conversation } from "./conversation-list";

function useSnoozeCommand(
  active: Conversation | undefined,
  run: (item: Conversation) => void,
) {
  const { t } = useTranslation("quills");
  const invoke = useRef(run);
  useLayoutEffect(() => {
    invoke.current = run;
  });
  const enabled = active && active.status !== "closed";
  useKeyShortcuts(
    {
      h: () => {
        if (active) run(active);
      },
    },
    Boolean(enabled),
    {
      h:
        active?.status === "snoozed"
          ? "team-conversations.unsnooze"
          : "team-conversations.snooze",
    },
  );
  useEffect(() => {
    if (!enabled) return;
    const action = {
      value: "conversation-snooze",
      label:
        active.status === "snoozed"
          ? t("team-conversations.unsnooze")
          : t("team-conversations.snooze"),
      onRun: () => invoke.current(active),
    };
    useCommandPaletteStore.setState({ conversationAction: action });
    return () => {
      if (useCommandPaletteStore.getState().conversationAction === action)
        useCommandPaletteStore.setState({ conversationAction: undefined });
    };
  }, [active, enabled, t]);
}

function useSnoozeTarget(
  active: Conversation | undefined,
  rows: readonly Conversation[] | undefined,
) {
  const { workspaceId, viewer } = useTeamRuntime();
  const scope = JSON.stringify([
    workspaceId,
    viewer.id,
    rows ? null : active?.id,
  ]);
  const [pick, setPick] = useState<{ id: string; scope: string } | null>(null);
  const current = rows ? rows.find((row) => row.id === pick?.id) : active;
  const valid =
    pick?.scope === scope &&
    current?.id === pick.id &&
    current.status === "open";
  if (pick && !valid) setPick(null);
  return {
    id: valid ? pick.id : null,
    select: (id: string) => setPick({ scope, id }),
    clear: () => setPick(null),
  };
}

export function useInboxSnooze(
  active?: Conversation,
  disabled = false,
  rows?: readonly Conversation[],
) {
  const { workspaceId, viewer, permissions, permissionsLoading } =
    useTeamRuntime();
  const timer = useSnoozeConversation(viewer);
  const status = useSetConversationStatus(viewer);
  const pending = timer.isPending || status.isPending;
  const locked =
    disabled || !permissions.update || permissionsLoading || pending;
  const target = useSnoozeTarget(active, rows);
  const open = (item: Conversation) => {
    timer.reset();
    status.reset();
    if (item.status === "snoozed")
      status.mutate({
        param: { workspaceId, conversationId: item.id },
        json: { status: "open" },
      });
    else target.select(item.id);
  };
  useSnoozeCommand(locked || target.id ? undefined : active, open);
  const select = (until: string | null) => {
    if (!target.id || locked) return;
    const param = { workspaceId, conversationId: target.id };
    if (until) timer.mutate({ param, json: { until } });
    else status.mutate({ param, json: { status: "snoozed" } });
  };
  return {
    open: locked ? undefined : open,
    pending,
    panel: (
      <>
        {target.id ? (
          <SnoozePicker
            key={target.id}
            disabled={Boolean(locked)}
            onClose={target.clear}
            onSelect={select}
          />
        ) : null}
        <ActionProblem problem={timer.error ?? status.error ?? null} />
      </>
    ),
  };
}
