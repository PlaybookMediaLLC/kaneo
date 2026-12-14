import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import {
  Button,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Textarea,
} from "../../../ui/upstream";

export const categoryTranslationSchema = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).optional(),
});

export type CategoryTranslationValues = z.infer<
  typeof categoryTranslationSchema
>;

export interface CategoryTranslationFormProps {
  name: string;
  description: string;
  hasExisting: boolean;
  removing: boolean;
  onSubmit: (
    values: CategoryTranslationValues,
  ) => Promise<PortalProblem | void>;
  onDelete: () => void;
}

/** Form for editing or removing a single locale translation of a Help Center category. */
export function CategoryTranslationForm(props: CategoryTranslationFormProps) {
  const { t } = useTranslation("quills");
  return (
    <PortalForm<CategoryTranslationValues>
      schema={categoryTranslationSchema}
      defaultValues={{ name: props.name, description: props.description }}
      submitKey="team-help-center.categoryTranslations.save"
      className="max-w-none"
      footer={() =>
        props.hasExisting ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={props.removing}
            onClick={props.onDelete}
          >
            <Trash2 aria-hidden="true" />
            {t("team-help-center.categoryTranslations.delete")}
          </Button>
        ) : null
      }
      onSubmit={props.onSubmit}
    >
      {(form) => (
        <div className="grid gap-3">
          <Field invalid={Boolean(form.formState.errors.name)}>
            <FieldLabel htmlFor="hc-cat-tr-name">
              {t("team-help-center.categoryForm.name")}
            </FieldLabel>
            <Input
              id="hc-cat-tr-name"
              dir="auto"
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
            <FieldLabel htmlFor="hc-cat-tr-desc">
              {t("team-help-center.categoryForm.description")}
            </FieldLabel>
            <Textarea
              id="hc-cat-tr-desc"
              dir="auto"
              rows={3}
              maxLength={2000}
              {...form.register("description")}
            />
            {form.formState.errors.description?.message ? (
              <FieldError match role="alert">
                {form.formState.errors.description.message}
              </FieldError>
            ) : null}
          </Field>
        </div>
      )}
    </PortalForm>
  );
}
