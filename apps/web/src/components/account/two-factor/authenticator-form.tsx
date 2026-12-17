import { QRCodeSVG } from "qrcode.react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { RecoveryCodes } from "./recovery-codes";

export type FactorAction = "enable" | "disable" | "regenerate";
type Setup = { totpURI: string; backupCodes: string[] };
type Props = {
  action: FactorAction;
  lock: (value: boolean) => void;
  done: () => void;
};

export function AuthenticatorForm({ action, lock, done }: Props) {
  const { t } = useTranslation();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const labels = {
    enable: t("auth:factor.enable"),
    disable: t("auth:factor.disable"),
    regenerate: t("auth:factor.regenerate"),
  };
  async function submit(form: HTMLFormElement) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    lock(true);
    setFailed(false);
    try {
      const fields = new FormData(form);
      const password = fields.get("password") || undefined;
      const code = String(fields.get("code") ?? "");
      if (setup) {
        const result = await authClient.twoFactor.verifyTotp({ code });
        if (result.error) throw result.error;
        setCodes(setup.backupCodes);
        setSetup(null);
        return;
      }
      if (action === "enable") {
        const result = await authClient.$fetch<Setup>("/two-factor/enable", {
          method: "POST",
          body: { password },
        });
        if (!result.data?.totpURI) throw result.error;
        setSetup(result.data);
        lock(false);
        return;
      }
      const path =
        action === "disable"
          ? "/two-factor/disable"
          : "/two-factor/generate-backup-codes";
      const result = await authClient.$fetch<{ backupCodes: string[] }>(path, {
        method: "POST",
        body: { password, code },
      });
      if (!result.data) throw result.error;
      if (action === "disable") done();
      else setCodes(result.data.backupCodes);
    } catch {
      setFailed(true);
      lock(false);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (codes) return <RecoveryCodes codes={codes} done={done} />;
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(e.currentTarget);
      }}
    >
      {setup ? (
        <>
          <p>{t("auth:factor.scan")}</p>
          <QRCodeSVG
            className="mx-auto"
            value={setup.totpURI}
            size={200}
            marginSize={4}
            title={t("auth:factor.scan")}
          />
        </>
      ) : (
        <label>
          {t("auth:factor.password")}
          <Input
            type="password"
            name="password"
            autoComplete="current-password"
          />
        </label>
      )}
      {(setup || action !== "enable") && (
        <label>
          {t("auth:factor.code")}
          <Input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{6}"
            autoComplete="one-time-code"
            maxLength={6}
            required
            onChange={(e) => {
              if (setup && e.target.value.length === 6)
                e.target.form?.requestSubmit();
            }}
          />
        </label>
      )}
      {failed && (
        <p role="alert" className="text-destructive">
          {t("auth:factor.settingsError")}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {setup ? t("auth:factor.verify") : labels[action]}
      </Button>
    </form>
  );
}
