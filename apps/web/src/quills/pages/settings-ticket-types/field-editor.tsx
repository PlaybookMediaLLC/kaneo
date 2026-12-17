import { useTranslation } from "react-i18next";
import { FieldToolbar } from "./field-toolbar";
import { Input, Textarea, Checkbox } from "../../ui/upstream";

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
    <fieldset
      className="grid min-w-0 gap-3 rounded-lg border p-3 text-sm"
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
      <legend className="sr-only">
        {t("ticketForms.field", { count: index + 1 })}
      </legend>
      <FieldToolbar
        field={field}
        index={index}
        total={total}
        move={move}
        remove={remove}
        change={change}
      />{" "}
      <label>
        {t("ticketForms.label")}
        <Input
          maxLength={120}
          required
          value={field.label}
          onChange={(e) => update({ label: e.target.value })}
        />
      </label>
      <label>
        {t("ticketForms.key")}
        <Input
          required
          maxLength={64}
          pattern="[a-z0-9_]+"
          value={field.key}
          onChange={(e) => update({ key: e.target.value })}
        />
      </label>
      {field.type === "select" && (
        <label>
          {t("ticketForms.options")}
          <Textarea
            required
            value={field.options?.join("\n") ?? ""}
            onChange={(e) => update({ options: e.target.value.split("\n") })}
          />
        </label>
      )}
      <label className="flex items-center gap-2">
        <Checkbox
          checked={field.required}
          onCheckedChange={(v) => update({ required: Boolean(v) })}
        />
        {t("ticketForms.required")}
      </label>
      <label className="flex items-center gap-2">
        <Checkbox
          checked={field.visibleToCustomer}
          onCheckedChange={(v) => update({ visibleToCustomer: Boolean(v) })}
        />
        {t("ticketForms.show")}
      </label>
    </fieldset>
  );
}
