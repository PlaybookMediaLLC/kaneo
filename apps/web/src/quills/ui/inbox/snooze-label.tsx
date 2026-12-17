import { useTranslation } from "react-i18next";
import { wakeLabel } from "./snooze-time";

export interface SnoozeLabelProps {
  until: string | null;
}

export function SnoozeLabel({ until }: SnoozeLabelProps) {
  const { t, i18n } = useTranslation("quills");
  return (
    <span className="block truncate text-xs text-muted-foreground">
      {until ? (
        <time dateTime={until}>
          {t("team-conversations.wake.until", {
            time: wakeLabel(new Date(until), i18n.language),
          })}
        </time>
      ) : (
        t("team-conversations.wake.waiting")
      )}
    </span>
  );
}
