import type { UseFormReturn } from "react-hook-form";
import type { TypeInput } from "./ticket-form";
import { useTranslation } from "react-i18next";
import { Input, Checkbox } from "../../ui/upstream";
import { SettingSelect } from "../../ui/setting-select";
import type { TicketType } from "./ticket-form";
import type { useTypeEditor } from "./use-type-editor";
export function TypeDetails({
  item,
  controls,
  form,
}: {
  item?: TicketType;
  controls: UseFormReturn<TypeInput>;
  form: ReturnType<typeof useTypeEditor>;
}) {
  const { t } = useTranslation("quills");
  const { category, setCategory, isDefault, setDefault, visible, setVisible } =
    form;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          {t("ticketForms.name")}
          <Input
            {...controls.register("name")}

            maxLength={50}
            required
          />
        </label>
        <label>
          {t("ticketForms.slug")}
          <Input
            {...controls.register("slug")}

            pattern="[a-z0-9][a-z0-9_]*"
            maxLength={50}
          />
        </label>
        <label>
          {t("ticketForms.icon")}
          <Input {...controls.register("icon")} maxLength={50} />
        </label>
        <label>
          {t("ticketForms.color")}
          <Input type="color" {...controls.register("color")} />
        </label>
      </div>
      {Object.entries(controls.formState.errors).map(([key, error]) => (
        <p role="alert" key={key}>
          {error?.message}
        </p>
      ))}
      <div className="flex flex-wrap items-center gap-4">
        <SettingSelect
          label={t("ticketForms.category")}
          disabled={Boolean(item?.ticketCount || item?.isDefault)}
          value={category}
          options={[
            { value: "customer", label: t("ticketForms.customer") },
            { value: "back_office", label: t("ticketForms.office") },
            { value: "tracker", label: t("ticketForms.tracker") },
          ]}
          onValueChange={async (value) => setCategory(value)}
        />
        <label className="flex items-center gap-2">
          <Checkbox
            checked={isDefault}
            disabled={item?.isDefault}
            onCheckedChange={(v) => setDefault(Boolean(v))}
          />
          {t("ticketForms.default")}
        </label>
        {category === "customer" && (
          <label className="flex items-center gap-2">
            <Checkbox
              checked={visible}
              onCheckedChange={(v) => setVisible(Boolean(v))}
            />
            {t("ticketForms.visible")}
          </label>
        )}
      </div>
    </>
  );
}
