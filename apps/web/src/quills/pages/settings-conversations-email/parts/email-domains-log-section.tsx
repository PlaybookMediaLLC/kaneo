import { Globe, Inbox } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetEmailChannelConfigResponse } from "../../../api/team/get-email-channel-config";
import type { ListRecentEmailLogResponse } from "../../../api/team/list-recent-email-log";
import { shortDate } from "../../../core/short-date";
import {
  SettingsCard,
  SettingsEmpty,
  SettingsRow,
  SettingsSection,
  StatusBadge,
} from "../../../ui/upstream";
import { DomainRows } from "./domain-rows";

export interface EmailDomainsLogSectionProps {
  workspaceId: string;
  domains: GetEmailChannelConfigResponse["domains"];
  log?: ListRecentEmailLogResponse;
}

/** Verified sending domains and recent email delivery log sections for Settings > Email. */
export function EmailDomainsLogSection({
  workspaceId,
  domains,
  log,
}: EmailDomainsLogSectionProps) {
  const { t, i18n } = useTranslation("quills");
  return (
    <>
      <SettingsSection title={t("settings-conversations.email.domains")}>
        <SettingsCard>
          {domains.length ? (
            domains.map((domain) => (
              <DomainRows
                key={domain.id}
                workspaceId={workspaceId}
                domain={domain}
              />
            ))
          ) : (
            <SettingsEmpty
              icon={<Globe />}
              title={t("settings-conversations.email.noDomains")}
              description={t("settings-conversations.email.noDomainsText")}
            />
          )}
        </SettingsCard>
      </SettingsSection>
      <SettingsSection title={t("settings-conversations.email.log")}>
        <SettingsCard>
          {log?.items.length ? (
            log.items.map((entry) => (
              <SettingsRow
                key={entry.id}
                title={entry.subject ?? entry.address}
                description={`${entry.address} · ${shortDate(entry.createdAt, i18n.language)}`}
                badge={<StatusBadge tone="neutral">{entry.status}</StatusBadge>}
              />
            ))
          ) : (
            <SettingsEmpty
              icon={<Inbox />}
              title={t("settings-conversations.email.noLog")}
              description={t("settings-conversations.email.noLogText")}
            />
          )}
        </SettingsCard>
      </SettingsSection>
    </>
  );
}
