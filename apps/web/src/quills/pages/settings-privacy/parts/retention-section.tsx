import { useRetentionSection } from "../use-retention-section";
import { channelLabels } from "../retention-labels";
import { RetentionPolicyFields } from "./retention-policy-fields";

import { Download, Trash2 } from "lucide-react";

import {
  Button,
  SettingsCard,
  SettingsNote,
  SettingsRow,
  SettingsSection,
} from "../../../ui/upstream";

export interface RetentionSectionProps {
  workspaceId: string;
  locked: boolean;
}

/**
 * Settings › Privacy: per-channel retention schedules and compliance receipts log (#329).
 */
export function RetentionSection({
  workspaceId,
  locked,
}: RetentionSectionProps) {
  const state = useRetentionSection({ workspaceId, locked });
  const {
    t,
    expanded,
    setExpanded,
    policies,
    requests,
    removePolicy,
    handleDownload,
  } = state;

  if (locked) return null;

  if (!expanded) {
    return (
      <SettingsSection title={t("settings-product.privacy.retentionTitle")}>
        <SettingsCard>
          <SettingsRow
            title={t("settings-product.privacy.retentionTitle")}
            description={t("settings-product.privacy.retentionNote")}
          >
            <Button
              size="sm"
              variant="outline"
              onClick={() => setExpanded(true)}
            >
              {t("settings-product.privacy.manageRetention")}
            </Button>
          </SettingsRow>
        </SettingsCard>
      </SettingsSection>
    );
  }

  return (
    <>
      <SettingsSection title={t("settings-product.privacy.retentionTitle")}>
        <SettingsCard>
          <RetentionPolicyFields state={state} />
          {(policies.data?.items ?? []).map((policy) => (
            <SettingsRow
              key={policy.id}
              title={t(channelLabels[policy.channel])}
              description={t("settings-product.privacy.policySummary", {
                action: t(
                  policy.action === "delete"
                    ? "settings-product.privacy.actions.delete"
                    : "settings-product.privacy.actions.anonymize",
                ),
                closed: policy.closedAfterDays ?? "∞",
                spam: policy.spamAfterDays ?? "∞",
                aiLogs: policy.aiLogsAfterDays ?? "∞",
              })}
            >
              <Button
                size="sm"
                variant="ghost"
                disabled={removePolicy.isPending}
                onClick={() => void removePolicy.mutateAsync(policy.id)}
                aria-label={t("settings-product.privacy.removePolicy")}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </SettingsRow>
          ))}
        </SettingsCard>
        <SettingsNote>
          {t("settings-product.privacy.retentionNote")}
        </SettingsNote>
      </SettingsSection>

      <SettingsSection title={t("settings-product.privacy.requestsTitle")}>
        <SettingsCard>
          {(requests.data?.items ?? []).length === 0 ? (
            <div className="px-4 py-4 text-sm text-muted-foreground">
              {t("settings-product.privacy.noRequests")}
            </div>
          ) : (
            (requests.data?.items ?? []).map((req) => (
              <SettingsRow
                key={req.id}
                title={t(
                  req.type === "access"
                    ? "settings-product.privacy.requestTypes.access"
                    : "settings-product.privacy.requestTypes.erasure",
                )}
                description={t("settings-product.privacy.requestMeta", {
                  status: req.status,
                  date: new Date(req.createdAt).toLocaleDateString(),
                  conversations: req.summary.conversations ?? 0,
                  files: req.summary.files ?? 0,
                })}
              >
                {req.type === "access" && req.status === "completed" ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void handleDownload(req.id)}
                  >
                    <Download className="me-1.5 size-3.5" aria-hidden="true" />
                    {t("settings-product.privacy.downloadExport")}
                  </Button>
                ) : null}
              </SettingsRow>
            ))
          )}
        </SettingsCard>
      </SettingsSection>
    </>
  );
}
