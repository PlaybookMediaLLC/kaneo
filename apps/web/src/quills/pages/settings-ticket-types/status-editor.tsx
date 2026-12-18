import { z } from "zod";
import { PortalForm } from "../../ui/portal-form";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";

import { Button, Input, Label } from "../../ui/upstream";
import { SettingSelect } from "../../ui/setting-select";
import { useCreateTicketStatus } from "../../hooks/team/use-create-ticket-status";
import { useUpdateTicketStatus } from "../../hooks/team/use-update-ticket-status";
import type { TicketStatus } from "./ticket-form";

export function StatusEditor({
  item,
  close,
}: {
  item?: TicketStatus;
  close: () => void;
}) {
  const { viewer, workspaceId } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const create = useCreateTicketStatus(viewer);
  const update = useUpdateTicketStatus(viewer);
  const [category, setCategory] = useState<TicketStatus["category"]>(
    item?.category ?? "open",
  );
  const [stage, setStage] = useState<TicketStatus["publicStage"]>(
    item?.publicStage ?? null,
  );
  return (
    <PortalForm<{ name: string; color: string }>
      schema={z.object({
        name: z.string().trim().min(1).max(50),
        color: z.string(),
      })}
      defaultValues={{
        name: item?.name ?? "",
        color: item?.color ?? "#64748b",
      }}
      submitKey="ticketForms.save"
      onSubmit={async (values) => {
        const json = { ...values, category, publicStage: stage };
        if (item)
          await update.mutateAsync({
            param: { workspaceId, statusId: item.id },
            json,
          });
        else await create.mutateAsync({ param: { workspaceId }, json });
        close();
      }}
      footer={(form) => (
        <Button
          type="button"
          variant="ghost"
          disabled={form.formState.isSubmitting}
          onClick={close}
        >
          {t("ticketForms.cancel")}
        </Button>
      )}
    >
      {(form) => (
        <>
          <Label className="grid gap-1">
            {t("ticketForms.name")}
            <Input {...form.register("name")} maxLength={50} required />
          </Label>
          {form.formState.errors.name?.message && (
            <p role="alert">{form.formState.errors.name.message}</p>
          )}
          <Label className="grid gap-1">
            {t("ticketForms.color")}
            <Input type="color" {...form.register("color")} />
          </Label>
          <SettingSelect
            label={t("ticketForms.category")}
            value={category}
            options={[
              { value: "open", label: t("ticketForms.open") },
              { value: "pending", label: t("ticketForms.pending") },
              { value: "closed", label: t("ticketForms.closed") },
            ]}
            onValueChange={async (value) => setCategory(value)}
          />
          <SettingSelect
            label={t("ticketForms.labels")}
            value={stage ?? "internal"}
            options={[
              { value: "internal", label: t("ticketForms.internal") },
              { value: "received", label: t("ticketForms.received") },
              { value: "in_progress", label: t("ticketForms.progress") },
              { value: "awaiting_requester", label: t("ticketForms.waiting") },
              { value: "resolved", label: t("ticketForms.resolved") },
            ]}
            onValueChange={async (value) =>
              setStage(value === "internal" ? null : value)
            }
          />
        </>
      )}
    </PortalForm>
  );
}
