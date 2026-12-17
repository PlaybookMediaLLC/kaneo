import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/menu";
import { authClient } from "@/lib/auth-client";
import { PasskeyDialog, type KeyAction } from "./passkey-dialog";

export function PasskeySettings({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const { data, isPending, error, refetch } = authClient.useListPasskeys();
  const [action, setAction] = useState<KeyAction | null>(null);
  const keys = data?.filter((key) => key.userId === userId);
  return (
    <SettingsSection
      title={t("auth:passkey.title")}
      description={t("auth:passkey.description")}
    >
      {isPending && <p role="status">{t("auth:passkey.loading")}</p>}
      {error && (
        <p role="alert">
          {t("auth:passkey.loadError")}{" "}
          <Button variant="ghost" onClick={() => void refetch()}>
            {t("common:actions.retry")}
          </Button>
        </p>
      )}
      {keys?.map((key) => {
        const name = key.name || t("auth:passkey.unnamed");
        const last =
          "lastUsedAt" in key && typeof key.lastUsedAt === "string"
            ? new Date(key.lastUsedAt).toLocaleString()
            : t("auth:passkey.never");
        return (
          <div
            key={key.id}
            className="flex items-center justify-between gap-3 border-b pb-3 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{name}</p>
              <p className="text-muted-foreground text-xs">
                {t("auth:passkey.dates", {
                  created: new Date(key.createdAt).toLocaleDateString(),
                  last,
                })}
              </p>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  aria-label={t("auth:passkey.actions", { name })}
                >
                  <Ellipsis />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() =>
                    setAction({ kind: "rename", id: key.id, name })
                  }
                >
                  {t("auth:passkey.rename")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() =>
                    setAction({ kind: "remove", id: key.id, name })
                  }
                >
                  {t("auth:passkey.remove")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      })}
      {window.PublicKeyCredential ? (
        <Button
          variant="outline"
          disabled={isPending || !!error}
          onClick={() => setAction({ kind: "add" })}
        >
          {t("auth:passkey.add")}
        </Button>
      ) : (
        <p className="text-muted-foreground text-sm">
          {t("auth:passkey.unsupported")}
        </p>
      )}
      {action && (
        <PasskeyDialog action={action} close={() => setAction(null)} />
      )}
    </SettingsSection>
  );
}
