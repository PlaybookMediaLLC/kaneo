import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { RedirectRuleFields } from "./redirect-rule-fields";

const redirectSchema = z.object({
  path: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine((value) => value.startsWith("/"), "path_slash"),
  targetType: z.enum(["article", "category"]),
  targetId: z.string().min(1),
});

export type RedirectRuleFormValues = z.infer<typeof redirectSchema>;

export interface RedirectTargetOption {
  id: string;
  label: string;
}

export interface RedirectRuleFormProps {
  publishedArticles: readonly RedirectTargetOption[];
  publicCategories: readonly RedirectTargetOption[];
  onSubmit: (values: RedirectRuleFormValues) => Promise<PortalProblem | void>;
}

/** PortalForm for creating a Help Center redirect rule (path -> published article or public category). */
export function RedirectRuleForm({
  publishedArticles,
  publicCategories,
  onSubmit,
}: RedirectRuleFormProps) {
  const defaultType: "article" | "category" = publishedArticles.length
    ? "article"
    : "category";
  const defaultTarget =
    defaultType === "article"
      ? (publishedArticles[0]?.id ?? "")
      : (publicCategories[0]?.id ?? "");

  return (
    <PortalForm<RedirectRuleFormValues>
      schema={redirectSchema}
      defaultValues={{
        path: "/",
        targetType: defaultType,
        targetId: defaultTarget,
      }}
      resetOnSuccess
      submitKey="team-help-center.redirects.add"
      className="max-w-none"
      onSubmit={onSubmit}
    >
      {(form) => (
        <RedirectRuleFields
          form={form}
          publishedArticles={publishedArticles}
          publicCategories={publicCategories}
        />
      )}
    </PortalForm>
  );
}
