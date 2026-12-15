import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormSelect } from "../../../ui/form-select";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input,
  Switch,
  Textarea,
} from "../../../ui/upstream";
import type { CategoryFormValues } from "./category-form";

export interface CategoryFormFieldsProps {
  form: UseFormReturn<CategoryFormValues>;
  selectOptions: readonly { value: string | null; label: string }[];
}

/** Fieldset rendered inside CategoryForm's PortalForm. */
export function CategoryFormFields({
  form,
  selectOptions,
}: CategoryFormFieldsProps) {
  const { t } = useTranslation("quills");
  const slugMsg = form.formState.errors.slug?.message;

  return (
    <div className="grid gap-4">
      <Field invalid={Boolean(form.formState.errors.name)}>
        <FieldLabel htmlFor="hc-category-name">
          {t("team-help-center.categoryForm.name")}
        </FieldLabel>
        <Input
          id="hc-category-name"
          maxLength={200}
          {...form.register("name")}
        />
        {form.formState.errors.name?.message ? (
          <FieldError match role="alert">
            {form.formState.errors.name.message}
          </FieldError>
        ) : null}
      </Field>
      <Field invalid={Boolean(form.formState.errors.description)}>
        <FieldLabel htmlFor="hc-category-description">
          {t("team-help-center.categoryForm.description")}
        </FieldLabel>
        <Textarea
          id="hc-category-description"
          rows={3}
          maxLength={2000}
          {...form.register("description")}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field invalid={Boolean(form.formState.errors.slug)}>
          <FieldLabel htmlFor="hc-category-slug">
            {t("team-help-center.categoryForm.slug")}
          </FieldLabel>
          <Input
            id="hc-category-slug"
            dir="ltr"
            maxLength={200}
            placeholder={t("team-help-center.categoryForm.slugPlaceholder")}
            {...form.register("slug")}
          />
          {slugMsg ? (
            <FieldError match role="alert">
              {slugMsg === "invalid_slug"
                ? t("team-help-center.slugInvalid")
                : slugMsg}
            </FieldError>
          ) : null}
        </Field>
        <Field invalid={Boolean(form.formState.errors.icon)}>
          <FieldLabel htmlFor="hc-category-icon">
            {t("team-help-center.categoryForm.icon")}
          </FieldLabel>
          <Input
            id="hc-category-icon"
            maxLength={50}
            placeholder={t("team-help-center.categoryForm.iconPlaceholder")}
            {...form.register("icon")}
          />
        </Field>
      </div>
      <FormSelect
        control={form.control}
        name="parentId"
        label={t("team-help-center.categoryForm.parent")}
        options={selectOptions}
      />
      <Controller
        control={form.control}
        name="isPublic"
        render={({ field }) => (
          <Field>
            <div className="flex items-center justify-between gap-3">
              <div>
                <FieldLabel htmlFor="hc-category-public">
                  {t("team-help-center.categoryForm.isPublic")}
                </FieldLabel>
                <FieldDescription>
                  {t("team-help-center.categoryForm.isPublicHint")}
                </FieldDescription>
              </div>
              <Switch
                id="hc-category-public"
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </div>
          </Field>
        )}
      />
    </div>
  );
}
