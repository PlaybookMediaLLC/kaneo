import { useTranslation } from "react-i18next";
import {
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/upstream";
import type { QaScorecardItem } from "./qa-types";

export interface QaGradeTargetFieldsProps {
  id: string;
  scorecards: QaScorecardItem[];
  selectedId: string;
  conversationId: string;
  conversationError?: string;
  onSelectScorecard: (nextId: string) => void;
  onConversationIdChange: (value: string) => void;
}

export function QaGradeTargetFields({
  id,
  scorecards,
  selectedId,
  conversationId,
  conversationError,
  onSelectScorecard,
  onConversationIdChange,
}: QaGradeTargetFieldsProps) {
  const { t } = useTranslation("quills");
  const options = scorecards.map((s) => ({ value: s.id, label: s.name }));

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${id}-scorecard`}>
          {t("qa-releases.qa.gradeDialog.scorecardLabel")}
        </FieldLabel>
        <Select
          items={options}
          value={selectedId}
          onValueChange={(nextId) => {
            if (nextId) onSelectScorecard(nextId);
          }}
        >
          <SelectTrigger id={`${id}-scorecard`}>
            <SelectValue
              placeholder={t("qa-releases.qa.gradeDialog.scorecardPlaceholder")}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {options.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field invalid={Boolean(conversationError)}>
        <FieldLabel htmlFor={`${id}-conversation`}>
          {t("qa-releases.qa.gradeDialog.conversationIdLabel")}
        </FieldLabel>
        <Input
          id={`${id}-conversation`}
          aria-invalid={Boolean(conversationError)}
          placeholder={t(
            "qa-releases.qa.gradeDialog.conversationIdPlaceholder",
          )}
          value={conversationId}
          onChange={(e) => onConversationIdChange(e.target.value)}
        />
        {conversationError ? (
          <p role="alert" className="text-xs text-destructive">
            {conversationError}
          </p>
        ) : null}
      </Field>
    </div>
  );
}
