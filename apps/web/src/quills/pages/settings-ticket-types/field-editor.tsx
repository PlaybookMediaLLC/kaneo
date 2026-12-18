import { useTranslation } from "react-i18next";
import { FieldToolbar } from "./field-toolbar";
import {
  Checkbox,
  Fieldset,
  FieldsetLegend,
  Input,
  Label,
  Textarea,
} from "../../ui/upstream";

import type { FieldDraft } from "./ticket-form";

export interface FieldEditorProps {
  field: FieldDraft;
  index: number;
  total: number;
  change: (field: FieldDraft) => void;
  remove: () => void;
  move: (from: number, to: number) => void;
}

export function FieldEditor({
  field,
  index,
  total,
  change,
  remove,
  move,
}: FieldEditorProps) {
  const { t } = useTranslation("quills");
  const update = (next: Partial<FieldDraft>) => change({ ...field, ...next });
  return (
    <Fieldset
      className="grid min-w-0 max-w-none gap-3 rounded-lg border p-3 text-sm"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const value = e.dataTransfer.getData("application/x-ticket-field");
        if (value) move(Number(value), index);
      }}
      onKeyDown={(e) => {
        if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        move(index, index + (e.key === "ArrowUp" ? -1 : 1));
      }}
    >
      <FieldsetLegend className="sr-only">
        {t("ticketForms.field", { count: index + 1 })}
      </FieldsetLegend>
      <FieldToolbar
        field={field}
        index={index}
        total={total}
        move={move}
        remove={remove}
        change={change}
      />{" "}
      <Label className="grid gap-1">
        {t("ticketForms.label")}
        <Input
          maxLength={120}
          required
          value={field.label}
          onChange={(e) => update({ label: e.target.value })}
        />
      </Label>
      <Label className="grid gap-1">
        {t("ticketForms.key")}
        <Input
          required
          maxLength={64}
          pattern="[a-z0-9_]+"
          value={field.key}
          onChange={(e) => update({ key: e.target.value })}
        />
      </Label>
      {field.type === "select" && (
        <Label className="grid gap-1">
          {t("ticketForms.options")}
          <Textarea
            required
            value={field.options?.join("\n") ?? ""}
            onChange={(e) => update({ options: e.target.value.split("\n") })}
          />
        </Label>
      )}
      <Label className="flex items-center gap-2 font-normal">
        <Checkbox
          checked={field.required}
          onCheckedChange={(v) => update({ required: Boolean(v) })}
        />
        {t("ticketForms.required")}
      </Label>
      <Label className="flex items-center gap-2 font-normal">
        <Checkbox
          checked={field.visibleToCustomer}
          onCheckedChange={(v) => update({ visibleToCustomer: Boolean(v) })}
        />
        {t("ticketForms.show")}
      </Label>
    </Fieldset>
  );
}
