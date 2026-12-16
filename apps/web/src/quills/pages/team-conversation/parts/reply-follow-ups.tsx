import { Pencil, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import { Button } from "../../../ui/upstream";
import { MacroActionChips } from "../../settings-conversations-macros/macro-action-chips";
import { useMacroActionOptions } from "../../settings-conversations-macros/use-macro-action-options";
import { useTeamRuntime } from "../../../team/runtime";
import type { useReplyFollowUps } from "../use-reply-follow-ups";
import { FollowUpEditor } from "./follow-up-editor";

export interface ReplyFollowUpsProps {
  followUps: ReturnType<typeof useReplyFollowUps>;
  busy: boolean;
}

export function ReplyFollowUps({ followUps, busy }: ReplyFollowUpsProps) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const { config, actions, editing, setEditing, setOverride, defaultName } =
    followUps;
  const options = useMacroActionOptions(workspaceId, [{ actions }]);
  return (
    <>
      {followUps.loading ? (
        <p role="status" className="text-xs text-muted-foreground">
          {t("support-ops.followUps.loading")}
        </p>
      ) : null}
      {followUps.problem ? (
        <div role="status" className="flex items-center gap-2 px-1 text-xs">
          {config
            ? t("support-ops.followUps.stale")
            : t("support-ops.followUps.unavailable")}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void followUps.retry()}
          >
            {t("support-ops.followUps.retry")}
          </Button>
        </div>
      ) : null}
      {actions.length ? (
        <div className="flex items-center gap-2 px-1 py-1 text-xs">
          <span className="shrink-0 text-muted-foreground">
            {t("support-ops.followUps.label")}
          </span>
          <MacroActionChips actions={actions} options={options} />
          <IconButton
            size="icon-xs"
            label={t("support-ops.followUps.edit")}
            disabled={busy || !config}
            onClick={() => setEditing(true)}
          >
            <Pencil aria-hidden />
          </IconButton>
          <IconButton
            size="icon-xs"
            label={t("support-ops.followUps.skip")}
            disabled={busy}
            onClick={() => setOverride([])}
          >
            <X aria-hidden />
          </IconButton>
        </div>
      ) : followUps.skipped ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {t("support-ops.followUps.skipped")}
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => setOverride(null)}
          >
            {t("support-ops.followUps.restore")}
          </Button>
        </div>
      ) : null}
      {editing && config && (
        <FollowUpEditor
          config={config}
          actions={actions}
          initialName={defaultName}
          onClose={() => setEditing(false)}
          onUse={(next) => {
            setOverride(next);
            setEditing(false);
          }}
        />
      )}
    </>
  );
}
