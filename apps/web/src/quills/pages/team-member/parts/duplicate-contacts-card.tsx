import { GitMerge } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";

export interface DuplicateContactItem {
  primaryPrincipalId: string;
  duplicatePrincipalId: string;
  primaryName: string;
  duplicateName: string;
  reason: string;
}

export interface DuplicateContactsCardProps {
  principalId: string;
  items: ReadonlyArray<DuplicateContactItem>;
  onMerge: (otherId: string) => void;
}

export function DuplicateContactsCard({
  principalId,
  items,
  onMerge,
}: DuplicateContactsCardProps) {
  const { t } = useTranslation("quills");
  if (items.length === 0) return null;
  return (
    <div className="space-y-1.5 rounded-xl border border-border bg-card p-3 text-xs">
      <p className="font-medium">{t("team-members.identities.duplicates")}</p>
      {items.map((dup) => {
        const otherId =
          dup.primaryPrincipalId === principalId
            ? dup.duplicatePrincipalId
            : dup.primaryPrincipalId;
        const otherName =
          dup.primaryPrincipalId === principalId
            ? dup.duplicateName
            : dup.primaryName;
        return (
          <div
            key={otherId}
            className="flex items-center justify-between gap-2"
          >
            <span className="truncate">
              {t("team-members.identities.duplicateEntry", {
                name: otherName,
                reason: dup.reason.replace(/_/g, " "),
              })}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onMerge(otherId)}
            >
              <GitMerge className="size-3" aria-hidden="true" />
              {t("team-members.identities.mergeAction")}
            </Button>
          </div>
        );
      })}
    </div>
  );
}
