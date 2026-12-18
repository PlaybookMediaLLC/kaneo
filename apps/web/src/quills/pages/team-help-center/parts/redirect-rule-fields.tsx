import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormSelect } from "../../../ui/form-select";
import { PortalSelectContent } from "../../../ui/portal-select-content";
import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import type {
  RedirectRuleFormValues,
  RedirectTargetOption,
} from "./redirect-rule-form";

export interface RedirectRuleFieldsProps {
  form: UseFormReturn<RedirectRuleFormValues>;
  publishedArticles: readonly RedirectTargetOption[];
  publicCategories: readonly RedirectTargetOption[];
}

/** Fieldset for RedirectRuleForm that resets targetId when targetType changes. */
export function RedirectRuleFields({
  form,
  publishedArticles,
  publicCategories,
}: RedirectRuleFieldsProps) {
  const { t } = useTranslation("quills");
  const kind = form.watch("targetType");
  const targets = kind === "article" ? publishedArticles : publicCategories;
  const typeOptions = [
    {
      value: "article" as const,
      label: t("team-help-center.redirects.article"),
    },
    {
      value: "category" as const,
      label: t("team-help-center.redirects.category"),
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-3">
      <Field invalid={Boolean(form.formState.errors.path)}>
        <FieldLabel htmlFor="hc-redirect-path">
          {t("team-help-center.redirects.path")}
        </FieldLabel>
        <Input
          id="hc-redirect-path"
          dir="ltr"
          placeholder={t("team-help-center.redirects.pathPlaceholder")}
          {...form.register("path")}
        />
        {form.formState.errors.path?.message ? (
          <FieldError match role="alert">
            {form.formState.errors.path.message === "path_slash"
              ? t("team-help-center.redirects.pathInvalid")
              : form.formState.errors.path.message}
          </FieldError>
        ) : null}
      </Field>
      <Controller
        control={form.control}
        name="targetType"
        render={({ field }) => (
          <Field>
            <FieldLabel>
              {t("team-help-center.redirects.targetType")}
            </FieldLabel>
            <Select
              items={typeOptions}
              value={field.value}
              onValueChange={(next) => {
                if (next !== "article" && next !== "category") return;
                field.onChange(next);
                const list =
                  next === "article" ? publishedArticles : publicCategories;
                form.setValue("targetId", list[0]?.id ?? "", {
                  shouldValidate: false,
                });
              }}
            >
              <SelectTrigger ref={field.ref} onBlur={field.onBlur}>
                <SelectValue />
              </SelectTrigger>
              <PortalSelectContent>
                <SelectGroup>
                  {typeOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </PortalSelectContent>
            </Select>
          </Field>
        )}
      />
      <FormSelect
        control={form.control}
        name="targetId"
        label={t("team-help-center.redirects.target")}
        options={targets.map((item) => ({ value: item.id, label: item.label }))}
      />
    </div>
  );
}
