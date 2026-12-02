import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import { FormSelect } from "../../../ui/form-select";
import { PortalForm } from "../../../ui/portal-form";
import { Field, FieldLabel, Input } from "../../../ui/upstream";
import {
  buildImapSchema,
  type ImapMailboxValues,
} from "../imap-mailbox-schema";

export type { ImapMailboxValues };

export interface ImapMailboxFormProps {
  canCreateShared: boolean;
  initialValues?: Partial<ImapMailboxValues>;
  onSubmit: (values: ImapMailboxValues) => Promise<PortalProblem | void>;
}

interface ImapFieldOpts {
  baseId: string;
  register: (name: keyof ImapMailboxValues) => Record<string, unknown>;
  registerNumber: (name: "imapPort" | "smtpPort") => Record<string, unknown>;
  errors: Partial<Record<keyof ImapMailboxValues, { message?: string }>>;
  t: (key: string) => string;
}

function renderImapInput(opts: {
  id: string;
  label: string;
  error?: string;
  type?: string;
  autoComplete?: string;
  inputProps: Record<string, unknown>;
}) {
  return (
    <Field invalid={Boolean(opts.error)}>
      <FieldLabel htmlFor={opts.id}>{opts.label}</FieldLabel>
      <Input
        id={opts.id}
        type={opts.type}
        autoComplete={opts.autoComplete}
        aria-invalid={Boolean(opts.error)}
        {...opts.inputProps}
      />
      {opts.error ? (
        <p role="alert" className="text-sm text-destructive">
          {String(opts.error)}
        </p>
      ) : null}
    </Field>
  );
}

function renderImapServerFields(opts: ImapFieldOpts) {
  const { baseId, register, registerNumber, errors, t } = opts;
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {renderImapInput({
          id: `${baseId}-host`,
          label: t("settings-conversations.email.mailboxes.imapHost"),
          error: errors.imapHost?.message,
          inputProps: register("imapHost"),
        })}
        {renderImapInput({
          id: `${baseId}-port`,
          label: t("settings-conversations.email.mailboxes.imapPort"),
          error: errors.imapPort?.message,
          type: "number",
          inputProps: registerNumber("imapPort"),
        })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {renderImapInput({
          id: `${baseId}-smtp`,
          label: t("settings-conversations.email.mailboxes.smtpHost"),
          error: errors.smtpHost?.message,
          inputProps: register("smtpHost"),
        })}
        {renderImapInput({
          id: `${baseId}-smtp-port`,
          label: t("settings-conversations.email.mailboxes.smtpPort"),
          error: errors.smtpPort?.message,
          type: "number",
          inputProps: registerNumber("smtpPort"),
        })}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {renderImapInput({
          id: `${baseId}-user`,
          label: t("settings-conversations.email.mailboxes.username"),
          error: errors.username?.message,
          inputProps: register("username"),
        })}
        {renderImapInput({
          id: `${baseId}-pass`,
          label: t("settings-conversations.email.mailboxes.password"),
          error: errors.password?.message,
          type: "password",
          autoComplete: "new-password",
          inputProps: register("password"),
        })}
      </div>
    </>
  );
}

/** IMAP/SMTP mailbox connection form using PortalForm. */
export function ImapMailboxForm({
  canCreateShared,
  initialValues,
  onSubmit,
}: ImapMailboxFormProps) {
  const { t } = useTranslation("quills");
  const baseId = useId();
  const kindOptions: readonly { value: "shared" | "private"; label: string }[] =
    canCreateShared
      ? [
          {
            value: "shared",
            label: t("settings-conversations.email.mailboxes.shared"),
          },
          {
            value: "private",
            label: t("settings-conversations.email.mailboxes.private"),
          },
        ]
      : [
          {
            value: "private",
            label: t("settings-conversations.email.mailboxes.private"),
          },
        ];

  return (
    <PortalForm
      schema={buildImapSchema(t)}
      defaultValues={{
        accountKind: canCreateShared ? "shared" : "private",
        emailAddress: "",
        displayName: "",
        imapHost: "",
        imapPort: 993,
        smtpHost: "",
        smtpPort: 465,
        username: "",
        password: "",
        ...initialValues,
      }}
      submitKey="settings-conversations.email.mailboxes.imapSubmit"
      className="max-w-none gap-3 px-6 pb-6 [&_button[type=submit]]:self-end"
      onSubmit={onSubmit}
    >
      {(form) => (
        <>
          <FormSelect
            control={form.control}
            name="accountKind"
            label={t("settings-conversations.email.mailboxes.accountKind")}
            options={kindOptions}
          />
          {renderImapInput({
            id: `${baseId}-email`,
            label: t("settings-conversations.email.mailboxes.emailAddress"),
            error: form.formState.errors.emailAddress?.message,
            type: "email",
            inputProps: form.register("emailAddress"),
          })}
          {renderImapServerFields({
            baseId,
            register: (name) => form.register(name),
            registerNumber: (name) =>
              form.register(name, { valueAsNumber: true }),
            errors: form.formState.errors,
            t,
          })}
        </>
      )}
    </PortalForm>
  );
}
