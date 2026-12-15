import { Inbox } from "lucide-react";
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
import { DomainsSection } from "./domains-section";

export interface EmailDomainsLogSectionProps {
  workspaceId: string;
  domains: GetEmailChannelConfigResponse["domains"];
  log?: ListRecentEmailLogResponse;
  fromSetup?: boolean;
}

/** Verified sending domains and recent email delivery log sections for Settings > Email. */
export function EmailDomainsLogSection({
  workspaceId,
  domains,
  log,
  fromSetup = false,
}: EmailDomainsLogSectionProps) {
  const { t, i18n } = useTranslation("quills");
  return (
    <>
      <div id="domains" className="scroll-mt-4">
        <DomainsSection
          workspaceId={workspaceId}
          domains={domains}
          fromSetup={fromSetup}
        />
      </div>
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
