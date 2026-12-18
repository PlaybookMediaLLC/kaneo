import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import type { GetSetupStateResponse } from "../../../api/team/get-setup-state";
import { teamHref } from "../../../team/team-href";
import { useTeamRuntime } from "../../../team/runtime";

export interface HealthProps {
  data?: FetchAdminOverviewResponse;
  setup?: GetSetupStateResponse;
}

export function Health({ data, setup }: HealthProps) {
  const { workspaceId, permissions } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const modules = setup?.modules;
  const items = [
    {
      show: modules?.supportInbox && permissions.manageSettings,
      name: t("team.desk.inbox"),
      connected: setup?.readiness.inboundEmailConnected,
      status: t(
        setup?.readiness.inboundEmailConnected
          ? "team.desk.connected"
          : "team.desk.off",
      ),
      path: "/settings/conversations/email",
    },
    {
      show: modules?.supportInbox && permissions.manageSettings,
      name: t("team.desk.domain"),
      connected: setup?.readiness.sendingDomainVerified,
      status: t(
        setup?.readiness.sendingDomainVerified
          ? "team.desk.verified"
          : "team.desk.unverified",
      ),
      path: "/settings/conversations/email",
    },
    {
      show: modules?.statusPage && data,
      name: t("team.desk.incidents"),
      status: data?.status.openIncidentCount,
      path: "/status-page",
    },
    {
      show: modules?.helpCenter && data,
      name: t("team.desk.articles"),
      status: data?.helpCenter.draftCount,
      path: "/help-center",
    },
  ].filter((item) => item.show);
  if (!items.length) return null;
  return (
    <section className="min-w-0">
      <h2 className="border-b pb-2.5 text-base font-semibold">
        {t("team.desk.health")}
      </h2>
      {items.map((item) => (
        <Link
          className="desk-row flex min-h-11 min-w-0 items-center gap-3 border-b border-border/60 py-2.5 text-sm last:border-0 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring justify-between"
          key={item.name}
          to={teamHref(workspaceId, item.path)}
        >
          {item.name}
          <span
            className="text-xs text-muted-foreground"
            data-connected={item.connected}
          >
            {item.status}
          </span>
        </Link>
      ))}
    </section>
  );
}
