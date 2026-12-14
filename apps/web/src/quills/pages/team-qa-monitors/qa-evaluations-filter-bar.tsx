import { ClipboardCheck } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Label,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "../../ui/upstream";
import {
  QA_CHANNEL_KEY,
  QA_CHANNELS,
  QA_REVIEW_STATUS_FILTERS,
  QA_REVIEW_STATUS_KEY,
  type QaReviewStatusFilter,
} from "./qa-constants";

export interface QaEvaluationsFilterBarProps {
  flaggedOnly: boolean;
  reviewStatus: QaReviewStatusFilter;
  channel: string;
  canUpdate: boolean;
  onFlaggedOnlyChange: (value: boolean) => void;
  onReviewStatusChange: (value: QaReviewStatusFilter) => void;
  onChannelChange: (value: string) => void;
  onOpenGradeDialog: () => void;
}

export function QaEvaluationsFilterBar({
  flaggedOnly,
  reviewStatus,
  channel,
  canUpdate,
  onFlaggedOnlyChange,
  onReviewStatusChange,
  onChannelChange,
  onOpenGradeDialog,
}: QaEvaluationsFilterBarProps) {
  const { t } = useTranslation("quills");
  const flaggedOnlyId = useId();
  const statusOptions = QA_REVIEW_STATUS_FILTERS.map((value) => ({
    value,
    label: t(QA_REVIEW_STATUS_KEY[value]),
  }));
  const channelOptions = [
    { value: "all", label: t("qa-releases.channels.all") },
    ...QA_CHANNELS.map((value) => ({
      value,
      label: t(QA_CHANNEL_KEY[value]),
    })),
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm">
          <Switch
            id={flaggedOnlyId}
            checked={flaggedOnly}
            onCheckedChange={(checked) => onFlaggedOnlyChange(checked)}
          />
          <Label
            htmlFor={flaggedOnlyId}
            className="cursor-pointer text-xs font-medium"
          >
            {t("qa-releases.qa.filters.flaggedOnly")}
          </Label>
        </div>
        <Select
          items={statusOptions}
          value={reviewStatus}
          onValueChange={(value) => {
            if (value) onReviewStatusChange(value as QaReviewStatusFilter);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-40"
            aria-label={t("qa-releases.qa.filters.reviewStatusLabel")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {statusOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          items={channelOptions}
          value={channel}
          onValueChange={(value) => {
            if (value) onChannelChange(value);
          }}
        >
          <SelectTrigger
            size="sm"
            className="w-40"
            aria-label={t("qa-releases.qa.filters.channelLabel")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {channelOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      {canUpdate ? (
        <Button type="button" size="sm" onClick={onOpenGradeDialog}>
          <ClipboardCheck className="size-3.5" aria-hidden="true" />
          {t("qa-releases.qa.evaluations.gradeButton")}
        </Button>
      ) : null}
    </div>
  );
}
