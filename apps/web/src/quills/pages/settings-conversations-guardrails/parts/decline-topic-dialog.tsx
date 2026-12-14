import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DeclineTopicItem } from "../../../api/team/decline-topics";
import {
  Button,
  Dialog,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  Textarea,
} from "../../../ui/upstream";

export interface DeclineTopicFormValues {
  slug: string;
  label: string;
  policy: "quote_only" | "always_handoff";
  examples: string[];
  enabled: boolean;
}

interface DeclineTopicDraft {
  slug: string;
  label: string;
  policy: "quote_only" | "always_handoff";
  examplesText: string;
  enabled: boolean;
}

export interface DeclineTopicDialogProps {
  open: boolean;
  topic: DeclineTopicItem | null;
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: DeclineTopicFormValues) => Promise<void>;
}

function parseExamples(text: string): string[] {
  return text
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter((entry) => entry.length >= 2)
    .slice(0, 25);
}

function initialDraft(topic: DeclineTopicItem | null): DeclineTopicDraft {
  return {
    slug: topic?.slug ?? "",
    label: topic?.label ?? "",
    policy: topic?.policy ?? "quote_only",
    examplesText: (topic?.examples ?? []).join("\n"),
    enabled: topic?.enabled ?? true,
  };
}

function DeclineTopicFields({
  id,
  isEditing,
  draft,
  onChange,
}: {
  id: string;
  isEditing: boolean;
  draft: DeclineTopicDraft;
  onChange: (next: DeclineTopicDraft) => void;
}) {
  const { t } = useTranslation("quills");
  const policyOptions = [
    {
      value: "quote_only",
      label: t("ai-studio.guardrails.decline.policies.quote_only"),
    },
    {
      value: "always_handoff",
      label: t("ai-studio.guardrails.decline.policies.always_handoff"),
    },
  ];

  return (
    <>
      {!isEditing ? (
        <Field>
          <FieldLabel htmlFor={`${id}-slug`}>
            {t("ai-studio.guardrails.decline.slug")}
          </FieldLabel>
          <Input
            id={`${id}-slug`}
            maxLength={64}
            required
            placeholder={t("ai-studio.guardrails.decline.slugPlaceholder")}
            value={draft.slug}
            onChange={(e) =>
              onChange({ ...draft, slug: e.target.value.toLowerCase() })
            }
          />
          <FieldDescription>
            {t("ai-studio.guardrails.decline.slugHelp")}
          </FieldDescription>
        </Field>
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-label`}>
          {t("ai-studio.guardrails.decline.label")}
        </FieldLabel>
        <Input
          id={`${id}-label`}
          maxLength={120}
          required
          placeholder={t("ai-studio.guardrails.decline.labelPlaceholder")}
          value={draft.label}
          onChange={(e) => onChange({ ...draft, label: e.target.value })}
        />
      </Field>
      <Field>
        <FieldLabel>{t("ai-studio.guardrails.decline.policy")}</FieldLabel>
        <Select
          items={policyOptions}
          value={draft.policy}
          onValueChange={(value) => {
            if (value === "quote_only" || value === "always_handoff") {
              onChange({ ...draft, policy: value });
            }
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {policyOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-examples`}>
          {t("ai-studio.guardrails.decline.examples")}
        </FieldLabel>
        <Textarea
          id={`${id}-examples`}
          rows={4}
          placeholder={t("ai-studio.guardrails.decline.examplesPlaceholder")}
          value={draft.examplesText}
          onChange={(e) => onChange({ ...draft, examplesText: e.target.value })}
        />
        <FieldDescription>
          {t("ai-studio.guardrails.decline.examplesHelp")}
        </FieldDescription>
      </Field>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
        <Label htmlFor={`${id}-enabled`}>{t("ai-studio.common.enabled")}</Label>
        <Switch
          id={`${id}-enabled`}
          checked={draft.enabled}
          onCheckedChange={(enabled) => onChange({ ...draft, enabled })}
        />
      </div>
    </>
  );
}

export function DeclineTopicDialog({
  open,
  topic,
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: DeclineTopicDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [draft, setDraft] = useState<DeclineTopicDraft>(() =>
    initialDraft(topic),
  );

  useEffect(() => {
    if (open) setDraft(initialDraft(topic));
  }, [open, topic]);

  const validSlug = topic ? true : /^[a-z0-9_-]{2,64}$/.test(draft.slug.trim());
  const canSubmit = validSlug && draft.label.trim().length >= 2 && !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void onSubmit({
      slug: draft.slug.trim(),
      label: draft.label.trim(),
      policy: draft.policy,
      examples: parseExamples(draft.examplesText),
      enabled: draft.enabled,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {topic
              ? t("ai-studio.guardrails.decline.editTitle")
              : t("ai-studio.guardrails.decline.createTitle")}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <DeclineTopicFields
              id={id}
              isEditing={Boolean(topic)}
              draft={draft}
              onChange={setDraft}
            />
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {t("ai-studio.common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {saving
                ? t("ai-studio.common.saving")
                : t("ai-studio.common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
