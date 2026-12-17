import type { GetMyTicketFormResponse } from "../../../api/support/get-my-ticket-form";
import type { CreateMyTicketRequest } from "../../../api/support/create-my-ticket";
import { SettingSelect } from "../../../ui/setting-select";
import { IntakeFields } from "../../../ui/intake-fields";
import { useIntake } from "../use-intake";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Input, Field, FieldLabel, Textarea } from "../../../ui/upstream";

const schema = z.object({
  title: z.string().trim().min(1).max(300),
  description: z.string().max(4000).optional(),
});
export interface NewTicketFormProps {
  types?: GetMyTicketFormResponse["types"];
  onSubmit: (
    values: CreateMyTicketRequest["json"],
  ) => Promise<PortalProblem | void>;
}
export function NewTicketForm({ onSubmit, types = [] }: NewTicketFormProps) {
  const { t } = useTranslation("quills");
  const formType = useIntake(types, onSubmit);
  return (
    <PortalForm
      schema={schema}
      defaultValues={{ title: "", description: "" }}
      submitKey="tickets.submit"
      onSubmit={formType.submit}
    >
      {(form) => (
        <>
          {formType.type && (
            <div className="grid gap-2">
              <span>{t("ticketForms.type")}</span>
              <SettingSelect
                label={t("ticketForms.type")}
                value={formType.type.id}
                options={types.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                onValueChange={async (id) => formType.select(id)}
              />
            </div>
          )}
          <Field invalid={Boolean(form.formState.errors.title)}>
            <FieldLabel htmlFor="ticket-title">
              {t("tickets.ticketTitle")}
            </FieldLabel>
            <Input id="ticket-title" {...form.register("title")} />
            {form.formState.errors.title?.message ? (
              <p role="alert">{form.formState.errors.title.message}</p>
            ) : null}
          </Field>
          <Field invalid={Boolean(form.formState.errors.description)}>
            <FieldLabel htmlFor="ticket-description">
              {t("tickets.description")}
            </FieldLabel>
            <Textarea
              id="ticket-description"
              {...form.register("description")}
            />
            {form.formState.errors.description?.message ? (
              <p role="alert">{form.formState.errors.description.message}</p>
            ) : null}
          </Field>
          {formType.type && (
            <IntakeFields
              fields={formType.type.fields}
              values={formType.answers}
              change={formType.change}
            />
          )}
          {formType.error && (
            <p role="alert" className="text-sm text-destructive">
              {formType.error}
            </p>
          )}
        </>
      )}
    </PortalForm>
  );
}
