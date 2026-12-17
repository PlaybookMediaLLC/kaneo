import type { TypeInput } from "./ticket-form";
import { useState } from "react";

import { useTeamRuntime } from "../../team/runtime";

import { useCreateTicketType } from "../../hooks/team/use-create-ticket-type";
import { useUpdateTicketType } from "../../hooks/team/use-update-ticket-type";

import {
  newField,
  draftFields,
  fieldsToSave,
  type FieldDraft,
  type TicketType,
} from "./ticket-form";

export function useTypeEditor(item: TicketType | undefined, close: () => void) {
  const { viewer, workspaceId } = useTeamRuntime();

  const create = useCreateTicketType(viewer);
  const update = useUpdateTicketType(viewer);
  const [rows, setRows] = useState<FieldDraft[]>(() => draftFields(item));
  const [category, setCategory] = useState<TicketType["category"]>(
    item?.category ?? "customer",
  );
  const [visible, setVisible] = useState(item?.intakeVisible ?? true);
  const [isDefault, setDefault] = useState(item?.isDefault ?? false);
  const fields = fieldsToSave(rows);
  const preview = category === "customer" && visible;
  const invalid =
    fields.some(
      (f) =>
        !f.label.trim() ||
        !/^[a-z0-9_]{1,64}$/.test(f.key) ||
        (f.type === "select" && !f.options?.length),
    ) || new Set(fields.map((f) => f.key)).size !== fields.length;
  async function save(values: TypeInput) {
    if (invalid) return;
    const json = {
      ...values,
      slug: values.slug || undefined,
      icon: values.icon || null,
      category,
      intakeVisible: visible,
      fields,
      isDefault,
    };
    if (item)
      await update.mutateAsync({
        param: { workspaceId, ticketTypeId: item.id },
        json,
      });
    else await create.mutateAsync({ param: { workspaceId }, json });
    close();
  }
  return {
    rows,
    setRows,
    visible,
    setVisible,
    isDefault,
    setDefault,
    category,
    setCategory,
    fields,
    preview,

    invalid,
    save,
    add: () => setRows([...rows, newField(rows.length)]),
  };
}
