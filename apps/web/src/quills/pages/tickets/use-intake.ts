import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetMyTicketFormResponse } from "../../api/support/get-my-ticket-form";
import type { NewTicketFormProps } from "./parts/new-ticket-form";

export function useIntake(
  types: GetMyTicketFormResponse["types"],
  onSubmit: NewTicketFormProps["onSubmit"],
) {
  const { t } = useTranslation("quills");
  const [choice, setChoice] = useState<string>();
  const [answers, setAnswers] = useState(new Map<string, string | boolean>());
  const [error, setError] = useState("");
  const type =
    types.find((item) => item.id === choice) ??
    types.find((item) => item.isDefault) ??
    types[0];
  function select(next: string) {
    setChoice(next);
    setError("");
    setAnswers(new Map());
  }
  function change(key: string, value: string | boolean) {
    setAnswers((current) => new Map(current).set(key, value));
    setError("");
  }
  async function submit(input: { title: string; description?: string }) {
    if (!type) return onSubmit(input);
    const entries = [];
    for (const field of type.fields) {
      const raw = answers.get(field.key);
      const value =
        field.type === "checkbox"
          ? raw === true
          : typeof raw === "string"
            ? raw.trim()
            : "";
      if (field.required && !value) {
        setError(t("ticketForms.requiredError", { label: field.label }));
        return;
      }
      if (value !== "") entries.push([field.key, value]);
    }
    return onSubmit({
      ...input,
      ticketTypeId: type.id,
      fieldValues: Object.fromEntries(entries),
    });
  }
  return { type, select, change, answers, error, submit };
}
