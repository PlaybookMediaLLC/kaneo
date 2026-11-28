import { useState } from "react";
import { useTranslation } from "react-i18next";
import { apiOrigin } from "../../../core/api-origin";
import { Button, SettingsCard, SettingsSection } from "../../../ui/upstream";
import { WebhookDeliveriesPanel } from "./webhook-deliveries-panel";
export interface WebhookDeliveriesSectionProps {
  workspaceId: string;
  disabled?: boolean;
}
interface WebhookRow {
  id: string;
  url: string;
  status: "active" | "disabled";
  failureCount: number;
}

export function WebhookDeliveriesSection({
  workspaceId,
  disabled,
}: WebhookDeliveriesSectionProps) {
  const { t } = useTranslation("quills");
  const [webhooks, setWebhooks] = useState<WebhookRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWebhooks = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/webhooks`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { webhooks?: WebhookRow[] };
      setWebhooks(data.webhooks ?? []);
    } catch {
      setError(t("core.problem.failed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SettingsSection
      title={t("settings-connections.api.webhooks.title")}
      description={t("settings-connections.api.webhooks.text")}
    >
      <SettingsCard>
        <div className="space-y-3 p-4">
          {error ? (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          ) : null}
          {webhooks === null ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled || busy}
              onClick={() => void loadWebhooks()}
            >
              {t("settings-connections.api.webhooks.load")}
            </Button>
          ) : webhooks.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("settings-connections.api.webhooks.empty")}
            </p>
          ) : (
            <div className="space-y-3">
              {webhooks.map((hook) => (
                <div key={hook.id} className="space-y-2">
                  <p className="truncate font-mono text-xs text-foreground">
                    {hook.url}
                  </p>
                  <WebhookDeliveriesPanel
                    workspaceId={workspaceId}
                    webhookId={hook.id}
                    disabled={disabled}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </SettingsCard>
    </SettingsSection>
  );
}
