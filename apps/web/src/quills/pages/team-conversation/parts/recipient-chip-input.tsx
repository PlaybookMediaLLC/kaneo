import { X } from "lucide-react";
import { useId, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input, Label } from "../../../ui/upstream";

export interface RecipientChipInputProps {
  label: string;
  values: readonly string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseRecipientTokens(raw: string, values: readonly string[]) {
  const tokens = raw
    .split(/[\s,;]+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  const existing = new Set(values.map((v) => v.toLowerCase()));
  const added: string[] = [];
  const invalid: string[] = [];
  for (const email of tokens) {
    if (!EMAIL_RE.test(email)) {
      invalid.push(email);
    } else if (!existing.has(email)) {
      existing.add(email);
      added.push(email);
    }
  }
  return { added, invalid };
}

function renderRecipientChip(props: {
  email: string;
  disabled?: boolean;
  removeLabel: string;
  onRemove: () => void;
}) {
  return (
    <span
      key={props.email}
      className="inline-flex items-center gap-1 rounded-full border border-border bg-muted/60 ps-2 pe-0.5 text-xs text-foreground"
    >
      <span className="max-w-48 truncate">{props.email}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        disabled={props.disabled}
        aria-label={props.removeLabel}
        onClick={props.onRemove}
        className="size-6 rounded-full text-muted-foreground"
      >
        <X className="size-3" aria-hidden="true" />
      </Button>
    </span>
  );
}

/** Accessible WCAG 2.2 AA email recipient chip editor (To/CC/BCC). */
export function RecipientChipInput({
  label,
  values,
  disabled,
  onChange,
}: RecipientChipInputProps) {
  const { t } = useTranslation("quills");
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const commit = (raw: string): boolean => {
    const { added, invalid } = parseRecipientTokens(raw, values);
    if (added.length) {
      onChange([...values, ...added]);
      setAnnouncement(
        t("team-conversations.mailbox.recipientAdded", {
          email: added.join(", "),
        }),
      );
    }
    if (invalid.length) {
      setError(t("team-conversations.mailbox.invalidEmail"));
      setDraft(invalid.join(", "));
      return false;
    }
    setError(null);
    setDraft("");
    return true;
  };

  const remove = (email: string) => {
    onChange(values.filter((item) => item !== email));
    setAnnouncement(
      t("team-conversations.mailbox.recipientRemoved", { email }),
    );
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" || event.key === "," || event.key === ";") {
      event.preventDefault();
      event.stopPropagation();
      commit(draft);
      return;
    }
    if (event.key === "Tab" && draft.trim() && !commit(draft)) {
      event.preventDefault();
      return;
    }
    if (event.key === "Backspace" && !draft && values.length > 0) {
      event.preventDefault();
      remove(values[values.length - 1]!);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 px-3 py-1.5 text-xs">
      <Label
        htmlFor={inputId}
        className="w-8 shrink-0 text-xs font-medium text-muted-foreground"
      >
        {label}
      </Label>
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        {values.map((email) =>
          renderRecipientChip({
            email,
            disabled,
            removeLabel: t("team-conversations.mailbox.removeRecipient", {
              email,
            }),
            onRemove: () => remove(email),
          }),
        )}
        <Input
          unstyled
          id={inputId}
          type="text"
          inputMode="email"
          value={draft}
          disabled={disabled}
          placeholder={t("team-conversations.mailbox.addRecipient")}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(null);
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (/[\s,;]/.test(pasted)) {
              event.preventDefault();
              commit(draft ? `${draft} ${pasted}` : pasted);
            }
          }}
          onKeyDown={onKeyDown}
          onBlur={() => {
            if (draft.trim()) commit(draft);
          }}
          className="min-w-32 flex-1 [&_input]:h-auto [&_input]:px-0 [&_input]:py-0.5 [&_input]:text-xs [&_input]:leading-normal"
        />
      </div>
      {error ? (
        <p id={errorId} role="alert" className="w-full ps-9 text-destructive">
          {error}
        </p>
      ) : null}
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </div>
  );
}
