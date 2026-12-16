import { useId } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  Input,
  Label,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SheetTitle,
} from "../../../ui/upstream";
import { MacroActionBuilder } from "../../settings-conversations-macros/macro-action-builder";
import { useMacroActionOptions } from "../../settings-conversations-macros/use-macro-action-options";
import { useFollowUpEditor } from "../use-follow-up-editor";
import { FollowUpPresets } from "./follow-up-presets";

import type { GetReplyFollowUpsResponse } from "../../../api/team/get-reply-follow-ups";
import type { MacroAction } from "../../settings-conversations-macros/macro-types";
export interface FollowUpEditorProps {
  config: GetReplyFollowUpsResponse;
  actions: MacroAction[];
  initialName?: string;
  onClose: () => void;
  onUse: (actions: MacroAction[]) => void;
}

export function FollowUpEditor(props: FollowUpEditorProps) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const id = useId();
  const editor = useFollowUpEditor(props);
  const options = useMacroActionOptions(workspaceId, [
    { actions: editor.draft },
  ]);
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open && !editor.saving) props.onClose();
      }}
    >
      <SheetContent
        showCloseButton={!editor.saving}
        className="w-full max-w-2xl motion-reduce:transition-none"
      >
        <SheetHeader>
          <SheetTitle>{t("support-ops.followUps.title")}</SheetTitle>
          <SheetDescription>
            {t("support-ops.followUps.description")}
          </SheetDescription>
        </SheetHeader>
        <SheetPanel inert={editor.saving} className="space-y-5">
          <FollowUpPresets
            config={editor.config}
            selected={editor.selected}
            onChoose={editor.choose}
            onDefault={editor.setDefault}
            onRemove={editor.remove}
          />
          <MacroActionBuilder
            actions={editor.draft}
            onChange={editor.setDraft}
            options={{ ...options, catalog: editor.config }}
          />
          {!editor.valid ? (
            <p role="status" className="text-xs text-muted-foreground">
              {t("support-ops.followUps.invalid")}
            </p>
          ) : null}
          <div className="space-y-2 border-t pt-4">
            <Label htmlFor={id}>{t("support-ops.followUps.name")}</Label>
            <div className="flex items-center gap-2">
              <Input
                id={id}
                maxLength={80}
                placeholder={t("support-ops.followUps.placeholder")}
                value={editor.name}
                onChange={(event) => editor.setName(event.target.value)}
              />
              <Button
                variant="outline"
                disabled={!editor.canSave || editor.saving}
                onClick={editor.savePreset}
              >
                {editor.existing && !editor.duplicate
                  ? t("support-ops.followUps.update")
                  : t("support-ops.followUps.save")}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {editor.duplicate
                ? t("support-ops.followUps.duplicate")
                : editor.full
                  ? t("support-ops.followUps.limit", {
                      count: editor.config.maxPresets,
                    })
                  : t("support-ops.followUps.personal")}
            </p>
          </div>
          {editor.problem ? (
            <p role="alert" className="text-sm text-destructive">
              {editor.problem.kind === "conflict" &&
              editor.config.version !== props.config.version
                ? t("support-ops.followUps.conflict")
                : t("support-ops.followUps.failed")}
            </p>
          ) : null}
        </SheetPanel>
        <SheetFooter>
          <Button
            variant="outline"
            disabled={editor.saving}
            onClick={props.onClose}
          >
            {t("support-ops.common.cancel")}
          </Button>
          <Button
            disabled={editor.saving || !editor.valid}
            onClick={editor.use}
          >
            {t("support-ops.followUps.use")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
