import { useTranslation } from "react-i18next";
import type { Overview } from "../use-overview";
export interface RetryExtrasProps {
  source: Overview;
}

export function RetryExtras({
  source: { settings, counts },
}: RetryExtrasProps) {
  const { t } = useTranslation("quills");
  if (!settings.error && !counts.error) return null;
  return (
    <button
      type="button"
      className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline justify-self-start"
      onClick={() => {
        if (settings.error) void settings.refetch();
        if (counts.error) void counts.refetch();
      }}
    >
      {t("team.desk.retry")}
    </button>
  );
}
