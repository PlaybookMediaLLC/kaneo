import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { AuthPage } from "./auth-page";

export function TwoFactorChallenge({ destination }: { destination: string }) {
  const { t } = useTranslation();
  const [backup, setBackup] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  async function verify(value: string) {
    if (inFlight.current || !value.trim()) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const response = backup
        ? await authClient.twoFactor.verifyBackupCode({ code: value.trim() })
        : await authClient.twoFactor.verifyTotp({ code: value });
      if (!response.error) {
        window.location.replace(destination);
        return;
      }
      setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
      inFlight.current = false;
    }
  }
  const label = backup ? t("auth:factor.recovery") : t("auth:factor.code");
  return (
    <AuthPage title={t("auth:factor.title")} description={label}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void verify(code);
        }}
      >
        <Input
          aria-label={label}
          autoComplete="one-time-code"
          inputMode={backup ? "text" : "numeric"}
          maxLength={backup ? 80 : 6}
          value={code}
          onChange={(e) => {
            const next = backup
              ? e.target.value
              : e.target.value.replace(/\D/g, "");
            setCode(next);
            if (!backup && next.length === 6) void verify(next);
          }}
          disabled={busy}
          className="text-center font-mono tracking-widest"
        />
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t("auth:factor.failed")}
          </p>
        )}
        <Button
          type="submit"
          disabled={busy || (!backup && code.length !== 6) || !code.trim()}
        >
          {t("auth:factor.verify")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => {
            setBackup(!backup);
            setCode("");
            setFailed(false);
          }}
        >
          {backup ? t("auth:factor.useCode") : t("auth:factor.useRecovery")}
        </Button>
        <a className="text-center text-sm underline" href="/auth/sign-in">
          {t("auth:factor.restart")}
        </a>
      </form>
    </AuthPage>
  );
}
