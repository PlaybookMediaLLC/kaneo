import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { CategoryFormFields } from "./category-form-fields";

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const categoryFormSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .max(200)
    .refine((value) => !value || SLUG_RE.test(value), "invalid_slug")
    .optional(),
  description: z.string().trim().max(2000).optional(),
  icon: z.string().trim().max(50).optional(),
  isPublic: z.boolean(),
  parentId: z.string().nullable(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export interface CategoryParentOption {
  id: string;
  label: string;
}

export interface CategoryFormProps {
  defaultValues?: Partial<CategoryFormValues>;
  parentOptions?: readonly CategoryParentOption[];
  submitKey?: string;
  onSubmit: (values: CategoryFormValues) => Promise<PortalProblem | void>;
}

/** Category creation and editing form built on PortalForm (C22). */
export function CategoryForm({
  defaultValues,
  parentOptions = [],
  submitKey = "team-help-center.categoryForm.save",
  onSubmit,
}: CategoryFormProps) {
  const { t } = useTranslation("quills");
  const selectOptions = [
    {
      value: null as string | null,
      label: t("team-help-center.categoryForm.topLevel"),
    },
    ...parentOptions.map((option) => ({
      value: option.id as string | null,
      label: option.label,
    })),
  ];

  return (
    <PortalForm<CategoryFormValues>
      schema={categoryFormSchema}
      defaultValues={{
        name: defaultValues?.name ?? "",
        slug: defaultValues?.slug ?? "",
        description: defaultValues?.description ?? "",
        icon: defaultValues?.icon ?? "",
        isPublic: defaultValues?.isPublic ?? true,
        parentId: defaultValues?.parentId ?? null,
      }}
      submitKey={submitKey}
      className="max-w-none"
      onSubmit={onSubmit}
    >
      {(form) => (
        <CategoryFormFields form={form} selectOptions={selectOptions} />
      )}
    </PortalForm>
  );
}
