import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogPanel,
  DialogTitle,
} from "@/components/ui/dialog";
import { authClient } from "@/lib/auth-client";
import { AuthenticatorForm, type FactorAction } from "./authenticator-form";

export function TwoFactorSettings() {
  const { t } = useTranslation();
  const { data, refetch } = authClient.useSession();
  const [action, setAction] = useState<FactorAction | null>(null);
  const [locked, setLocked] = useState(false);
  if (!data || data.user.isAnonymous) return null;
  const enabled = data.user.twoFactorEnabled;
  const close = () => {
    setLocked(false);
    setAction(null);
    void refetch();
  };
  return (
    <SettingsSection
      title={t("auth:factor.title")}
      description={
        enabled ? t("auth:factor.enabled") : t("auth:factor.disabled")
      }
    >
      <div className="flex flex-wrap gap-2">
        {enabled ? (
          <>
            <Button variant="outline" onClick={() => setAction("regenerate")}>
              {t("auth:factor.regenerate")}
            </Button>
            <Button variant="outline" onClick={() => setAction("disable")}>
              {t("auth:factor.disable")}
            </Button>
          </>
        ) : (
          <Button onClick={() => setAction("enable")}>
            {t("auth:factor.enable")}
          </Button>
        )}
      </div>
      <Dialog
        open={action !== null}
        onOpenChange={(open) => {
          if (!open && !locked) close();
        }}
      >
        <DialogPopup showCloseButton={!locked}>
          <DialogHeader>
            <DialogTitle>{t("auth:factor.title")}</DialogTitle>
          </DialogHeader>
          <DialogPanel>
            {action && (
              <AuthenticatorForm
                key={data.user.id}
                action={action}
                lock={setLocked}
                done={close}
              />
            )}
          </DialogPanel>
        </DialogPopup>
      </Dialog>
    </SettingsSection>
  );
}
