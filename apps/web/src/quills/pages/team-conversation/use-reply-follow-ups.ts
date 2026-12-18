import { useCallback, useEffect, useState } from "react";
import { useGetReplyFollowUps } from "../../hooks/team/use-get-reply-follow-ups";
import { useTeamRuntime } from "../../team/runtime";
import type { MacroAction } from "../settings-conversations-macros/macro-types";
import { followUpInput } from "./follow-up-actions";

export function useReplyFollowUps(enabled: boolean, mode: "reply" | "note") {
  const { workspaceId, viewer } = useTeamRuntime();
  const query = useGetReplyFollowUps(
    { param: { workspaceId: enabled ? workspaceId : "" } },
    viewer,
  );
  const [override, setOverride] = useState<MacroAction[] | null>(null);
  const [editing, setEditing] = useState(false);
  const reset = useCallback(() => {
    setOverride(null);
    setEditing(false);
  }, []);
  const denied = query.data === null;
  const config = enabled ? (query.data ?? undefined) : undefined;
  useEffect(() => {
    if (!enabled || denied) reset();
  }, [enabled, denied, reset]);
  const preset = config?.presets.find((p) => p.name === config.defaultName);
  const actions = config ? (override ?? preset?.actions ?? []) : [];
  return {
    actions,
    // Snapshot exactly the visible selection, including an explicit skip.
    input: actions.map(followUpInput),
    config,
    editing,
    setEditing,
    reset,
    setOverride,
    defaultName: override === null ? preset?.name : undefined,
    skipped: override?.length === 0 && Boolean(preset),
    problem: query.error,
    retry: query.refetch,
    loading: enabled && mode === "reply" && query.isPending,
  };
}
