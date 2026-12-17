import type { UseFormRegister, FieldErrors } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Input, Textarea } from "../../ui/upstream";
import type { Values } from "./source-editor";
export interface SnippetFieldsProps {
  register: UseFormRegister<Values>;
  errors: FieldErrors<Values>;
}
export function SnippetFields({ register, errors }: SnippetFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      <label>
        {t("ai-knowledge.question")}
        <Input
          required
          maxLength={120}
          aria-invalid={!!errors.title}
          {...register("title")}
        />
      </label>
      <label>
        {t("ai-knowledge.answer")}
        <Textarea
          required
          maxLength={2000}
          aria-invalid={!!errors.content}
          {...register("content")}
        />
      </label>
      <label className="grid gap-1">
        {t("ai-knowledge.audience")}
        <select
          className="rounded-md border bg-background p-2"
          {...register("audience")}
        >
          <option value="team">{t("ai-knowledge.team")}</option>
          <option value="public">{t("ai-knowledge.public")}</option>
          <option value="internal">{t("ai-knowledge.internal")}</option>
        </select>
      </label>
    </>
  );
}
