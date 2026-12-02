import { useId } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Field, FieldLabel, Input } from "../../../ui/upstream";

export type DomainValues = {
  domain: string;
  dkimSelector?: string | null;
};

export interface DomainFormProps {
  onSubmit: (values: DomainValues) => Promise<PortalProblem | void>;
}

/** Adds a custom email sending domain and optional DKIM selector for DNS verification. */
export function DomainForm({ onSubmit }: DomainFormProps) {
  const { t } = useTranslation("quills");
  const domainId = useId();
  const selectorId = useId();
  const schema = z.object({
    domain: z
      .string()
      .trim()
      .min(3, t("settings-conversations.email.domainInvalid"))
      .max(255),
    dkimSelector: z.string().trim().max(63).optional(),
  });
  return (
    <PortalForm
      schema={schema}
      defaultValues={{ domain: "", dkimSelector: "" }}
      submitKey="settings-conversations.add"
      className="max-w-none gap-4 px-6 pb-6 [&_button[type=submit]]:self-end"
      onSubmit={(values) =>
        onSubmit({
          domain: values.domain,
          dkimSelector: values.dkimSelector?.trim() || null,
        })
      }
    >
      {(form) => {
        const domainError = form.formState.errors.domain?.message;
        return (
          <>
            <Field invalid={Boolean(domainError)}>
              <FieldLabel htmlFor={domainId}>
                {t("settings-conversations.email.domainLabel")}
              </FieldLabel>
              <Input
                id={domainId}
                type="text"
                autoComplete="off"
                autoFocus
                placeholder={t(
                  "settings-conversations.email.domainPlaceholder",
                )}
                aria-invalid={Boolean(domainError)}
                {...form.register("domain")}
              />
              {domainError ? (
                <p role="alert" className="text-sm text-destructive">
                  {String(domainError)}
                </p>
              ) : null}
            </Field>
            <Field>
              <FieldLabel htmlFor={selectorId}>
                {t("settings-conversations.email.dkimSelectorLabel")}
              </FieldLabel>
              <Input
                id={selectorId}
                type="text"
                autoComplete="off"
                placeholder={t(
                  "settings-conversations.email.dkimSelectorPlaceholder",
                )}
                {...form.register("dkimSelector")}
              />
              <p className="text-xs text-muted-foreground">
                {t("settings-conversations.email.dkimSelectorHelp")}
              </p>
            </Field>
          </>
        );
      }}
    </PortalForm>
  );
}
