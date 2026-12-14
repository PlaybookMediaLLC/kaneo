import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { QaScorecardItem } from "../../api/team/qa-monitors";
import {
  Button,
  Checkbox,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Field,
  FieldLabel,
  Input,
  Label,
  Switch,
  Textarea,
} from "../../ui/upstream";
import { clampNumber, QA_CHANNELS, slugifyCriterionId } from "./qa-constants";
import {
  createEmptyCriterion,
  QaCriteriaBuilder,
  type CriterionDraft,
} from "./qa-criteria-builder";

export interface ScorecardFormValues {
  name: string;
  description: string | null;
  channels: string[];
  passThreshold: number;
  autoGrade: boolean;
  enabled: boolean;
  criteria: Array<{
    id: string;
    name: string;
    description: string;
    weight: number;
    passThreshold: number;
    critical?: boolean;
  }>;
}

export interface QaScorecardDialogProps {
  open: boolean;
  scorecard: QaScorecardItem | null;
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: ScorecardFormValues) => Promise<void>;
}

interface ScorecardFormDraft {
  name: string;
  description: string;
  channels: string[];
  passThreshold: number;
  autoGrade: boolean;
  enabled: boolean;
  criteria: CriterionDraft[];
}

function initialDraft(scorecard: QaScorecardItem | null): ScorecardFormDraft {
  if (!scorecard) {
    return {
      name: "",
      description: "",
      channels: [],
      passThreshold: 75,
      autoGrade: true,
      enabled: true,
      criteria: [createEmptyCriterion(1)],
    };
  }
  return {
    name: scorecard.name,
    description: scorecard.description ?? "",
    channels: [...scorecard.channels],
    passThreshold: scorecard.passThreshold,
    autoGrade: scorecard.autoGrade,
    enabled: scorecard.enabled,
    criteria:
      scorecard.criteria.length > 0
        ? scorecard.criteria.map((c, index) => ({
            key: `${c.id}-${index}`,
            id: c.id,
            name: c.name,
            description: c.description,
            weight: c.weight,
            passThreshold: c.passThreshold,
            critical: Boolean(c.critical),
          }))
        : [createEmptyCriterion(1)],
  };
}

function ScorecardToggleCards({
  id,
  autoGrade,
  enabled,
  onChange,
}: {
  id: string;
  autoGrade: boolean;
  enabled: boolean;
  onChange: (patch: Partial<ScorecardFormDraft>) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div className="space-y-0.5">
          <Label htmlFor={`${id}-auto-grade`} className="text-xs font-medium">
            {t("qa-releases.qa.scorecardDialog.autoGradeLabel")}
          </Label>
          <p className="text-[11px] text-muted-foreground">
            {t("qa-releases.qa.scorecardDialog.autoGradeHelp")}
          </p>
        </div>
        <Switch
          id={`${id}-auto-grade`}
          checked={autoGrade}
          onCheckedChange={(next) => onChange({ autoGrade: next })}
        />
      </div>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
        <div className="space-y-0.5">
          <Label htmlFor={`${id}-enabled`} className="text-xs font-medium">
            {t("qa-releases.qa.scorecardDialog.enabledLabel")}
          </Label>
          <p className="text-[11px] text-muted-foreground">
            {t("qa-releases.qa.scorecardDialog.enabledHelp")}
          </p>
        </div>
        <Switch
          id={`${id}-enabled`}
          checked={enabled}
          onCheckedChange={(next) => onChange({ enabled: next })}
        />
      </div>
    </div>
  );
}

