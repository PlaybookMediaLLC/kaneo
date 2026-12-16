import { useTranslation } from "react-i18next";
import type { Overview } from "../use-overview";
export function RetryExtras({
  source: { settings, counts },
}: {
  source: Overview;
}) {
  const { t } = useTranslation("quills");
  if (!settings.error && !counts.error) return null;
  return (
    <button
      type="button"
      className="desk-link justify-self-start"
      onClick={() => {
        if (settings.error) void settings.refetch();
        if (counts.error) void counts.refetch();
      }}
    >
      {t("team.desk.retry")}
    </button>
  );
}
