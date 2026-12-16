import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useCreateWorkflow } from "../../hooks/team/use-create-workflow";
import { usePauseWorkflow } from "../../hooks/team/use-pause-workflow";
import { usePublishWorkflow } from "../../hooks/team/use-publish-workflow";
import { useUpdateWorkflow } from "../../hooks/team/use-update-workflow";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { toast } from "../../ui/upstream";
import type { AutomationWorkflow } from "../settings-conversations-workflows/workflow-api-types";
import { blocksToGraph } from "./graph-builder";
import { readDraft, stepProblems, type RuleDraft } from "./rule-draft";
import type { RuleOptions } from "./rule-options";

export interface RuleSource {
  workflow?: AutomationWorkflow;
  options: RuleOptions;
  refresh: () => Promise<unknown>;
  isCurrent: () => Promise<boolean | null>;
  offline?: boolean;
}

function useDraft({ workflow, options, refresh }: RuleSource) {
  const { workspaceId, viewer, permissions } = useTeamRuntime();
  const client = useQueryClient();
  const [edit, setEdit] = useState<{ base?: string; draft: RuleDraft }>();
  const [problem, setProblem] = useState<PortalProblem | null>(null);
  const [validate, setValidate] = useState(false);
  const saved = useRef(false);
  const draft = edit?.draft ?? readDraft(workflow);
  const stale = Boolean(edit && workflow?.updatedAt !== edit.base);
  const live = workflow?.status === "live";
  const editable = permissions.update && !live && !stale;
  const graph = draft && blocksToGraph(draft.graph);
  const errors = graph
    ? stepProblems(graph, options, problem)
    : new Map<string, string>();
  function change(next: RuleDraft) {
    saved.current = false;
    setEdit({ base: workflow?.updatedAt, draft: next });
    setProblem(null);
  }
  function discard(afterSave = false) {
    saved.current = afterSave;
    setEdit(undefined);
    setProblem(null);
    setValidate(false);
  }
  function failed(error: PortalProblem) {
    setProblem(error);
    if (error.kind === "notFound") void refresh();
    if (error.kind === "noAccess" || error.kind === "authRequired") {
      void client.resetQueries({
        queryKey: ["quills", workspaceId, viewer.id, "team"],
        predicate: (q) => String(q.queryKey[4]).includes("Workflow"),
      });
    }
  }
  const valid = () => {
    setValidate(true);
    return Boolean(draft?.name.trim()) && !errors.size;
  };
  return {
    draft,
    dirty: Boolean(edit),
    stale,
    editable,
    live,
    problem,
    change,
    discard,
    saved,
    failed,
    valid,
    graph,
    nameError: hasNameError(draft, validate, problem),
    errors: validate || !edit ? errors : new Map<string, string>(),
  };
}

function hasNameError(
  draft: RuleDraft | null,
  validate: boolean,
  problem: PortalProblem | null,
) {
  return (
    (validate && !draft?.name.trim()) ||
    Boolean(problem?.issues?.some((issue) => issue.path === "name"))
  );
}

function useRuleMutations(
  source: RuleSource,
  state: ReturnType<typeof useDraft>,
) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const create = useCreateRule(state.failed, succeed);
  const update = useUpdateWorkflow(viewer);
  const publish = usePublishWorkflow(viewer);
  const pause = usePauseWorkflow(viewer);
  const [checking, setChecking] = useState(false);
  const busy =
    Boolean(source.offline) ||
    checking ||
    [create, update, publish, pause].some((change) => change.isPending);
  const param = { workspaceId, workflowId: source.workflow?.id ?? "" };
  const { failed, discard } = state;

  // The API retains live status when saving. Recheck for another admin's changes before writing.
  async function check() {
    setChecking(true);
    try {
      const current = await source.isCurrent();
      if (current === false) failed({ kind: "conflict" });
      return current;
    } finally {
      setChecking(false);
    }
  }
  function succeed(message: string) {
    discard(true);
    toast.success(t(message));
  }
  const callbacks = (message: string) => ({
    onError: failed,
    onSuccess: () => succeed(message),
  });
  return {
    busy,
    check,
    createRule: create.submit,
    updateRule: (json: Parameters<typeof update.mutate>[0]["json"]) =>
      update.mutate(
        { param, json },
        callbacks("support-ops.workflows.toast.saved"),
      ),
    publish: () =>
      publish.mutate(
        { param },
        callbacks("support-ops.workflows.toast.published"),
      ),
    pause: () =>
      pause.mutate({ param }, callbacks("support-ops.workflows.toast.paused")),
  };
}

export function useRuleChanges(source: RuleSource) {
  const state = useDraft(source);
  const { draft, graph, dirty, editable, live, valid } = state;
  const { busy, check, createRule, updateRule, publish, pause } =
    useRuleMutations(source, state);
  async function save() {
    if (!editable || busy || !valid() || !draft || !graph) return;
    const json = {
      name: draft.name.trim(),
      triggerType: draft.triggerType,
      graph,
    };
    if (!source.workflow) createRule(json);
    else if (dirty && (await check())) updateRule(json);
  }
  async function toggle() {
    if (!source.workflow || busy || dirty) return;
    if (live) pause();
    else if (editable && valid() && (await check())) publish();
  }
  function change(next: RuleDraft) {
    if (editable && !busy) state.change(next);
  }
  return { ...state, change, busy, save, toggle };
}

function useCreateRule(
  failed: (problem: PortalProblem) => void,
  succeed: (message: string) => void,
) {
  const { workspaceId, viewer } = useTeamRuntime();
  const navigate = useNavigate();
  const create = useCreateWorkflow(viewer);
  function createRule(json: Parameters<typeof create.mutate>[0]["json"]) {
    create.mutate(
      { param: { workspaceId }, json },
      {
        onError: failed,
        onSuccess: (created) => {
          succeed("support-ops.workflows.toast.created");
          void navigate({
            to: teamHref(
              workspaceId,
              "/settings/automation/" + encodeURIComponent(created.id),
            ),
            replace: true,
          });
        },
      },
    );
  }
  return { submit: createRule, isPending: create.isPending };
}
