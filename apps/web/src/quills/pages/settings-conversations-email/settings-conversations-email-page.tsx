import type { GetEmailAutoAckResponse } from "../../api/team/get-email-auto-ack";
import { useGetEmailAutoAck } from "../../hooks/team/use-get-email-auto-ack";
import { AutoAckSection } from "./parts/auto-ack-section";
import { useLocation } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { GetEmailChannelConfigResponse } from "../../api/team/get-email-channel-config";
import type { GetEmailChannelStatusResponse } from "../../api/team/get-email-channel-status";
import type { ListOffboardingMailboxesResponse } from "../../api/team/list-offboarding-mailboxes";
import type { ListRecentEmailLogResponse } from "../../api/team/list-recent-email-log";
import { useGetEmailChannelConfig } from "../../hooks/team/use-get-email-channel-config";
import { useGetEmailChannelStatus } from "../../hooks/team/use-get-email-channel-status";
import { useListMailboxes } from "../../hooks/team/use-list-mailboxes";
import { useListOffboardingMailboxes } from "../../hooks/team/use-list-offboarding-mailboxes";
import { useListRecentEmailLog } from "../../hooks/team/use-list-recent-email-log";
import { useTeamRuntime } from "../../team/runtime";
import { TeamStateView } from "../../team/team-state-view";
import { PageFrame } from "../../ui/page-frame";
import {
  SettingsCard,
  SettingsPage,
  SettingsRow,
  SettingsSection,
  StatusBadge,
} from "../../ui/upstream";
import { ConnectedMailboxesSection } from "./parts/connected-mailboxes-section";
import { EmailDomainsLogSection } from "./parts/email-domains-log-section";
import { InboundSection } from "./parts/inbound-section";
import { OffboardingMailboxesSection } from "./parts/offboarding-mailboxes-section";
import { SendingSection } from "./parts/sending-section";

export interface SettingsConversationsEmailPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

function renderChannelOverview(
  t: (k: string) => string,
  status?: GetEmailChannelStatusResponse,
) {
  return (
    <SettingsSection title={t("settings-conversations.email.channel")}>
      <SettingsCard>
        <SettingsRow
          title={t("settings-conversations.email.provider")}
          description={t("settings-conversations.email.providerText")}
        >
          <span className="text-sm text-muted-foreground">
            {status?.provider ?? t("settings-conversations.email.none")}
          </span>
        </SettingsRow>
        <SettingsRow
          title={t("settings-conversations.email.from")}
          description={status?.fromAddress ?? undefined}
        >
          <StatusBadge tone={status?.inboundConfigured ? "success" : "neutral"}>
            {t(
              status?.inboundConfigured
                ? "settings-conversations.email.receiving"
                : "settings-conversations.email.notReceiving",
            )}
          </StatusBadge>
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}

function renderAdminEmailSections(opts: {
  workspaceId: string;
  fromSetup: boolean;
  t: (k: string) => string;
  status?: GetEmailChannelStatusResponse;
  config?: GetEmailChannelConfigResponse;
  log?: ListRecentEmailLogResponse;
  autoAck?: GetEmailAutoAckResponse;
  offboarding?: ListOffboardingMailboxesResponse;
}) {
  const { workspaceId, fromSetup, t, status, config, log, offboarding } = opts;
  return (
    <>
      <OffboardingMailboxesSection
        workspaceId={workspaceId}
        items={offboarding?.items ?? []}
      />
      {renderChannelOverview(t, status)}
      <div id="inbound" className="scroll-mt-4">
        <InboundSection
          workspaceId={workspaceId}
          route={config?.inboundRoute ?? null}
          fromSetup={fromSetup}
        />
      </div>
      {opts.autoAck && (
        <AutoAckSection
          key={workspaceId}
          workspaceId={workspaceId}
          settings={opts.autoAck}
        />
      )}
      <SendingSection
        workspaceId={workspaceId}
        addresses={config?.sendingAddresses ?? []}
      />
      <EmailDomainsLogSection
        workspaceId={workspaceId}
        domains={config?.domains ?? []}
        log={log}
        fromSetup={fromSetup}
      />
    </>
  );
}

/** Settings › Email (settings spec B12): connected mailboxes, admin channel, domains, and log. */
export function SettingsConversationsEmailPage({
  workspaceId,
  search,
}: SettingsConversationsEmailPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const routerHash = useLocation({ select: (l) => l.hash });
  const manage = team.permissions.manageSettings;
  const fromSetup = search.from === "setup";
  const adminInput = { param: { workspaceId: manage ? workspaceId : "" } };
  const status = useGetEmailChannelStatus(adminInput, team.viewer);
  const config = useGetEmailChannelConfig(adminInput, team.viewer);
  const log = useListRecentEmailLog(adminInput, team.viewer);
  const mailboxes = useListMailboxes({ param: { workspaceId } }, team.viewer);
  const offboarding = useListOffboardingMailboxes(adminInput, team.viewer);
  const autoAck = useGetEmailAutoAck(adminInput, team.viewer);
  const queries = manage
    ? [status, config, log, mailboxes, offboarding, autoAck]
    : [mailboxes];
  const ready = !queries.some((query) => query.isPending);
  const scrolledRef = useRef<string | null>(null);
  const hashTarget = (routerHash || window.location.hash).replace(/^#/, "");

  useEffect(() => {
    if (
      hashTarget !== "inbound" &&
      hashTarget !== "domains" &&
      hashTarget !== "auto-ack"
    ) {
      scrolledRef.current = null;
      return;
    }
    if (!ready) return;
    const key = `${workspaceId}:${hashTarget}`;
    if (scrolledRef.current === key) return;
    scrolledRef.current = key;
    document.getElementById(hashTarget)?.scrollIntoView?.();
  }, [ready, workspaceId, hashTarget]);

  return (
    <PageFrame
      titleKey="settings-conversations.email.title"
      variant="app"
      landmark={false}
    >
      <SettingsPage
        title={t("settings-conversations.email.title")}
        description={t("settings-conversations.email.description")}
      >
        <TeamStateView
          loading={!ready}
          onRetry={() => {
            void Promise.all(queries.map((q) => q.refetch()));
          }}
          problem={queries.find((query) => query.error)?.error}
        >
          <ConnectedMailboxesSection
            workspaceId={workspaceId}
            mailboxes={mailboxes.data?.items ?? []}
            personalOnly={!manage}
          />
          {manage
            ? renderAdminEmailSections({
                workspaceId,
                fromSetup,
                t,
                status: status.data,
                config: config.data,
                log: log.data,
                offboarding: offboarding.data,
                autoAck: autoAck.data,
              })
            : null}
        </TeamStateView>
      </SettingsPage>
    </PageFrame>
  );
}
