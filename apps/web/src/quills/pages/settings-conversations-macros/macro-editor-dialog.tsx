import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import type { Macro, MacroActionInput, MacroScope } from "./macro-types";
import { PropertySelect } from "../../ui/inbox/property-select";
import {
  Button,
  Sheet,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetPanel,
  SheetContent,
  SheetTitle,
  Input,
  Label,
  Textarea,
} from "../../ui/upstream";
import {
  insertVariableText,
  MACRO_SCOPE_KEYS,
  MACRO_SCOPES,
  MACRO_VARIABLES,
  toMacroActionDraft,
  toMacroActionInput,
  type MacroActionDraft,
} from "./macro-helpers";
import { MacroActionBuilder } from "./macro-action-builder";
import type { MacroActionOptions } from "./macro-action-row";

export interface MacroFormPayload {
  name: string;
  body: string;
  scope: MacroScope;
  actions: MacroActionInput[];
}

export interface MacroEditorDialogProps {
  open: boolean;
  macro: Macro | null;
  initialBody?: string;
  problem?: PortalProblem | null;
  options: MacroActionOptions;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: MacroFormPayload) => void | Promise<void>;
}

function MacroBodyEditor({
  name,
  scope,
  body,
  onNameChange,
  onScopeChange,
  onBodyChange,
}: {
  name: string;
  scope: MacroScope;
  body: string;
  onNameChange: (value: string) => void;
  onScopeChange: (value: MacroScope) => void;
  onBodyChange: (value: string) => void;
}) {
  const { t } = useTranslation("quills");
  const nameId = useId();
  const bodyId = useId();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scopeItems = MACRO_SCOPES.map((item) => ({
    value: item,
    label: t(MACRO_SCOPE_KEYS[item]),
  }));

  const insertVariable = (variable: string) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? body.length;
    const end = el?.selectionEnd ?? body.length;
    const { nextBody, nextCursor } = insertVariableText(
      body,
      variable,
      start,
      end,
    );
    onBodyChange(nextBody);
    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextCursor, nextCursor);
    });
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
        <div className="space-y-1.5">
          <Label htmlFor={nameId}>{t("support-ops.macros.nameLabel")}</Label>
          <Input
            id={nameId}
            maxLength={80}
            value={name}
            placeholder={t("support-ops.macros.namePlaceholder")}
            onChange={(e) => onNameChange(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>{t("support-ops.macros.scopeLabel")}</Label>
          <PropertySelect
            label={t("support-ops.macros.scopeLabel")}
            options={scopeItems}
            value={scope}
            onChange={(next) => onScopeChange(next as MacroScope)}
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={bodyId}>{t("support-ops.macros.bodyLabel")}</Label>
        <Textarea
          ref={textareaRef}
          id={bodyId}
          rows={5}
          aria-describedby={bodyId + "-hint"}
          maxLength={4000}
          value={body}
          placeholder={t("support-ops.macros.bodyPlaceholder")}
          onChange={(e) => onBodyChange(e.target.value)}
        />
        <p id={bodyId + "-hint"} className="text-xs text-muted-foreground">
          {t("support-ops.macros.literalHint")}
        </p>
        {scope === "feedback" ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">
              {t("support-ops.macros.variablesLabel")}
            </span>
            {MACRO_VARIABLES.map((variable) => (
              <Button
                key={variable}
                type="button"
                size="xs"
                variant="outline"
                onClick={() => insertVariable(variable)}
              >
                {`{${variable}}`}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}

export function MacroEditorDialog({
  open,
  macro,
  initialBody = "",
  problem,
  options,
  saving,
  onOpenChange,
  onSubmit,
}: MacroEditorDialogProps) {
  const { t } = useTranslation("quills");
  const [name, setName] = useState("");
  const [scope, setScope] = useState<MacroScope>("support");
  const [body, setBody] = useState("");
  const [actions, setActions] = useState<MacroActionDraft[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(macro?.name ?? "");
    setScope(macro?.scope ?? "support");
    setBody(macro?.body ?? initialBody);
    setActions(macro ? macro.actions.map(toMacroActionDraft) : []);
    setError(null);
  }, [open, macro, initialBody]);

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 80) {
      setError(t("support-ops.macros.validationName"));
      return;
    }
    if (!body.trim() || body.length > 4000) {
      setError(t("support-ops.macros.validationBody"));
      return;
    }
    const serialized = actions.map(toMacroActionInput);
    if (serialized.some((item) => item === null)) {
      setError(t("support-ops.macros.validationAction"));
      return;
    }
    setError(null);
    await onSubmit({
      name: trimmedName,
      body,
      scope,
      actions: serialized.filter(
        (item): item is MacroActionInput => item !== null,
      ),
    });
  };

  return (
    <Sheet open={open} onOpenChange={saving ? undefined : onOpenChange}>
      <SheetContent
        showCloseButton={!saving}
        className="w-full max-w-2xl motion-reduce:transition-none"
      >
        <SheetHeader>
          <SheetTitle>
            {macro
              ? t("support-ops.macros.editMacro")
              : t("support-ops.macros.createTitle")}
          </SheetTitle>
          <SheetDescription>
            {macro
              ? t("support-ops.macros.editDescription")
              : t("support-ops.macros.createDescription")}
          </SheetDescription>
        </SheetHeader>
        <SheetPanel inert={saving} className="space-y-4">
          {problem ? (
            <TeamStateView problem={problem}>{null}</TeamStateView>
          ) : null}
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <MacroBodyEditor
            name={name}
            scope={scope}
            body={body}
            onNameChange={setName}
            onScopeChange={setScope}
            onBodyChange={setBody}
          />
          <MacroActionBuilder
            actions={actions}
            options={options}
            onChange={setActions}
          />
        </SheetPanel>
        <SheetFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t("support-ops.common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={saving}
            loading={saving}
            onClick={() => void handleSave()}
          >
            {saving
              ? t("support-ops.common.saving")
              : macro
                ? t("support-ops.common.save")
                : t("support-ops.common.create")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
