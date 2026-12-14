import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem, Viewer } from "../../core/types";
import { useCreateConnector } from "../../hooks/team/use-create-connector";
import { useDeleteConnector } from "../../hooks/team/use-delete-connector";
import { useGetConnector } from "../../hooks/team/use-get-connector";
import { useListConnectors } from "../../hooks/team/use-list-connectors";
import { useRefreshConnector } from "../../hooks/team/use-refresh-connector";
import { useStartConnectorOAuth } from "../../hooks/team/use-start-connector-oauth";
import { useUpdateConnector } from "../../hooks/team/use-update-connector";
import { toast } from "../../ui/upstream";
import type {
  ConnectorFormValues,
  ConnectorSummaryItem,
  GetConnectorResponse,
  ToolPoliciesPayload,
} from "./connector.type";

const problemDetail = (error: unknown, fallback: string) =>
  (error as Partial<PortalProblem> | null)?.detail || fallback;

function useConnectorMutations(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const create = useCreateConnector(viewer);
  const update = useUpdateConnector(viewer);
  const remove = useDeleteConnector(viewer);
  const refresh = useRefreshConnector(viewer);
  const startOAuth = useStartConnectorOAuth(viewer);

  const saveForm = async (
    editing: GetConnectorResponse | null,
    values: ConnectorFormValues,
  ) => {
    if (editing) {
      await update.mutateAsync({
        param: { workspaceId, connectorId: editing.id },
        json: {
          name: values.name,
          url: values.url,
          authMode: values.authMode,
          ...(values.bearerToken ? { bearerToken: values.bearerToken } : {}),
          ...(values.clearBearerToken ? { clearBearerToken: true } : {}),
          enabled: values.enabled,
          assignments: values.assignments,
        },
      });
      toast.success(t("ai-studio.connectors.updated"));
      return editing.id;
    }
    const created = await create.mutateAsync({
      param: { workspaceId },
      json: {
        name: values.name,
        url: values.url,
        authMode: values.authMode,
        ...(values.authMode === "bearer" && values.bearerToken
          ? { bearerToken: values.bearerToken }
          : {}),
        assignments: values.assignments,
      },
    });
    toast.success(t("ai-studio.connectors.created"));
    return created.id;
  };

  return { create, update, remove, refresh, startOAuth, saveForm };
}

function useConnectorSideActions(
  workspaceId: string,
  mut: ReturnType<typeof useConnectorMutations>,
) {
  const { t } = useTranslation("quills");
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [oauthId, setOauthId] = useState<string | null>(null);

  const handleRefresh = async (connectorId: string) => {
    setRefreshingId(connectorId);
    try {
      await mut.refresh.mutateAsync({ param: { workspaceId, connectorId } });
      toast.success(t("ai-studio.connectors.refreshed"));
    } catch (error) {
      toast.error(problemDetail(error, t("ai-studio.common.saveFailed")));
    } finally {
      setRefreshingId(null);
    }
  };

  const handleStartOAuth = async (connectorId: string) => {
    setOauthId(connectorId);
    try {
      const { authorizationUrl } = await mut.startOAuth.mutateAsync({
        param: { workspaceId, connectorId },
      });
      window.location.assign(authorizationUrl);
    } catch (error) {
      toast.error(problemDetail(error, t("ai-studio.connectors.oauthError")));
    } finally {
      setOauthId(null);
    }
  };

  const handleSavePolicies = async (
    connectorId: string,
    toolPolicies: ToolPoliciesPayload,
  ) => {
    if (!connectorId) return;
    try {
      await mut.update.mutateAsync({
        param: { workspaceId, connectorId },
        json: { toolPolicies },
      });
      toast.success(t("ai-studio.connectors.policiesSaved"));
    } catch (error) {
      toast.error(problemDetail(error, t("ai-studio.common.saveFailed")));
    }
  };

  return {
    refreshingId,
    oauthId,
    handleRefresh,
    handleStartOAuth,
    handleSavePolicies,
  };
}

function useConnectorDialogState(
  workspaceId: string,
  mut: ReturnType<typeof useConnectorMutations>,
  editingConnector: GetConnectorResponse | null,
  onSaved: (id: string) => void,
) {
  const { t } = useTranslation("quills");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [toDelete, setToDelete] = useState<ConnectorSummaryItem | null>(null);

  const handleSave = async (
    values: ConnectorFormValues,
  ): Promise<PortalProblem | void> => {
    try {
      const id = await mut.saveForm(editingConnector, values);
      onSaved(id);
      setDialogOpen(false);
    } catch (error) {
      const problem = error as Partial<PortalProblem> | null;
      if (problem?.detail) {
        return {
          kind: "invalid",
          issues: [{ path: "root", message: problem.detail }],
        };
      }
      if (problem?.kind) return problem as PortalProblem;
      return { kind: "failed" };
    }
  };

  const handleDelete = async (clearIfSelected: (id: string) => void) => {
    if (!toDelete) return;
    try {
      await mut.remove.mutateAsync({
        param: { workspaceId, connectorId: toDelete.id },
      });
      clearIfSelected(toDelete.id);
      toast.success(t("ai-studio.connectors.deleted"));
      setToDelete(null);
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
    }
  };

  return {
    dialogOpen,
    setDialogOpen,
    toDelete,
    setToDelete,
    handleSave,
    handleDelete,
  };
}

export function useConnectorsPage(workspaceId: string, viewer: Viewer) {
  const listQuery = useListConnectors({ param: { workspaceId } }, viewer);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const activeId = selectedId ?? listQuery.data?.items[0]?.id ?? "";
  const detailQuery = useGetConnector(
    { param: { workspaceId, connectorId: activeId } },
    viewer,
  );
  const editQuery = useGetConnector(
    { param: { workspaceId, connectorId: editingId ?? "" } },
    viewer,
  );
  const editingConnector = editingId ? (editQuery.data ?? null) : null;
  const mut = useConnectorMutations(workspaceId, viewer);
  const side = useConnectorSideActions(workspaceId, mut);
  const dlg = useConnectorDialogState(
    workspaceId,
    mut,
    editingConnector,
    setSelectedId,
  );

  const openEditor = (connectorId: string | null) => {
    setEditingId(connectorId);
    dlg.setDialogOpen(true);
  };

  return {
    listQuery,
    detailQuery,
    editingConnector,
    activeId,
    setSelectedId,
    dialogOpen: dlg.dialogOpen,
    setDialogOpen: dlg.setDialogOpen,
    toDelete: dlg.toDelete,
    setToDelete: dlg.setToDelete,
    refreshingId: side.refreshingId,
    oauthId: side.oauthId,
    saving: mut.create.isPending || mut.update.isPending,
    deleting: mut.remove.isPending,
    openCreate: () => openEditor(null),
    openEdit: (id: string) => openEditor(id),
    handleSave: dlg.handleSave,
    handleRefresh: side.handleRefresh,
    handleStartOAuth: side.handleStartOAuth,
    handleSavePolicies: (policies: ToolPoliciesPayload) =>
      side.handleSavePolicies(activeId, policies),
    handleDelete: () =>
      dlg.handleDelete((id) => {
        if (selectedId === id) setSelectedId(null);
      }),
  };
}
