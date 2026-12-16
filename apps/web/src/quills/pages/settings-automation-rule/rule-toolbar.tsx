import { History, Pause, Play, Save } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { InboxAction } from "../../ui/inbox/inbox-types";
import { Button } from "../../ui/upstream";
import { RuleCommands } from "./rule-commands";
import type { Editor } from "./rule-editor";
import type { Translate } from "./rule-labels";
export function RuleToolbar({
  state,
  canUpdate,
}: {
  state: Editor;
  canUpdate: boolean;
}) {
  const { t } = useTranslation("quills");
  return (
    <>
      {toolbar(state, t, canUpdate)}
      {status(state, t)}
    </>
  );
}
function mainActions(state: Editor, t: Translate): InboxAction[] {
  const { editor, workflow, startTest, setDialog, saved } = state;
  const { busy, draft, editable, dirty, live } = editor;
  return [
    {
      id: "save",
      label: t("automation.save"),
      shortcut: "mod+s",
      icon: Save,
      onSelect: () => void editor.save(),
      disabled: busy || !draft || !editable || (!dirty && Boolean(workflow)),
    },
    {
      id: "test",
      label: t("automation.test"),
      shortcut: "t",
      icon: Play,
      onSelect: startTest,
      disabled: !saved || !draft,
    },
    {
      id: "versions",
      label: t("support-ops.workflows.inspector.versionsTab"),
      shortcut: "v",
      icon: History,
      onSelect: () => setDialog("versions"),
      disabled: !workflow || busy,
    },
    {
      id: "toggle",
      label: live
        ? t("support-ops.workflows.pause")
        : t("support-ops.workflows.publish"),
      shortcut: "shift+p",
      icon: live ? Pause : Play,
      onSelect: () => void editor.toggle(),
      disabled: !saved || (!live && (!draft || !editable)),
    },
  ];
}

function toolbar(state: Editor, t: Translate, canUpdate: boolean) {
  const { editor, workflow, setDialog, setTab, dialog } = state;
  const { dirty, busy, live } = editor;
  const actions = mainActions(state, t);
  const commands: InboxAction[] = [
    ...actions,
    {
      id: "runs",
      label: t("support-ops.workflows.inspector.runsTab"),
      shortcut: "r",
      onSelect: () => setTab("runs"),
      disabled: !workflow,
    },
    {
      id: "builder",
      label: t("automation.builder"),
      shortcut: "b",
      onSelect: () => setTab("builder"),
    },
    {
      id: "discard",
      label: t("automation.discard"),
      shortcut: "shift+d",
      onSelect: () => setDialog("discard"),
      disabled: !dirty || busy,
    },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions
        .filter((action) =>
          available(action.id, Boolean(workflow), live, canUpdate),
        )
        .map(({ id, label, onSelect, icon: Icon, disabled }) => (
          <Button
            type="button"
            key={id}
            size="sm"
            variant={
              id === "toggle" || (!workflow && id === "save")
                ? "default"
                : "outline"
            }
            onClick={onSelect}
            disabled={disabled}
          >
            {Icon && <Icon />}
            {label}
          </Button>
        ))}
      <RuleCommands actions={commands} disabled={busy || Boolean(dialog)} />
    </div>
  );
}

function status(state: Editor, t: Translate) {
  const { workflow, editor, setDialog } = state;
  const { stale, dirty, draft, busy, live } = editor;
  return (
    <>
      {live && (
        <p className="text-sm text-muted-foreground">
          {t("automation.liveHelp")}
        </p>
      )}
      {workflow?.status === "paused" && (
        <p className="text-sm text-muted-foreground">
          {t("automation.pausedHelp")}
        </p>
      )}
      {dirty && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {stale && <strong>{draft?.name}</strong>}
          <span role="status">
            {stale ? t("automation.stale") : t("automation.dirty")}
          </span>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => setDialog("discard")}
          >
            {t("automation.discard")}
          </Button>
        </div>
      )}
    </>
  );
}

function available(
  id: string,
  existing: boolean,
  live: boolean,
  canUpdate: boolean,
) {
  if (id === "save") return !live && canUpdate;
  if (id === "toggle") return existing && (live || canUpdate);
  return existing;
}
