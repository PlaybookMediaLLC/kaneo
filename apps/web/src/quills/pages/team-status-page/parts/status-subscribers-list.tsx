import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ListStatusSubscribersResponse } from "../../../api/team/list-status-subscribers";
import { Button, StatusBadge } from "../../../ui/upstream";

type SubscriberRow = ListStatusSubscribersResponse["subscribers"][number];

export interface StatusSubscribersListProps {
  subscribers: SubscriberRow[];
  onRemove: (principalId: string) => void;
}

export function StatusSubscribersList({
  subscribers,
  onRemove,
}: StatusSubscribersListProps) {
  const { t } = useTranslation("quills");
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {subscribers.length === 0 ? (
        <li className="p-3 text-xs text-muted-foreground">
          {t("content-admin.status.subscribers.empty")}
        </li>
      ) : (
        subscribers.map((sub) => (
          <li
            key={sub.id}
            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {sub.email ?? sub.displayName ?? sub.principalId}
              </p>
              <p className="text-xs text-muted-foreground">{sub.scope}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={sub.unsubscribedAt ? "neutral" : "success"}>
                {sub.unsubscribedAt
                  ? t("content-admin.status.subscribers.unsubscribed")
                  : t("content-admin.status.subscribers.active")}
              </StatusBadge>
              {!sub.unsubscribedAt ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t("content-admin.common.delete")}
                  onClick={() => onRemove(sub.principalId)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          </li>
        ))
      )}
    </ul>
  );
}
