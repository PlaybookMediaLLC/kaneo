import { useRef } from "react";
import { useTranslation } from "react-i18next";
import type { GetEmailAutoAckResponse } from "../../../api/team/get-email-auto-ack";
import { useBlocker } from "@tanstack/react-router";
import {
  ConfirmDialog,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../../ui/upstream";

export type AckTemplateFieldsProps = {
  dirty: boolean;
  settings: GetEmailAutoAckResponse;
  subject: string;
  body: string;
  edit: (patch: { subject?: string; body?: string }) => void;
};
function useTemplateEditor({ settings, edit, dirty }: AckTemplateFieldsProps) {
  const { t } = useTranslation("quills");
  const input = useRef<HTMLInputElement>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const target = useRef<"subject" | "body">("body");
  const blocker = useBlocker({
    disabled: !dirty,
    shouldBlockFn: () => true,
    withResolver: true,
  });
  const conversation = {
    subject: t("settings-conversations.email.autoAck.example"),
    reference: "#AZ12ED",
  };
  const sample: Record<string, Record<string, string>> = {
    customer: { name: "Ada" },
    workspace: { name: "Acme" },
    conversation,
    officeHours: { nextOpen: settings.nextOpening },
    helpCenter: { url: "https://help.example.test" },
  };
  const preview = (template: string) =>
    template
      .replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, key: string) => {
        if (!settings.variables.includes(key)) return "";
        const [entity, field] = key.split(".");
        return entity && field ? (sample[entity]?.[field] ?? "") : "";
      })
      .replace(/[ \t]+/g, " ")
      .trim();
  const insert = (key: string) => {
    const field = target.current === "subject" ? input.current : text.current;
    if (!field || !key) return;
    const index = field.selectionStart ?? field.value.length;
    const token = "{{" + key + "}}";
    const next =
      field.value.slice(0, index) +
      token +
      field.value.slice(field.selectionEnd ?? index);
    if (next.length > field.maxLength) return;
    edit({ [target.current]: next });
    field.focus();
    requestAnimationFrame(() =>
      field.setSelectionRange(index + token.length, index + token.length),
    );
  };
  const focus = (field: "subject" | "body") => {
    target.current = field;
  };
  return { t, conversation, blocker, preview, input, text, focus, insert };
}

export function AckTemplateFields(props: AckTemplateFieldsProps) {
  const { settings, subject, body, edit } = props;
  const { t, conversation, blocker, preview, input, text, focus, insert } =
    useTemplateEditor(props);
  const variableItems = settings.variables.map((key) => ({
    value: key,
    label: key,
  }));
  return (
    <>
      <Label className="grid gap-1">
        {t("settings-conversations.email.autoAck.subject")}
        <Input
          ref={input}
          maxLength={200}
          placeholder={t("settings-conversations.email.autoAck.original")}
          value={subject}
          onFocus={() => focus("subject")}
          onChange={(event) => edit({ subject: event.target.value })}
        />
      </Label>
      <Label className="grid gap-1">
        {t("settings-conversations.email.autoAck.body")}
        <Textarea
          ref={text}
          maxLength={2000}
          rows={5}
          value={body}
          onFocus={() => focus("body")}
          onChange={(event) => edit({ body: event.target.value })}
        />
      </Label>
      <Select
        items={variableItems}
        value={null}
        onValueChange={(value) => {
          if (value) insert(value);
        }}
      >
        <SelectTrigger
          aria-label={t("settings-conversations.email.autoAck.insert")}
          className="w-fit max-w-full"
        >
          <SelectValue
            placeholder={t("settings-conversations.email.autoAck.insert")}
          />
        </SelectTrigger>
        <SelectContent alignItemWithTrigger={false} finalFocus={false}>
          <SelectGroup>
            {variableItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      <section
        className="grid gap-2 rounded-lg bg-muted/50 p-4 wrap-anywhere"
        aria-label={t("settings-conversations.email.autoAck.preview")}
      >
        <h4 className="text-xs font-medium text-muted-foreground">
          {t("settings-conversations.email.autoAck.preview")}
        </h4>
        <strong className="font-medium">
          {preview(subject) ||
            t("settings-conversations.email.autoAck.reply", {
              subject: conversation.subject,
            })}
        </strong>
        <p className="whitespace-pre-wrap">{preview(body)}</p>
      </section>
      <ConfirmDialog
        open={blocker.status === "blocked"}
        title={t("settings-conversations.email.autoAck.leave")}
        description={t("settings-conversations.email.autoAck.unsaved")}
        confirmLabel={t("settings-conversations.email.autoAck.reset")}
        onOpenChange={(open) => {
          if (!open) blocker.reset?.();
        }}
        onConfirm={() => blocker.proceed?.()}
      />
    </>
  );
}
