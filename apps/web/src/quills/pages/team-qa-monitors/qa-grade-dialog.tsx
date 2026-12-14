import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { QaScorecardItem } from "../../api/team/qa-monitors";
import {
  Badge,
  Button,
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Textarea,
} from "../../ui/upstream";
import { clampNumber } from "./qa-constants";

export interface GradeCriterionDraft {
  criterionId: string;
  score: number;
  passed: boolean;
  rationale: string;
}

export interface GradeConversationValues {
  scorecardId: string;
  conversationId: string;
  scores: GradeCriterionDraft[];
  summary: string | null;
}

export interface QaGradeDialogProps {
  open: boolean;
  scorecards: QaScorecardItem[];
  saving: boolean;
  errorMessage: string | null;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: GradeConversationValues) => Promise<void>;
}

type DraftMap = Record<string, { score: number; rationale: string }>;

function buildInitialScores(scorecard: QaScorecardItem | undefined): DraftMap {
  if (!scorecard) return {};
  return Object.fromEntries(
    scorecard.criteria.map((c) => [c.id, { score: 100, rationale: "" }]),
  );
}

function CriterionScoreList({
  scorecard,
  drafts,
  onScoreChange,
  onRationaleChange,
}: {
  scorecard: QaScorecardItem;
  drafts: DraftMap;
  onScoreChange: (criterionId: string, score: number) => void;
  onRationaleChange: (criterionId: string, rationale: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-medium text-muted-foreground">
        {t("qa-releases.qa.gradeDialog.scoresHeading")}
      </p>
      {scorecard.criteria.map((criterion) => {
        const entry = drafts[criterion.id] ?? { score: 100, rationale: "" };
        const passed = entry.score >= criterion.passThreshold;
        return (
          <div
            key={criterion.id}
            className="space-y-2 rounded-lg border border-border p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-medium">{criterion.name}</span>
                  {criterion.critical ? (
                    <Badge variant="warning">
                      {t("qa-releases.qa.gradeDialog.criticalBadge")}
                    </Badge>
                  ) : null}
                  <Badge variant={passed ? "success" : "error"}>
                    {t("qa-releases.qa.gradeDialog.thresholdHint", {
                      threshold: criterion.passThreshold,
                    })}
                  </Badge>
                </div>
                {criterion.description ? (
                  <p className="text-xs text-muted-foreground">
                    {criterion.description}
                  </p>
                ) : null}
              </div>
              <Input
                type="number"
                min={0}
                max={100}
                aria-label={criterion.name}
                className="w-20 text-right tabular-nums"
                value={entry.score}
                onChange={(e) =>
                  onScoreChange(
                    criterion.id,
                    clampNumber(Number(e.target.value), 0, 100),
                  )
                }
              />
            </div>
            <Input
              aria-label={`${criterion.name} rationale`}
              placeholder={t("qa-releases.qa.gradeDialog.rationalePlaceholder")}
              maxLength={1000}
              value={entry.rationale}
              onChange={(e) => onRationaleChange(criterion.id, e.target.value)}
            />
          </div>
        );
      })}
    </div>
  );
}

function GradeTargetInputs({
  id,
  scorecards,
  selectedId,
  conversationId,
  onSelectScorecard,
  onConversationIdChange,
}: {
  id: string;
  scorecards: QaScorecardItem[];
  selectedId: string;
  conversationId: string;
  onSelectScorecard: (nextId: string | null) => void;
  onConversationIdChange: (value: string) => void;
}) {
  const { t } = useTranslation("quills");
  const scorecardOptions = scorecards.map((s) => ({
    value: s.id,
    label: s.name,
  }));

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor={`${id}-scorecard`}>
          {t("qa-releases.qa.gradeDialog.scorecardLabel")}
        </FieldLabel>
        <Select
          items={scorecardOptions}
          value={selectedId}
          onValueChange={onSelectScorecard}
        >
          <SelectTrigger id={`${id}-scorecard`}>
            <SelectValue
              placeholder={t("qa-releases.qa.gradeDialog.scorecardPlaceholder")}
            />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {scorecardOptions.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-conversation`}>
          {t("qa-releases.qa.gradeDialog.conversationIdLabel")}
        </FieldLabel>
        <Input
          id={`${id}-conversation`}
          required
          placeholder={t(
            "qa-releases.qa.gradeDialog.conversationIdPlaceholder",
          )}
          value={conversationId}
          onChange={(e) => onConversationIdChange(e.target.value)}
        />
      </Field>
    </div>
  );
}

function GradeFormFields({
  id,
  scorecards,
  selected,
  conversationId,
  summary,
  drafts,
  onSelectScorecard,
  onConversationIdChange,
  onSummaryChange,
  onDraftsChange,
}: {
  id: string;
  scorecards: QaScorecardItem[];
  selected: QaScorecardItem | undefined;
  conversationId: string;
  summary: string;
  drafts: DraftMap;
  onSelectScorecard: (nextId: string | null) => void;
  onConversationIdChange: (value: string) => void;
  onSummaryChange: (value: string) => void;
  onDraftsChange: (updater: (prev: DraftMap) => DraftMap) => void;
}) {
  const { t } = useTranslation("quills");

  if (scorecards.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("qa-releases.qa.gradeDialog.noScorecards")}
      </p>
    );
  }

  const patchDraft = (
    criterionId: string,
    patch: Partial<{ score: number; rationale: string }>,
  ) =>
    onDraftsChange((prev) => ({
      ...prev,
      [criterionId]: {
        score: prev[criterionId]?.score ?? 100,
        rationale: prev[criterionId]?.rationale ?? "",
        ...patch,
      },
    }));

  return (
    <>
      <GradeTargetInputs
        id={id}
        scorecards={scorecards}
        selectedId={selected?.id ?? ""}
        conversationId={conversationId}
        onSelectScorecard={onSelectScorecard}
        onConversationIdChange={onConversationIdChange}
      />
      {selected ? (
        <CriterionScoreList
          scorecard={selected}
          drafts={drafts}
          onScoreChange={(criterionId, score) =>
            patchDraft(criterionId, { score })
          }
          onRationaleChange={(criterionId, rationale) =>
            patchDraft(criterionId, { rationale })
          }
        />
      ) : null}
      <Field>
        <FieldLabel htmlFor={`${id}-summary`}>
          {t("qa-releases.qa.gradeDialog.summaryLabel")}
        </FieldLabel>
        <Textarea
          id={`${id}-summary`}
          rows={2}
          maxLength={2000}
          placeholder={t("qa-releases.qa.gradeDialog.summaryPlaceholder")}
          value={summary}
          onChange={(e) => onSummaryChange(e.target.value)}
        />
      </Field>
    </>
  );
}

export function QaGradeDialog({
  open,
  scorecards,
  saving,
  errorMessage,
  onOpenChange,
  onSubmit,
}: QaGradeDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [scorecardId, setScorecardId] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [summary, setSummary] = useState("");
  const [drafts, setDrafts] = useState<DraftMap>({});

  const selected =
    scorecards.find((s) => s.id === scorecardId) ?? scorecards[0];

  useEffect(() => {
    if (!open) return;
    const first = scorecards[0];
    setScorecardId(first?.id ?? "");
    setConversationId("");
    setSummary("");
    setDrafts(buildInitialScores(first));
  }, [open, scorecards]);

  const handleSelectScorecard = (nextId: string | null) => {
    if (!nextId) return;
    setScorecardId(nextId);
    setDrafts(buildInitialScores(scorecards.find((s) => s.id === nextId)));
  };

  const canSubmit =
    Boolean(selected) && conversationId.trim().length > 0 && !saving;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !selected) return;
    const scores: GradeCriterionDraft[] = selected.criteria.map((c) => {
      const entry = drafts[c.id] ?? { score: 100, rationale: "" };
      return {
        criterionId: c.id,
        score: entry.score,
        passed: entry.score >= c.passThreshold,
        rationale: entry.rationale.trim(),
      };
    });
    void onSubmit({
      scorecardId: selected.id,
      conversationId: conversationId.trim(),
      scores,
      summary: summary.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("qa-releases.qa.gradeDialog.title")}</DialogTitle>
          <DialogDescription>
            {t("qa-releases.qa.gradeDialog.description")}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <DialogPanel className="space-y-4">
            {errorMessage ? (
              <p role="alert" className="text-sm text-destructive">
                {errorMessage}
              </p>
            ) : null}
            <GradeFormFields
              id={id}
              scorecards={scorecards}
              selected={selected}
              conversationId={conversationId}
              summary={summary}
              drafts={drafts}
              onSelectScorecard={handleSelectScorecard}
              onConversationIdChange={setConversationId}
              onSummaryChange={setSummary}
              onDraftsChange={setDrafts}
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
                ? t("qa-releases.qa.gradeDialog.submitting")
                : t("qa-releases.qa.gradeDialog.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
