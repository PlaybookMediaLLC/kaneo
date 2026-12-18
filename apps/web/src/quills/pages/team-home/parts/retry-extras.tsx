import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";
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
    <Button
      type="button"
      variant="link"
      size="sm"
      className="h-auto justify-self-start p-0 text-muted-foreground hover:text-foreground"
      onClick={() => {
        if (settings.error) void settings.refetch();
        if (counts.error) void counts.refetch();
      }}
    >
      {t("team.desk.retry")}
    </Button>
  );
}
