import { useTranslation } from "react-i18next";
import { ToggleGroup, ToggleGroupItem } from "../../../ui/upstream";
import type { GuidanceAgentFilter } from "../guardrails.type";

export interface GuidanceFilterToggleProps {
  filter: GuidanceAgentFilter;
  onChange: (next: GuidanceAgentFilter) => void;
}

export function GuidanceFilterToggle({
  filter,
  onChange,
}: GuidanceFilterToggleProps) {
  const { t } = useTranslation("quills");
  return (
    <ToggleGroup
      value={[filter]}
      aria-label={t("ai-studio.guardrails.guidance.filterLabel")}
      onValueChange={(next) => {
        const picked = next[0] as GuidanceAgentFilter | undefined;
        if (picked) onChange(picked);
      }}
    >
      <ToggleGroupItem value="all">{t("ai-studio.common.all")}</ToggleGroupItem>
      <ToggleGroupItem value="agent">
        {t("ai-studio.common.agent")}
      </ToggleGroupItem>
      <ToggleGroupItem value="copilot">
        {t("ai-studio.common.copilot")}
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
