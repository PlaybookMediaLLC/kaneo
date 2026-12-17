import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

type Props = {
  disabled: boolean;
  onChallenge: () => void;
  onSuccess: () => void;
};
export function PasskeySignIn({ disabled, onChallenge, onSuccess }: Props) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (!window.PublicKeyCredential) return null;
  async function signIn() {
    setBusy(true);
    setError(false);
    try {
      const { data, error } = await authClient.signIn.passkey();
      if (error || !data) setError(true);
      else if ("twoFactorRedirect" in data && data.twoFactorRedirect === true)
        onChallenge();
      else onSuccess();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-2 pt-3">
      <Button
        disabled={disabled || busy}
        variant="outline"
        type="button"
        onClick={() => void signIn()}
      >
        <KeyRound />
        {t("auth:passkey.signIn")}
      </Button>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {t("auth:passkey.failed")}
        </p>
      )}
    </div>
  );
}
