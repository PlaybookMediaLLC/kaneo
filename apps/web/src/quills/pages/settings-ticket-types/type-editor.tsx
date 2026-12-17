import { useTranslation } from "react-i18next";
import { PortalForm } from "../../ui/portal-form";
import { typeSchema } from "./ticket-form";
import { Button } from "../../ui/upstream";
import { IntakeFields } from "../../ui/intake-fields";
import { FieldEditor } from "./field-editor";
import { moveRow, type TicketType } from "./ticket-form";
import { TypeDetails } from "./type-details";
import { useTypeEditor } from "./use-type-editor";
export function TypeEditor({
  item,
  close,
}: {
  item?: TicketType;
  close: () => void;
}) {
  const { t } = useTranslation("quills");
  const form = useTypeEditor(item, close);
  const { rows, setRows, fields, preview, invalid, save, add } = form;
  return (
    <PortalForm
      schema={typeSchema}
      defaultValues={{
        name: item?.name ?? "",
        slug: item?.slug ?? "",
        icon: item?.icon ?? "",
        color: item?.color ?? "#64748b",
      }}
      submitKey="ticketForms.save"
      onSubmit={save}
      footer={(controls) => (
        <Button
          type="button"
          variant="ghost"
          disabled={controls.formState.isSubmitting}
          onClick={close}
        >
          {t("ticketForms.cancel")}
        </Button>
      )}
    >
      {(controls) => (
        <>
          <TypeDetails item={item} form={form} controls={controls} />
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="grid gap-3">
              <p className="text-xs text-muted-foreground">
                {t("ticketForms.drag")}
              </p>
              {rows.map((field, index) => (
                <FieldEditor
                  key={field.row}
                  index={index}
                  total={rows.length}
                  field={field}
                  remove={() => setRows(rows.filter((f) => f !== field))}
                  move={(a, b) => setRows(moveRow(rows, a, b))}
                  change={(value) =>
                    setRows(rows.map((f) => (f === field ? value : f)))
                  }
                />
              ))}
              <Button
                variant="outline"
                type="button"
                disabled={rows.length >= 50}
                onClick={add}
              >
                {t("ticketForms.addField")}
              </Button>
            </div>
            <aside className="grid gap-3 rounded-lg bg-muted/50 p-4 lg:sticky lg:top-5">
              <h3 className="font-medium">{t("ticketForms.preview")}</h3>
              {preview ? (
                <IntakeFields
                  values={new Map()}
                  fields={fields
                    .filter((f) => f.visibleToCustomer)
                    .map((f) => ({ ...f, options: f.options ?? [] }))}
                />
              ) : (
                <p>{t("ticketForms.internal")}</p>
              )}
            </aside>
          </div>
          {invalid && <p role="alert">{t("ticketForms.invalid")}</p>}
        </>
      )}
    </PortalForm>
  );
}
