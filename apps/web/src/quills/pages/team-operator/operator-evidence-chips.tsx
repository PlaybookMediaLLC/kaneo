import { useTranslation } from "react-i18next";
import { Badge } from "../../ui/upstream";
import { parseEvidenceRefs } from "./operator-types";

export interface OperatorEvidenceChipsProps {
  items: readonly Record<string, unknown>[];
  compact?: boolean;
}

export function OperatorEvidenceChips({
  items,
  compact = false,
}: OperatorEvidenceChipsProps) {
  const { t } = useTranslation("quills");
  const refs = parseEvidenceRefs(items);
  if (refs.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {!compact ? (
        <span className="text-[11px] font-medium text-muted-foreground">
          {t("operator.evidence.title")}:
        </span>
      ) : null}
      {refs.map((ref) => (
        <Badge
          key={`${ref.kind}:${ref.id}`}
          variant="outline"
          title={ref.detail ?? ref.id}
          className="max-w-full gap-1 text-[11px] font-normal"
        >
          <span className="font-medium text-muted-foreground">
            {t(`operator.evidence.kind.${ref.kind}`)}
          </span>
          <span className="truncate">{ref.label}</span>
        </Badge>
      ))}
    </div>
  );
}
