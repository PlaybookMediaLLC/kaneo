import { useTranslation } from "react-i18next";
import type { GetPublicStatusPageResponse } from "../../../api/status/get-public-status-page";
import type { GetPublicStatusUptimeResponse } from "../../../api/status/get-public-status-uptime";
import type { ListPublicStatusHistoryResponse } from "../../../api/status/list-public-status-history";
import { portalHref } from "../../../core/portal-href";
import type { Viewer } from "../../../core/types";
import { Button, Card, cn } from "../../../ui/upstream";
import { ComponentGroupSection } from "./component-group-section";
import { StatusSubscribeDialog } from "./status-subscribe-dialog";

export interface StatusContentProps {
  workspaceId: string;
  viewer?: Viewer;
  page: GetPublicStatusPageResponse;
  uptime: GetPublicStatusUptimeResponse | undefined;
  incidents: ListPublicStatusHistoryResponse["items"];
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
}

export function StatusContent(props: StatusContentProps) {
  const { t } = useTranslation("quills");
  const statusLabels = {
    operational: t("status.status.operational"),
    under_maintenance: t("status.status.under_maintenance"),
    degraded_performance: t("status.status.degraded_performance"),
    partial_outage: t("status.status.partial_outage"),
    major_outage: t("status.status.major_outage"),
  };
  const allComponents = [
    ...props.page.groups.flatMap((group) => group.components),
    ...props.page.ungroupedComponents,
  ];
  const uptimeSeries = props.uptime?.series ?? props.page.uptime;
  const incidentLink = (id: string) =>
    portalHref(props.workspaceId, `status/incidents/${id}`);

  const section = "gap-3 p-6 text-sm";
  const heading = "text-base font-semibold";
  const incidentList = (
    items: ReadonlyArray<{ id: string; title: string }>,
  ) => (
    <ul className="grid gap-2">
      {items.map((incident) => (
        <li key={incident.id}>
          <a
            className="underline-offset-4 hover:underline"
            href={incidentLink(incident.id)}
          >
            {incident.title}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="portal-status grid max-w-4xl gap-6">
      <Card
        render={<section aria-labelledby="status-overview" />}
        className={cn(section, "portal-status-overview gap-4 bg-muted")}
        data-status={props.page.topLevelStatus}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="status-overview"
            className="flex items-center gap-2 text-xl font-semibold"
          >
            <span
              aria-hidden="true"
              className={cn(
                "size-2.5 rounded-full",
                props.page.topLevelStatus === "operational"
                  ? "bg-success"
                  : "bg-warning",
              )}
            />
            {statusLabels[props.page.topLevelStatus]}
          </h2>
          <StatusSubscribeDialog
            workspaceId={props.workspaceId}
            viewer={props.viewer ?? { kind: "anonymous" }}
            components={allComponents}
          />
        </div>
        {props.page.pageDescription ? (
          <p className="text-muted-foreground">{props.page.pageDescription}</p>
        ) : null}
      </Card>

      <ComponentGroupSection
        groups={props.page.groups}
        ungroupedComponents={props.page.ungroupedComponents}
        uptimeSeries={uptimeSeries}
      />

      <Card
        render={<section aria-labelledby="status-active" />}
        className={section}
      >
        <h2 id="status-active" className={heading}>
          {t("status.active")}
        </h2>
        {props.page.activeIncidents.length ? (
          incidentList(props.page.activeIncidents)
        ) : (
          <p>{t("status.noActive")}</p>
        )}
      </Card>

      {props.page.upcomingMaintenance.length ? (
        <Card
          render={<section aria-labelledby="status-maintenance" />}
          className={section}
        >
          <h2 id="status-maintenance" className={heading}>
            {t("status.maintenance")}
          </h2>
          {incidentList(props.page.upcomingMaintenance)}
        </Card>
      ) : null}

      <Card
        render={<section aria-labelledby="status-history" />}
        className={section}
      >
        <h2 id="status-history" className={heading}>
          {t("status.history")}
        </h2>
        {props.incidents.length ? (
          incidentList(props.incidents)
        ) : (
          <p>{t("status.noHistory")}</p>
        )}
        {props.hasMore ? (
          <Button
            className="self-start"
            onClick={props.onLoadMore}
            disabled={props.loadingMore}
          >
            {t("status.loadMore")}
          </Button>
        ) : null}
      </Card>
    </div>
  );
}
