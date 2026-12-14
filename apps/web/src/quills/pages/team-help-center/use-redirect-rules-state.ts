import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListHelpCenterRedirectRulesResponse } from "../../api/team/list-help-center-redirect-rules";
import type { PortalProblem } from "../../core/types";
import { useCreateHelpCenterRedirectRule } from "../../hooks/team/use-create-help-center-redirect-rule";
import { useDeleteHelpCenterRedirectRule } from "../../hooks/team/use-delete-help-center-redirect-rule";
import { useListHelpCenterArticles } from "../../hooks/team/use-list-help-center-articles";
import { useListHelpCenterRedirectRules } from "../../hooks/team/use-list-help-center-redirect-rules";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import type { RedirectRuleFormValues } from "./parts/redirect-rule-form";

type Rule = ListHelpCenterRedirectRulesResponse["rules"][number];

export const REDIRECT_PAGE_SIZE = 50;

function useRedirectRuleMutations(input: {
  workspaceId: string;
  offset: number;
  setOffset: (next: number) => void;
  deleting: Rule | null;
  setDeleting: (rule: Rule | null) => void;
  setProblem: (problem: PortalProblem | null) => void;
}) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const create = useCreateHelpCenterRedirectRule(viewer);
  const remove = useDeleteHelpCenterRedirectRule(viewer);

  const createRule = async (
    values: RedirectRuleFormValues,
  ): Promise<PortalProblem | void> => {
    input.setProblem(null);
    try {
      await create.mutateAsync({
        param: { workspaceId: input.workspaceId },
        json: values,
      });
      input.setOffset(0);
      toast.success(t("team-help-center.redirects.created"));
    } catch (error) {
      return error as PortalProblem;
    }
  };

  const confirmDelete = async (ruleCount: number) => {
    if (!input.deleting) return;
    input.setProblem(null);
    try {
      await remove.mutateAsync({
        param: { workspaceId: input.workspaceId, ruleId: input.deleting.id },
      });
      if (ruleCount === 1 && input.offset > 0) {
        input.setOffset(Math.max(0, input.offset - REDIRECT_PAGE_SIZE));
      }
      toast.success(t("team-help-center.redirects.deleted"));
    } catch (error) {
      input.setProblem(error as PortalProblem);
    } finally {
      input.setDeleting(null);
    }
  };

  return { removing: remove.isPending, createRule, confirmDelete };
}

/** Coordinates paginated redirect rules, published article targets, and create/delete mutations. */
export function useRedirectRulesState(workspaceId: string, canManage: boolean) {
  const { viewer } = useTeamRuntime();
  const [offset, setOffset] = useState(0);
  const [deleting, setDeleting] = useState<Rule | null>(null);
  const [problem, setProblem] = useState<PortalProblem | null>(null);

  useEffect(() => {
    void workspaceId;
    setOffset(0);
    setDeleting(null);
    setProblem(null);
  }, [workspaceId]);

  const list = useListHelpCenterRedirectRules(
    {
      param: { workspaceId },
      query: { offset: String(offset), limit: String(REDIRECT_PAGE_SIZE) },
    },
    viewer,
  );
  const publishedQuery = useListHelpCenterArticles(
    {
      param: { workspaceId: canManage ? workspaceId : "" },
      query: { status: "published", deleted: "false", limit: "100" },
    },
    viewer,
  );
  const mutations = useRedirectRuleMutations({
    workspaceId,
    offset,
    setOffset,
    deleting,
    setDeleting,
    setProblem,
  });

  return {
    offset,
    setOffset,
    deleting,
    setDeleting,
    problem,
    list,
    publishedQuery,
    ...mutations,
  };
}
