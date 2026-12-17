import { useTranslation } from "react-i18next";
import { GripVertical, ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { Button } from "../../ui/upstream";
import { SettingSelect } from "../../ui/setting-select";
import type { FieldDraft } from "./ticket-form";
import type { FieldEditorProps } from "./field-editor";
export function FieldToolbar({
  field,
  index,
  total,
  move,
  remove,
  change,
}: FieldEditorProps) {
  const { t } = useTranslation("quills");
  const labels = {
    text: t("ticketForms.short"),
    long_text: t("ticketForms.long"),
    date: t("ticketForms.date"),
    number: t("ticketForms.number"),
    select: t("ticketForms.select"),
    checkbox: t("ticketForms.checkbox"),
  };
  const types = Object.keys(labels) as FieldDraft["type"][];
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span
        draggable
        onDragStart={(e) =>
          e.dataTransfer.setData("application/x-ticket-field", String(index))
        }
        className="cursor-grab"
        title={t("ticketForms.drag")}
      >
        <GripVertical aria-hidden className="size-4" />
      </span>
      <SettingSelect
        label={t("ticketForms.kind")}
        value={field.type}
        options={types.map((value) => ({ value, label: labels[value] }))}
        onValueChange={async (type) => change({ ...field, type })}
      />
      <Button
        className="ms-auto"
        variant="ghost"
        size="sm"
        type="button"
        disabled={!index}
        onClick={() => move(index, index - 1)}
        aria-label={t("ticketForms.up")}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        type="button"
        disabled={index === total - 1}
        onClick={() => move(index, index + 1)}
        aria-label={t("ticketForms.down")}
      >
        <ArrowDown />
      </Button>
      <Button
        variant="ghost"
        size="sm"
        type="button"
        onClick={remove}
        aria-label={t("ticketForms.remove")}
      >
        <Trash2 />
      </Button>
    </div>
  );
}
