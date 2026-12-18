import { RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetEmailChannelConfigResponse } from "../../../api/team/get-email-channel-config";
import { useDeleteSendingDomain } from "../../../hooks/team/use-delete-sending-domain";
import { useRestartSendingDomainChecks } from "../../../hooks/team/use-restart-sending-domain-checks";
import { useTeamRuntime } from "../../../team/runtime";
import { CopyField } from "../../../ui/copy-field";
import {
  RowActionsMenu,
  SettingsRow,
  StatusBadge,
  toast,
  type StatusTone,
} from "../../../ui/upstream";

export interface DomainRowsProps {
  workspaceId: string;
  domain: GetEmailChannelConfigResponse["domains"][number];
  fromSetup?: boolean;
}

const tones: Record<string, StatusTone> = {
  verified: "success",
  pending: "warning",
  failed: "destructive",
};
const statusKeys: Record<string, string> = {
  verified: "settings-conversations.email.verified",
  pending: "settings-conversations.email.pending",
  failed: "settings-conversations.email.failedCheck",
};

const recordTone = (state?: string): StatusTone => {
  if (state === "found") return "success";
  if (state === "mismatch") return "destructive";
  return "warning";
};

/** A sending domain, its check state and, until it is verified, the DNS records to add. */
export function DomainRows({
  workspaceId,
  domain,
  fromSetup = false,
}: DomainRowsProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const restart = useRestartSendingDomainChecks(team.viewer);
  const remove = useDeleteSendingDomain(team.viewer);
  const param = { workspaceId, sendingDomainId: domain.id };
  const failed = (key: string) => () => toast.error(t(key));
  const detailParts: string[] = [];
  if (domain.sendsFromPlatform) {
    detailParts.push(t("settings-conversations.email.platformFallback"));
  }
  if (domain.failureReason === "claimed_elsewhere") {
    detailParts.push(t("settings-conversations.email.claimedElsewhere"));
  } else if (domain.failureReason === "dkim_selector_required") {
    detailParts.push(t("settings-conversations.email.dkimSelectorRequired"));
  }
  return (
    <>
      <SettingsRow
        title={<span className="font-mono">{domain.domain}</span>}
        description={detailParts.length ? detailParts.join(" · ") : undefined}
        badge={
          <StatusBadge tone={tones[domain.status] ?? "neutral"}>
            {t(statusKeys[domain.status] ?? domain.status)}
          </StatusBadge>
        }
      >
        {team.permissions.manageSettings ? (
          <RowActionsMenu
            label={t("settings-conversations.email.actions", {
              name: domain.domain,
            })}
            actions={[
              {
                id: "check",
                label: t("settings-conversations.email.check"),
                icon: RefreshCw,
                onSelect: () =>
                  restart.mutate(
                    { param },
                    {
                      onSuccess: () => {
                        if (fromSetup)
                          toast.success(
                            t("team.setup.toasts.domainCheckQueued"),
                          );
                      },
                      onError: failed("settings-conversations.email.failed"),
                    },
                  ),
              },
              {
                id: "remove",
                label: t("settings-conversations.email.removeDomain"),
                icon: Trash2,
                destructive: true,
                // The API refuses a domain that a sending address still uses.
                onSelect: () =>
                  remove.mutate(
                    { param },
                    {
                      onError: failed(
                        "settings-conversations.email.domainInUse",
                      ),
                    },
                  ),
              },
            ]}
          />
        ) : null}
      </SettingsRow>
      {domain.status === "verified"
        ? null
        : domain.dnsRecords.map((record) => {
            const hint =
              record.check?.reason === "doubled-name"
                ? `${record.purpose} · ${t("settings-conversations.email.doubledNameHint")}`
                : record.purpose;
            return (
              <SettingsRow
                key={`${record.type}:${record.host}:${record.value}`}
                className="ps-8"
                title={
                  <span className="font-mono text-xs">
                    {record.type} {record.host}
                  </span>
                }
                description={hint}
                badge={
                  record.check ? (
                    <StatusBadge tone={recordTone(record.check.state)}>
                      {t(
                        record.check.state === "found"
                          ? "settings-conversations.email.recordFound"
                          : record.check.state === "mismatch"
                            ? "settings-conversations.email.recordMismatch"
                            : "settings-conversations.email.recordMissing",
                      )}
                    </StatusBadge>
                  ) : undefined
                }
              >
                <CopyField
                  label={t("settings-conversations.email.recordValue", {
                    type: record.type,
                  })}
                  value={record.value}
                />
              </SettingsRow>
            );
          })}
    </>
  );
}
