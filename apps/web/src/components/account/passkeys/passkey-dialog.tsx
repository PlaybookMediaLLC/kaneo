import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export type KeyAction =
  | { kind: "add" }
  | { kind: "rename" | "remove"; id: string; name: string };
export function PasskeyDialog({
  action,
  close,
}: {
  action: KeyAction;
  close: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(action.kind === "add" ? "" : action.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const title =
    action.kind === "add"
      ? t("auth:passkey.add")
      : action.kind === "rename"
        ? t("auth:passkey.rename")
        : t("auth:passkey.remove");
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const result =
        action.kind === "add"
          ? await authClient.passkey.addPasskey({ name: name.trim() })
          : action.kind === "rename"
            ? await authClient.passkey.updatePasskey({
                id: action.id,
                name: name.trim(),
              })
            : await authClient.passkey.deletePasskey({ id: action.id });
      if (!result.error) close();
      else
        setError(
          "code" in result.error && result.error.code === "LAST_SIGN_IN_METHOD"
            ? t("auth:passkey.last")
            : t("auth:passkey.failed"),
        );
    } catch {
      setError(t("auth:passkey.failed"));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogPopup showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogPanel>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            {action.kind === "remove" ? (
              <p className="break-words text-sm">
                {t("auth:passkey.confirm", { name })}
              </p>
            ) : (
              <label className="grid gap-2 text-sm">
                {t("auth:passkey.name")}
                <Input
                  autoComplete="off"
                  maxLength={80}
                  required
                  value={name}
                  disabled={busy}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
            )}
            {error && (
              <p role="alert" className="text-destructive text-sm">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={close}
              >
                {t("common:actions.cancel")}
              </Button>
              <Button type="submit" disabled={busy || !name.trim()}>
                {title}
              </Button>
            </div>
          </form>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
