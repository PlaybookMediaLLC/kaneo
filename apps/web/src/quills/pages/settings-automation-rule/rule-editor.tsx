import type { Translate } from "./rule-labels";
import { Link, useBlocker } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { teamHref } from "../../team/team-href";
import { TeamStateView } from "../../team/team-state-view";
import {
  ConfirmDialog,
  Fieldset,
  Tabs,
  TabsList,
  TabsPanel,
  TabsTab,
} from "../../ui/upstream";
import { ConversationPicker } from "./conversation-picker";
import { RuleBuilder } from "./rule-builder";
import { RuleToolbar } from "./rule-toolbar";
import { RuleRuns } from "./rule-runs";
import { RuleVersions } from "./rule-versions";
import { useRuleChanges, type RuleSource } from "./use-rule-changes";

export type RuleEditorProps = RuleSource;

function useEditor(source: RuleEditorProps) {
  const { workflow } = source;

  const editor = useRuleChanges(source);
  const { busy, dirty } = editor;
  const [tab, setTab] = useState("builder");
  const [dialog, setDialog] = useState<"versions" | "pick" | "discard">();
  const [conversation, setConversation] = useState<{
    id: string;
    name: string;
  }>();
  const blocker = useBlocker({
    disabled: !dirty,
    shouldBlockFn: () => !editor.saved.current,
    withResolver: true,
  });
  const close = () => setDialog(undefined);
  const clearPreview = () => setConversation(undefined);
  const startTest = () => {
    setTab("builder");
    setDialog("pick");
  };
  const saved = Boolean(workflow) && !dirty && !busy;

  return {
    editor,
    workflow,
    dialog,
    setDialog,
    tab,
    setTab,
    conversation,
    setConversation,
    close,
    clearPreview,
    startTest,
    saved,
    blocker,
  };
}
export type Editor = ReturnType<typeof useEditor>;

function panels(
  state: Editor,
  options: RuleSource["options"],
  workspaceId: string,
  t: Translate,
) {
  const { editor, workflow, tab, setTab, conversation, clearPreview } = state;
  const { busy, draft, dirty, editable } = editor;
  return (
    <Tabs value={tab} onValueChange={(value) => setTab(String(value))}>
      <TabsList>
        <TabsTab value="builder">{t("automation.builder")}</TabsTab>
        {workflow && (
          <TabsTab value="runs">
            {t("support-ops.workflows.inspector.runsTab")}
          </TabsTab>
        )}
      </TabsList>
      <TabsPanel value="builder" className="pt-4">
        {draft ? (
          <Fieldset disabled={busy} className="block min-w-0 max-w-none">
            <RuleBuilder
              draft={draft}
              options={options}
              workflowId={workflow?.id ?? ""}
              errors={editor.errors}
              nameError={editor.nameError}
              conversation={dirty ? undefined : conversation}
              clearPreview={clearPreview}
              onChange={
                editable
                  ? (next) => {
                      clearPreview();
                      editor.change(next);
                    }
                  : undefined
              }
            />
          </Fieldset>
        ) : (
          <p className="text-sm">
            {t("automation.unsupported")}{" "}
            <Link
              className="underline"
              to={teamHref(workspaceId, "/settings/conversations/workflows")}
            >
              {t("automation.advanced")}
            </Link>
          </p>
        )}
      </TabsPanel>
      {workflow && (
        <TabsPanel value="runs" className="pt-4">
          <RuleRuns workflowId={workflow.id} />
        </TabsPanel>
      )}
    </Tabs>
  );
}

export function RuleEditor(source: RuleEditorProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, permissions } = useTeamRuntime();
  const state = useEditor(source);
  const {
    editor,
    workflow,
    dialog,
    close,
    saved,
    blocker,
    clearPreview,
    setConversation,
  } = state;
  const { editable, problem } = editor;
  const denied =
    problem?.kind === "noAccess" || problem?.kind === "authRequired";
  return (
    <div className="space-y-4">
      {problem && <TeamStateView problem={problem}>{null}</TeamStateView>}
      {!denied && (
        <>
          <RuleToolbar state={state} canUpdate={permissions.update} />
          {panels(state, source.options, workspaceId, t)}
          {workflow && dialog === "versions" && (
            <RuleVersions
              workflowId={workflow.id}
              canRestore={editable && saved}
              isCurrent={source.isCurrent}
              onDenied={editor.failed}
              onClose={close}
              onRestored={() => {
                close();
                clearPreview();
                editor.discard();
              }}
            />
          )}
          {dialog === "pick" && (
            <ConversationPicker
              onClose={close}
              onPick={(item) => {
                close();
                setConversation(item);
              }}
            />
          )}
        </>
      )}
      <ConfirmDialog
        open={dialog === "discard" || blocker.status === "blocked"}
        title={t("automation.discardTitle")}
        description={t("automation.discardHelp")}
        confirmLabel={t("automation.discard")}
        onOpenChange={(open) => {
          if (!open) {
            close();
            blocker.reset?.();
          }
        }}
        onConfirm={() => {
          close();
          editor.discard();
          blocker.proceed?.();
        }}
      />
    </div>
  );
}
