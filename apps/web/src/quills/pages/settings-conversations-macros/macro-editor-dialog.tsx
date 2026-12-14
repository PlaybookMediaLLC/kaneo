import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type {
  Macro,
  MacroActionInput,
  MacroScope,
} from "../../api/team/macros";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui/upstream";
import {
  insertVariableText,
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
  options: MacroActionOptions;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: MacroFormPayload) => Promise<void>;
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
    label: t(`support-ops.macros.scopes.${item}`),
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
          <Select
            items={scopeItems}
            value={scope}
            onValueChange={(next) => {
              if (next) onScopeChange(next as MacroScope);
            }}
          >
            <SelectTrigger aria-label={t("support-ops.macros.scopeLabel")}>
              <SelectValue>
                {(current: MacroScope | null) =>
                  current
                    ? t(`support-ops.macros.scopes.${current}`)
                    : t("support-ops.common.selectPlaceholder")
                }
              </SelectValue>
            </SelectTrigger>
            <PortalSelectContent>
              <SelectGroup>
                {scopeItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </PortalSelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor={bodyId}>{t("support-ops.macros.bodyLabel")}</Label>
        <Textarea
          ref={textareaRef}
          id={bodyId}
          rows={5}
          maxLength={4000}
          value={body}
          placeholder={t("support-ops.macros.bodyPlaceholder")}
          onChange={(e) => onBodyChange(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted-foreground">
            {t("support-ops.macros.variablesLabel")}:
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
      </div>
    </>
  );
}

export function MacroEditorDialog({
  open,
  macro,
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
    setBody(macro?.body ?? "");
    setActions(macro ? macro.actions.map(toMacroActionDraft) : []);
    setError(null);
  }, [open, macro]);

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 80) {
      setError(t("support-ops.macros.validationName"));
      return;
    }
    if (!body.length || body.length > 4000) {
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {macro
              ? t("support-ops.macros.editMacro")
              : t("support-ops.macros.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {macro
              ? t("support-ops.macros.editDescription")
              : t("support-ops.macros.createDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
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
        </DialogPanel>
        <DialogFooter>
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
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
