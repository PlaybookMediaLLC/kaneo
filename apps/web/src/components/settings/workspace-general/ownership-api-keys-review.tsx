import { KeyRoundIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { OwnershipTransferApiKey } from "@/fetchers/workspace/ownership-transfer";
import { formatDateMedium } from "@/lib/format";

type OwnershipApiKeysReviewProps = {
  apiKeys: OwnershipTransferApiKey[];
  revokeOldOwnerTokens: boolean;
  onRevokeChange: (checked: boolean) => void;
};

export function OwnershipApiKeysReview({
  apiKeys,
  revokeOldOwnerTokens,
  onRevokeChange,
}: OwnershipApiKeysReviewProps) {
  const { t } = useTranslation();
  const checkboxId = useId();

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-muted-foreground">
        {t("settings:workspaceGeneral.transferOwnership.adminRoleNote")}
      </p>
      <div className="rounded-md border border-border/70 bg-muted/30 p-3 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
          <KeyRoundIcon className="size-3.5 text-muted-foreground" />
          <span>
            {t("settings:workspaceGeneral.transferOwnership.apiKeysHeading", {
              count: apiKeys.length,
            })}
          </span>
        </div>
        {apiKeys.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {t("settings:workspaceGeneral.transferOwnership.apiKeysEmpty")}
          </p>
        ) : (
          <ul className="max-h-32 overflow-y-auto space-y-1.5">
            {apiKeys.map((key) => (
              <li
                key={key.id}
                className="flex items-center justify-between gap-2 text-xs"
              >
                <span className="truncate font-medium">
                  {key.name ||
                    t(
                      "settings:workspaceGeneral.transferOwnership.apiKeysKeyFallback",
                    )}
                  {key.start ? (
                    <span className="ms-1.5 font-mono text-muted-foreground">
                      {key.start}…
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-muted-foreground">
                  {key.lastRequest
                    ? t(
                        "settings:workspaceGeneral.transferOwnership.apiKeysLastUsed",
                        { date: formatDateMedium(key.lastRequest) },
                      )
                    : t(
                        "settings:workspaceGeneral.transferOwnership.apiKeysNeverUsed",
                      )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex items-start gap-2.5 pt-1">
        <Checkbox
          id={checkboxId}
          checked={revokeOldOwnerTokens}
          onCheckedChange={(checked) => onRevokeChange(Boolean(checked))}
        />
        <div className="space-y-0.5">
          <Label htmlFor={checkboxId} className="text-xs font-medium leading-4">
            {t("settings:workspaceGeneral.transferOwnership.revokeTokensLabel")}
          </Label>
          <p className="text-xs text-muted-foreground">
            {t("settings:workspaceGeneral.transferOwnership.revokeTokensHint")}
          </p>
        </div>
      </div>
    </div>
  );
}
