import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { getConnectorQuery } from "../../api/team/get-connector";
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

function toSaveProblem(error: unknown): PortalProblem {
  const problem = error as Partial<PortalProblem> | null;
  if (problem?.detail) {
    return {
      kind: "invalid",
      issues: [{ path: "root", message: problem.detail }],
    };
  }
  return problem?.kind ? (problem as PortalProblem) : { kind: "failed" };
}

function resolveActiveConnectorId(
  items: readonly ConnectorSummaryItem[],
  selectedId: string | null,
  deletingId: string | null,
) {
  if (selectedId && selectedId !== deletingId) return selectedId;
  const fallback = items.find((item) => item.id !== deletingId);
  return fallback?.id ?? "";
}

function useConnectorDialogState(
  workspaceId: string,
  viewer: Viewer,
  mut: ReturnType<typeof useConnectorMutations>,
  editingConnector: GetConnectorResponse | null,
  onSaved: (id: string) => void,
) {
  const { t } = useTranslation("quills");
  const queryClient = useQueryClient();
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
      return toSaveProblem(error);
    }
  };

  const handleDelete = async (
    onStartDelete: (id: string) => void,
    onFinishDelete: () => void,
  ) => {
    if (!toDelete) return;
    const targetId = toDelete.id;
    onStartDelete(targetId);
    const { queryKey } = getConnectorQuery(
      { param: { workspaceId, connectorId: targetId } },
      viewer,
    );
    await queryClient.cancelQueries({ queryKey });
    queryClient.removeQueries({ queryKey });
    try {
      await mut.remove.mutateAsync({
        param: { workspaceId, connectorId: targetId },
      });
      toast.success(t("ai-studio.connectors.deleted"));
      setToDelete(null);
    } catch {
      toast.error(t("ai-studio.common.deleteFailed"));
    } finally {
      onFinishDelete();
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
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const items = listQuery.data?.items ?? [];
  const activeId = resolveActiveConnectorId(items, selectedId, deletingId);
  const detailQuery = useGetConnector(
    { param: { workspaceId, connectorId: deletingId ? "" : activeId } },
    viewer,
  );
  const editId = editingId === deletingId ? "" : (editingId ?? "");
  const editQuery = useGetConnector(
    { param: { workspaceId, connectorId: editId } },
    viewer,
  );
  const editingConnector = editingId ? (editQuery.data ?? null) : null;
  const mut = useConnectorMutations(workspaceId, viewer);
  const side = useConnectorSideActions(workspaceId, mut);
  const dlg = useConnectorDialogState(
    workspaceId,
    viewer,
    mut,
    editingConnector,
    setSelectedId,
  );
  const openEditor = (id: string | null) => {
    setEditingId(id);
    dlg.setDialogOpen(true);
  };
  const startDelete = (id: string) => {
    setDeletingId(id);
    if (selectedId === id || activeId === id) {
      setSelectedId(items.find((item) => item.id !== id)?.id ?? null);
    }
    if (editingId === id) setEditingId(null);
  };
  return {
    listQuery,
    detailQuery,
    editingConnector,
    activeId,
    setSelectedId,
    ...dlg,
    ...side,
    saving: mut.create.isPending || mut.update.isPending,
    deleting: mut.remove.isPending,
    openCreate: () => openEditor(null),
    openEdit: openEditor,
    handleSavePolicies: (policies: ToolPoliciesPayload) =>
      side.handleSavePolicies(activeId, policies),
    handleDelete: () =>
      dlg.handleDelete(startDelete, () => setDeletingId(null)),
  };
}
