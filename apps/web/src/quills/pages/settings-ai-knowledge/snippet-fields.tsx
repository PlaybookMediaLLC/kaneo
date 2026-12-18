import type { Control, FieldErrors, UseFormRegister } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { FormSelect } from "../../ui/form-select";
import { Input, Label, Textarea } from "../../ui/upstream";
import type { Values } from "./source-editor";
export interface SnippetFieldsProps {
  control: Control<Values>;
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
}
export function SnippetFields({
  control,
  register,
  errors,
}: SnippetFieldsProps) {
  const { t } = useTranslation("quills");
  const audienceOptions = [
    { value: "team" as const, label: t("ai-knowledge.team") },
    { value: "public" as const, label: t("ai-knowledge.public") },
    { value: "internal" as const, label: t("ai-knowledge.internal") },
  ];
  return (
    <>
      <Label className="grid gap-1">
        {t("ai-knowledge.question")}
        <Input
          required
          maxLength={120}
          aria-invalid={!!errors.title}
          {...register("title")}
        />
      </Label>
      <Label className="grid gap-1">
        {t("ai-knowledge.answer")}
        <Textarea
          required
          maxLength={2000}
          aria-invalid={!!errors.content}
          {...register("content")}
        />
      </Label>
      <FormSelect
        control={control}
        name="audience"
        label={t("ai-knowledge.audience")}
        options={audienceOptions}
      />
    </>
  );
}
