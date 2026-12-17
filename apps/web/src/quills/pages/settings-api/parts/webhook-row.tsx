import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { Button } from "../../../ui/upstream";
import type { ListWebhooksResponse } from "../../../api/team/list-webhooks";
import type { useWebhookManagement } from "../use-webhook-management";
import { WebhookDeliveriesPanel } from "./webhook-deliveries-panel";
export interface WebhookRowProps {
  hook: ListWebhooksResponse["webhooks"][number];
  state: ReturnType<typeof useWebhookManagement>;
}
export function WebhookRow({ hook, state }: WebhookRowProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  return (
    <div className="space-y-2 p-4 text-sm">
      <p className="truncate font-mono text-xs">{hook.url}</p>
      <div className="flex flex-wrap items-center gap-2">
        <span>
          {hook.status === "active" ? t("hooks.active") : t("hooks.paused")}
        </span>
        <span className="text-muted-foreground">
          {t("hooks.count", { count: hook.events.length })}{" "}
          {hook.lastTriggeredAt
            ? new Date(hook.lastTriggeredAt).toLocaleString(i18n.language)
            : t("hooks.never")}
        </span>
        {hook.lastError && (
          <span className="text-destructive">{hook.lastError}</span>
        )}
      </div>
      <div className="flex flex-wrap gap-1">
        <Button
          size="sm"
          variant="outline"
          disabled={state.busy}
          onClick={() => state.edit(hook.id)}
        >
          {t("hooks.edit")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={state.busy}
          onClick={() => state.pause(hook)}
        >
          {hook.status === "active" ? t("hooks.pause") : t("hooks.resume")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={state.busy}
          onClick={() => state.setConfirm({ kind: "rotate", hook })}
        >
          {t("hooks.rotate")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={state.busy}
          onClick={() => state.setConfirm({ kind: "delete", hook })}
        >
          {t("hooks.delete")}
        </Button>
      </div>
      <WebhookDeliveriesPanel workspaceId={workspaceId} webhookId={hook.id} />
    </div>
  );
}
