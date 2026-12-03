import { useTranslation } from "react-i18next";
import { Button } from "../../../ui/upstream";

export interface PresetActionsProps {
  activePreset: "solo_founder" | "full" | null;
  loading: boolean;
  onChoose: (preset: "solo_founder" | "full") => void;
}

/** Preset mode buttons (`solo_founder` vs `full`) rendered inside the launch checklist. */
export function PresetActions({
  activePreset,
  loading,
  onChoose,
}: PresetActionsProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      <Button
        type="button"
        size="xs"
        aria-pressed={activePreset === "solo_founder"}
        variant={activePreset === "solo_founder" ? "default" : "outline"}
        loading={loading}
        onClick={() => onChoose("solo_founder")}
      >
        {t("team.home.start.presetSolo")}
      </Button>
      <Button
        type="button"
        size="xs"
        aria-pressed={activePreset === "full"}
        variant={activePreset === "full" ? "default" : "outline"}
        loading={loading}
        onClick={() => onChoose("full")}
      >
        {t("team.home.start.presetFull")}
      </Button>
    </div>
  );
}
