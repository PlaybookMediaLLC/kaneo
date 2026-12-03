import { useTranslation } from "react-i18next";
import { problemOf } from "../../core/problem-of";
import { useApproveVerifiedRelease } from "../../hooks/team/use-approve-verified-release";
import { useCreateVerifiedRelease } from "../../hooks/team/use-create-verified-release";
import { useGetVerifiedRelease } from "../../hooks/team/use-get-verified-release";
import { useListVerifiedReleases } from "../../hooks/team/use-list-verified-releases";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";

export const RELEASE_STATUSES = ["all", "draft", "shipped"] as const;
export type ReleaseFilter = (typeof RELEASE_STATUSES)[number];

export function useReleaseMutations(
  workspaceId: string,
  activeId: string,
  onCreated: (id: string) => void,
) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const createRelease = useCreateVerifiedRelease(team.viewer);
  const approveRelease = useApproveVerifiedRelease(team.viewer);

  const handleCreate = async (values: {
    version: string;
    title?: string;
    content?: string;
  }) => {
    const problem = await problemOf(
      createRelease
        .mutateAsync({
          param: { workspaceId },
          json: { ...values, source: "manual" },
        })
        .then((result) => {
          onCreated(result.release.id);
          toast.success(
            t("team-releases.form.createdToast", {
              version: result.release.version,
            }),
          );
        }),
    );
    if (problem) toast.error(t("team-releases.form.createFailed"));
    return problem;
  };

  const handleApprove = async (notify: boolean) => {
    if (!activeId) return;
    try {
      const result = await approveRelease.mutateAsync({
        param: { workspaceId, releaseId: activeId },
        json: { notify },
      });
      toast.success(
        t("team-releases.detail.approvedToast", {
          version: result.release.version,
          notified: result.notifiedCount,
        }),
      );
    } catch {
      toast.error(t("team-releases.detail.approveFailed"));
    }
  };

  return { handleCreate, handleApprove, approving: approveRelease.isPending };
}

export function useReleaseViewState(
  workspaceId: string,
  filter: ReleaseFilter,
  selectedId: string | null,
) {
  const team = useTeamRuntime();
  const list = useListVerifiedReleases(
    {
      param: { workspaceId },
      query: filter === "all" ? {} : { status: filter },
    },
    team.viewer,
  );
  const items = list.data?.items ?? [];
  const activeId =
    items.find((item) => item.id === selectedId)?.id ?? items[0]?.id ?? "";
  const detail = useGetVerifiedRelease(
    { param: { workspaceId, releaseId: activeId } },
    team.viewer,
  );
  return {
    list,
    items,
    activeId,
    detail,
    canManage: team.permissions.manageSettings,
  };
}
