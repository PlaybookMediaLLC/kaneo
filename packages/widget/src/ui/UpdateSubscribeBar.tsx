import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { Icon } from "./Icon.js";
import { useAction } from "./useAction.js";
import { useT } from "./i18n/useT.js";
import type { ContactEmail, WidgetViewProps } from "./types.js";

export interface UpdateSubscribeBarProps {
  subscribed?: boolean;
  onSubscribe?: WidgetViewProps["onSubscribeUpdates"];
  contactEmail?: ContactEmail;
  onRequestContactEmail?: WidgetViewProps["onRequestContactEmail"];
  onConfirmContactEmail?: WidgetViewProps["onConfirmContactEmail"];
  offline?: boolean;
}

function SubscribeVerifyForm({
  formId,
  pendingEmail,
  busy,
  pending,
  onSubmitEmail,
  onSubmitCode,
  onSwitchAddress,
}: {
  formId: string;
  pendingEmail: string | null;
  busy: boolean;
  pending: boolean;
  onSubmitEmail: (address: string) => void;
  onSubmitCode: (code: string) => void;
  onSwitchAddress: () => void;
}) {
  const t = useT();
  const codeId = useId();
  const codeRef = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (pendingEmail) codeRef.current?.focus();
  }, [pendingEmail]);

  const handleEmail = (event: FormEvent) => {
    event.preventDefault();
    if (address.trim() && !busy) onSubmitEmail(address.trim());
  };
  const handleCode = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim() && !busy) onSubmitCode(code.trim());
  };
  if (pendingEmail) {
    return (
      <form id={formId} className="qb-subscribe-form" onSubmit={handleCode}>
        <label className="qb-subscribe-hint" htmlFor={codeId}>
          {t("Enter the code we sent to {email}", { email: pendingEmail })}
        </label>
        <div className="qb-subscribe-inputs">
          <input
            ref={codeRef}
            id={codeId}
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="123456"
            value={code}
            disabled={busy}
            onChange={(event) => setCode(event.target.value)}
          />
          <button type="submit" disabled={busy || !code.trim()}>
            {pending ? t("Checking…") : t("Confirm")}
          </button>
        </div>
        <button
          type="button"
          className="qb-text-button"
          disabled={busy}
          onClick={() => {
            setCode("");
            onSwitchAddress();
          }}
        >
          {t("Use another address")}
        </button>
      </form>
    );
  }
  return (
    <form id={formId} className="qb-subscribe-form" onSubmit={handleEmail}>
      <div className="qb-subscribe-inputs">
        <input
          type="email"
          aria-label={t("Your email")}
          placeholder={t("Your email")}
          value={address}
          disabled={busy}
          onChange={(event) => setAddress(event.target.value)}
        />
        <button type="submit" disabled={busy || !address.trim()}>
          {pending ? t("Sending…") : t("Send code")}
        </button>
      </div>
    </form>
  );
}

function SubscribeHeader({
  subscribed,
  direct,
  open,
  formId,
  busy,
  onToggle,
}: {
  subscribed: boolean;
  direct: boolean;
  open: boolean;
  formId: string;
  busy: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const label = subscribed
    ? t("Subscribed to updates")
    : t("Get updates by email");
  return (
    <button
      type="button"
      className="qb-subscribe-row"
      aria-pressed={direct ? subscribed : undefined}
      aria-expanded={direct ? undefined : open}
      aria-controls={direct || !open ? undefined : formId}
      disabled={busy}
      onClick={onToggle}
    >
      <span className="qb-subscribe-copy">
        {subscribed && <Icon name="check" />}
        {label}
      </span>
      <span className="qb-subscribe-pill" aria-hidden="true">
        {subscribed ? t("Subscribed") : t("Subscribe")}
      </span>
    </button>
  );
}

function useAutoSubscribe(
  ready: boolean,
  subscribed: boolean,
  onSubscribe: WidgetViewProps["onSubscribeUpdates"],
  run: (work: () => Promise<unknown>) => Promise<unknown>,
  clear: () => void,
) {
  useEffect(() => {
    if (!ready || !onSubscribe) return;
    clear();
    if (!subscribed) void run(() => onSubscribe(true));
  }, [ready, subscribed, onSubscribe, run, clear]);
}

function useVerifySubscribe({
  subscribed,
  onSubscribe,
  contactEmail,
  onRequestContactEmail,
  onConfirmContactEmail,
  run,
}: {
  subscribed: boolean;
  onSubscribe?: WidgetViewProps["onSubscribeUpdates"];
  contactEmail?: ContactEmail;
  onRequestContactEmail?: WidgetViewProps["onRequestContactEmail"];
  onConfirmContactEmail?: WidgetViewProps["onConfirmContactEmail"];
  run: (work: () => Promise<unknown>) => Promise<unknown>;
}) {
  const [open, setOpen] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [switched, setSwitched] = useState(false);
  const [autoSubscribe, setAutoSubscribe] = useState(false);

  useAutoSubscribe(autoSubscribe, subscribed, onSubscribe, run, () =>
    setAutoSubscribe(false),
  );

  const pendingEmail = switched
    ? sentTo
    : (sentTo ?? contactEmail?.pendingEmail ?? null);

  return {
    open,
    pendingEmail,
    toggleOpen: () => setOpen((value) => !value),
    submitEmail: (cleaned: string) =>
      void run(async () => {
        await onRequestContactEmail!(cleaned);
        setSentTo(cleaned.toLowerCase());
      }),
    submitCode: (cleaned: string) =>
      void run(async () => {
        if (!pendingEmail) return;
        await onConfirmContactEmail!(pendingEmail, cleaned);
        if (onSubscribe) await onSubscribe(true);
        else setAutoSubscribe(true);
        setOpen(false);
        setSentTo(null);
      }),
    switchAddress: () => {
      setSwitched(true);
      setSentTo(null);
    },
  };
}

export function UpdateSubscribeBar({
  subscribed,
  onSubscribe,
  contactEmail,
  onRequestContactEmail,
  onConfirmContactEmail,
  offline = false,
}: UpdateSubscribeBarProps) {
  const formId = useId();
  const action = useAction();
  const isSubscribed = Boolean(subscribed);
  const direct = Boolean(onSubscribe && subscribed !== undefined);
  const canVerify =
    !direct && Boolean(onRequestContactEmail && onConfirmContactEmail);
  const verify = useVerifySubscribe({
    subscribed: isSubscribed,
    onSubscribe,
    contactEmail,
    onRequestContactEmail,
    onConfirmContactEmail,
    run: action.run,
  });

  if (!direct && !canVerify) return null;

  const busy = offline || action.pending;

  return (
    <div
      className="qb-subscribe-bar"
      data-subscribed={isSubscribed ? "true" : undefined}
    >
      <SubscribeHeader
        subscribed={isSubscribed}
        direct={direct}
        open={verify.open}
        formId={formId}
        busy={busy}
        onToggle={() =>
          direct
            ? void action.run(() => onSubscribe!(!isSubscribed))
            : verify.toggleOpen()
        }
      />
      {canVerify && verify.open && (
        <SubscribeVerifyForm
          formId={formId}
          pendingEmail={verify.pendingEmail}
          busy={busy}
          pending={action.pending}
          onSubmitEmail={verify.submitEmail}
          onSubmitCode={verify.submitCode}
          onSwitchAddress={verify.switchAddress}
        />
      )}
      {action.error && (
        <p className="qb-form-error" role="alert">
          {action.error}
        </p>
      )}
    </div>
  );
}