function ScorecardMetaFields({
  id,
  draft,
  onChange,
}: {
  id: string;
  draft: ScorecardFormDraft;
  onChange: (patch: Partial<ScorecardFormDraft>) => void;
}) {
  const { t } = useTranslation("quills");
  const toggleChannel = (channel: string, checked: boolean) => {
    const next = checked
      ? [...draft.channels, channel]
      : draft.channels.filter((c) => c !== channel);
    onChange({ channels: next });
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
        <Field>
          <FieldLabel htmlFor={`${id}-name`}>
            {t("qa-releases.qa.scorecardDialog.nameLabel")}
          </FieldLabel>
          <Input
            id={`${id}-name`}
            required
            maxLength={120}
            placeholder={t("qa-releases.qa.scorecardDialog.namePlaceholder")}
            value={draft.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-threshold`}>
            {t("qa-releases.qa.scorecardDialog.passThresholdLabel")}
          </FieldLabel>
          <Input
            id={`${id}-threshold`}
            type="number"
            min={0}
            max={100}
            value={draft.passThreshold}
            onChange={(e) =>
              onChange({
                passThreshold: clampNumber(Number(e.target.value), 0, 100),
              })
            }
          />
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-description`}>
          {t("qa-releases.qa.scorecardDialog.descriptionLabel")}
        </FieldLabel>
        <Textarea
          id={`${id}-description`}
          rows={2}
          maxLength={1000}
          placeholder={t(
            "qa-releases.qa.scorecardDialog.descriptionPlaceholder",
          )}
          value={draft.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </Field>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">
          {t("qa-releases.qa.scorecardDialog.channelsLabel")}
        </p>
        <div className="flex flex-wrap gap-3">
          {QA_CHANNELS.map((channel) => (
            <div key={channel} className="flex items-center gap-1.5 text-xs">
              <Checkbox
                id={`${id}-channel-${channel}`}
                checked={draft.channels.includes(channel)}
                onCheckedChange={(checked) =>
                  toggleChannel(channel, checked === true)
                }
              />
              <Label
                htmlFor={`${id}-channel-${channel}`}
                className="cursor-pointer text-xs font-normal"
              >
                {t(`qa-releases.channels.${channel}`)}
              </Label>
            </div>
          ))}
        </div>
      </div>
      <ScorecardToggleCards
        id={id}
        autoGrade={draft.autoGrade}
        enabled={draft.enabled}
        onChange={onChange}
      />
    </div>
  );
}

function normalizeCriteria(
  criteria: CriterionDraft[],
): ScorecardFormValues["criteria"] {
  const usedIds = new Set<string>();
  return criteria.map((c, index) => {
    const baseId = c.id.trim() || slugifyCriterionId(c.name, index);
    let uniqueId = baseId;
    let suffix = 2;
    while (usedIds.has(uniqueId)) {
      uniqueId = `${baseId.slice(0, 56)}_${suffix}`;
      suffix += 1;
    }
    usedIds.add(uniqueId);
    return {
      id: uniqueId,
      name: c.name.trim(),
      description: c.description.trim(),
      weight: c.weight,
      passThreshold: c.passThreshold,
      ...(c.critical ? { critical: true } : {}),
    };
  });
}

export function QaScorecardDialog({
  open,
  scorecard,
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: QaScorecardDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [draft, setDraft] = useState<ScorecardFormDraft>(() =>
    initialDraft(scorecard),
  );

  useEffect(() => {
    if (open) setDraft(initialDraft(scorecard));
  }, [open, scorecard]);

  const validCriteria = draft.criteria.every((c) => c.name.trim().length > 0);
  const canSubmit =
    draft.name.trim().length > 0 &&
    draft.criteria.length > 0 &&
    validCriteria &&
    !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    void onSubmit({
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      channels: draft.channels,
      passThreshold: draft.passThreshold,
      autoGrade: draft.autoGrade,
      enabled: draft.enabled,
      criteria: normalizeCriteria(draft.criteria),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {scorecard
              ? t("qa-releases.qa.scorecardDialog.editTitle")
              : t("qa-releases.qa.scorecardDialog.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {t("qa-releases.qa.scorecardDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-5">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <ScorecardMetaFields
              id={id}
              draft={draft}
              onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
            />
            <QaCriteriaBuilder
              criteria={draft.criteria}
              onChange={(criteria) =>
                setDraft((prev) => ({ ...prev, criteria }))
              }
            />
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              {t("qa-releases.common.cancel")}
            </Button>
            <Button type="submit" size="sm" disabled={!canSubmit}>
              {saving
                ? t("qa-releases.common.saving")
                : t("qa-releases.common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
