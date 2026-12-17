import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import { useDeleteWebSource } from "../../hooks/team/use-delete-web-source";
import { useRefreshWebSource } from "../../hooks/team/use-refresh-web-source";
import { useSetWebSourceEnabled } from "../../hooks/team/use-set-web-source-enabled";
import { useDeleteAssistantDocument } from "../../hooks/team/use-delete-assistant-document";
import { useDeleteSnippet } from "../../hooks/team/use-delete-snippet";
import { useUpdateSnippet } from "../../hooks/team/use-update-snippet";
import type { Source } from "./source.type";

export function useSourceActions() {
  const { workspaceId, viewer } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const web = useDeleteWebSource(viewer);
  const file = useDeleteAssistantDocument(viewer);
  const snippet = useDeleteSnippet(viewer);
  const update = useUpdateSnippet(viewer);
  const toggleWeb = useSetWebSourceEnabled(viewer);
  const refresh = useRefreshWebSource(viewer);
  const onError = () => toast.error(t("ai-knowledge.problem"));
  function remove(source: Source, onSuccess: () => void) {
    const id = source.data.id;
    const options = { onError, onSuccess };
    switch (source.kind) {
      case "web":
        return web.mutate({ param: { workspaceId, webSourceId: id } }, options);
      case "file":
        return file.mutate({ param: { workspaceId, documentId: id } }, options);
      case "snippet":
        return snippet.mutate(
          { param: { workspaceId, snippetId: id } },
          options,
        );
    }
  }
  function toggle(source: Source, enabled: boolean) {
    if (source.kind === "web")
      toggleWeb.mutate(
        {
          param: { workspaceId, webSourceId: source.data.id },
          json: { enabled },
        },
        { onError },
      );
    if (source.kind === "snippet")
      update.mutate(
        {
          param: { workspaceId, snippetId: source.data.id },
          json: { enabled },
        },
        { onError },
      );
  }
  return {
    remove,
    toggle,
    refresh: (webSourceId: string) =>
      refresh.mutate(
        { param: { workspaceId, webSourceId } },
        {
          onError,
          onSuccess: () => toast.success(t("ai-knowledge.refreshing")),
        },
      ),
    pending: [web, file, snippet, update, toggleWeb, refresh].some(
      (m) => m.isPending,
    ),
  };
}
