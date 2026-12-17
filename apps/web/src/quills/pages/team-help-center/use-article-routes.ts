import { useNavigate } from "@tanstack/react-router";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
export function useArticleRoutes(
  workspaceId: string,
  categoryId: string | undefined,
) {
  const { viewer } = useTeamRuntime();
  const navigate = useNavigate();
  const articleHref = (id: string) =>
    teamHref(workspaceId, `/help-center/${id}`);
  return {
    articleHref,
    openArticle: (id: string) => void navigate({ to: articleHref(id) }),
    draftFromSearch: (term: string) =>
      void navigate({
        to: articleHref("new"),
        search: categoryId ? { categoryId } : undefined,
        state: (prev) => ({
          ...prev,
          hcDraftTitle: term,
          hcDraftWorkspace: workspaceId,
          hcDraftViewer: viewer.id,
        }),
      }),
    newArticle: () =>
      void navigate({
        to: articleHref("new"),
        search: categoryId ? { categoryId } : undefined,
      }),
  };
}
