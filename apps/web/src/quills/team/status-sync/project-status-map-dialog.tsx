import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { GetProjectStatusMapResponse } from "../../api/team/get-project-status-map";
import { useGetProjectStatusMap } from "../../hooks/team/use-get-project-status-map";
import { useListStatuses } from "../../hooks/team/use-list-statuses";
import { useListTicketStatuses } from "../../hooks/team/use-list-ticket-statuses";
import { usePutProjectStatusMap } from "../../hooks/team/use-put-project-status-map";
import { PortalForm } from "../../ui/portal-form";
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  Field,
  FieldLabel,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  useGetColumns,
  useGetProjects,
} from "../../ui/upstream";
import { useTeamRuntime } from "../runtime";
import { TeamStateView } from "../team-state-view";
import {
  ProjectStatusMapTable,
  type StatusMapRowValue,
} from "./project-status-map-table";

export interface ProjectStatusMapDialogProps {
  workspaceId: string;
  onClose: () => void;
}

const formSchema = z.object({
  rows: z.array(
    z.object({
      columnId: z.string(),
      columnName: z.string(),
      postStatusId: z.string(),
      ticketStatusId: z.string(),
      syncDirection: z.enum([
        "task_to_quills",
        "quills_to_task",
        "both",
        "none",
      ]),
      multiTaskPolicy: z.enum(["all_final", "any_final"]),
      reopenOnRegress: z.boolean(),
    }),
  ),
});

type FormValues = z.infer<typeof formSchema>;

function buildStatusMapRows(
  columns: readonly { id: string; name: string }[],
  mappings: GetProjectStatusMapResponse["mappings"],
): StatusMapRowValue[] {
  const byCol = new Map(mappings.map((m) => [m.columnId, m]));
  return columns.map((col) => {
    const m = byCol.get(col.id);
    return {
      columnId: col.id,
      columnName: col.name,
      postStatusId: m?.postStatusId ?? "",
      ticketStatusId: m?.ticketStatusId ?? "",
      syncDirection: m?.syncDirection ?? "task_to_quills",
      multiTaskPolicy: m?.multiTaskPolicy ?? "all_final",
      reopenOnRegress: m?.reopenOnRegress ?? true,
    };
  });
}

function toMappingsPayload(rows: readonly StatusMapRowValue[]) {
  return rows.map((row) => ({
    columnId: row.columnId,
    postStatusId: row.postStatusId || null,
    ticketStatusId: row.ticketStatusId || null,
    syncDirection: row.syncDirection,
    multiTaskPolicy: row.multiTaskPolicy,
    reopenOnRegress: row.reopenOnRegress,
  }));
}

function useProjectStatusMapData(
  workspaceId: string,
  selectedProjectId: string,
) {
  const team = useTeamRuntime();
  const projects = useGetProjects({ workspaceId });
  const activeProjects = useMemo(
    () => (projects.data ?? []).filter((p) => !p.archivedAt),
    [projects.data],
  );
  const projectId = selectedProjectId || (activeProjects[0]?.id ?? "");
  const columns = useGetColumns(projectId);
  const statusMap = useGetProjectStatusMap(
    { param: { workspaceId, projectId } },
    team.viewer,
  );
  const postStatuses = useListStatuses(
    { param: { workspaceId }, query: {} },
    team.viewer,
  );
  const ticketStatuses = useListTicketStatuses(
    { param: { workspaceId } },
    team.viewer,
  );
  const saveMap = usePutProjectStatusMap(team.viewer);
  const projectLoading = projectId
    ? [columns.isLoading, statusMap.isLoading].some(Boolean)
    : false;
  const loading = [
    projects.isLoading,
    postStatuses.isLoading,
    ticketStatuses.isLoading,
    projectLoading,
  ].some(Boolean);
  // Kaneo's project and column queries fail with a plain Error; show them as a failed load.
  const problem =
    [statusMap.error, postStatuses.error, ticketStatuses.error].find(Boolean) ??
    (projects.error || columns.error ? { kind: "failed" as const } : null);
  const rows = useMemo(
    () =>
      buildStatusMapRows(columns.data ?? [], statusMap.data?.mappings ?? []),
    [columns.data, statusMap.data?.mappings],
  );
  return {
    team,
    activeProjects,
    projectId,
    postStatuses: postStatuses.data?.statuses ?? [],
    ticketStatuses: ticketStatuses.data?.items ?? [],
    saveMap,
    loading,
    problem,
    rows,
  };
}

/** Dialog allowing workspace admins to configure column-to-status sync per project. */
export function ProjectStatusMapDialog({
  workspaceId,
  onClose,
}: ProjectStatusMapDialogProps) {
  const { t } = useTranslation("quills");
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const data = useProjectStatusMapData(workspaceId, selectedProjectId);

  useEffect(() => {
    setSavedNotice(false);
  }, [data.projectId]);

  const stored = useMemo<FormValues>(() => ({ rows: data.rows }), [data.rows]);
  const projectItems = useMemo(
    () => data.activeProjects.map((p) => ({ value: p.id, label: p.name })),
    [data.activeProjects],
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="max-w-4xl gap-4 p-6">
        <DialogHeader className="p-0">
          <DialogTitle>{t("settings-product.statusSync.title")}</DialogTitle>
          <DialogDescription>
            {t("settings-product.statusSync.description")}
          </DialogDescription>
        </DialogHeader>
        <TeamStateView
          loading={data.loading}
          problem={data.problem}
          empty={!data.activeProjects.length}
          emptyDescription={t("settings-product.statusSync.noProjects")}
        >
          <Field>
            <FieldLabel>
              {t("settings-product.statusSync.projectLabel")}
            </FieldLabel>
            <Select
              value={data.projectId}
              items={projectItems}
              onValueChange={(v) => v && setSelectedProjectId(v)}
            >
              <SelectTrigger
                aria-label={t("settings-product.statusSync.projectLabel")}
                className="w-64"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {data.activeProjects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {savedNotice ? (
            <p role="status" className="text-sm text-foreground">
              {t("settings-product.statusSync.saved")}
            </p>
          ) : null}
          {stored.rows.length ? (
            <PortalForm<FormValues>
              key={data.projectId}
              schema={formSchema}
              defaultValues={stored}
              values={stored}
              submitKey="settings-product.statusSync.save"
              className="max-w-none"
              onSubmit={async (values) => {
                setSavedNotice(false);
                await data.saveMap.mutateAsync({
                  param: { workspaceId, projectId: data.projectId },
                  json: { mappings: toMappingsPayload(values.rows) },
                });
                setSavedNotice(true);
              }}
            >
              {(form) => (
                <ProjectStatusMapTable
                  rows={form.watch("rows")}
                  postStatuses={data.postStatuses}
                  ticketStatuses={data.ticketStatuses}
                  disabled={!data.team.permissions.manageSettings}
                  onChangeRow={(index, patch) => {
                    const next = form
                      .watch("rows")
                      .map((r, i) => (i === index ? { ...r, ...patch } : r));
                    form.setValue("rows", next, { shouldDirty: true });
                  }}
                />
              )}
            </PortalForm>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t("settings-product.statusSync.noColumns")}
            </p>
          )}
        </TeamStateView>
      </DialogPopup>
    </Dialog>
  );
}
