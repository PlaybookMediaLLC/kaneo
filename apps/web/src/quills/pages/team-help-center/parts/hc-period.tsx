import { useTranslation } from "react-i18next";
import { Button, Checkbox } from "../../../ui/upstream";
export interface HcPeriodProps {
  days: string;
  setDays: (value: string) => void;
  unanswered: boolean;
  setUnanswered: (value: boolean) => void;
  least: boolean;
  setLeast: (value: boolean) => void;
  download?: () => void;
}
export function HcPeriod(props: HcPeriodProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex gap-1"
          role="group"
          aria-label={t("hcInsights.period")}
        >
          {["7", "30", "90"].map((days) => (
            <Button
              key={days}
              size="sm"
              variant={props.days === days ? "secondary" : "ghost"}
              aria-pressed={props.days === days}
              onClick={() => props.setDays(days)}
            >
              {t("hcInsights.days", { count: Number(days) })}
            </Button>
          ))}
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!props.download}
          onClick={props.download}
        >
          {t("hcInsights.download")}
        </Button>
      </div>
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-1.5">
          <Checkbox
            checked={props.unanswered}
            onCheckedChange={(value) => props.setUnanswered(Boolean(value))}
          />
          {t("hcInsights.unanswered")}
        </label>
        <label className="flex items-center gap-1.5">
          <Checkbox
            checked={props.least}
            onCheckedChange={(value) => props.setLeast(Boolean(value))}
          />
          {t("hcInsights.least")}
        </label>
      </div>
      <p className="text-xs text-muted-foreground">{t("hcInsights.history")}</p>
    </div>
  );
}
