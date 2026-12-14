import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { SlaPolicy } from "../../api/team/sla-policies";
import { PortalSelectContent } from "../../ui/portal-select-content";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
} from "../../ui/upstream";
import {
  parseDurationToSeconds,
  splitDuration,
  type DurationInputState,
} from "./sla-duration";
import { SlaDurationField } from "./sla-duration-field";

export interface SlaPolicyPayload {
  name: string;
  firstResponseTargetSecs?: number | null;
  nextResponseTargetSecs?: number | null;
  timeToCloseTargetSecs?: number | null;
  timeToResolveTargetSecs?: number | null;
  pauseOnSnooze: boolean;
  pauseOnPending: boolean;
  officeHoursScheduleId?: string | null;
}

export interface SlaPolicyDialogProps {
  open: boolean;
  policy: SlaPolicy | null;
  officeHoursEnabled: boolean;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (payload: SlaPolicyPayload) => Promise<void>;
}

const NONE_SCHEDULE = "__none__";

interface TargetDrafts {
  first: DurationInputState;
  next: DurationInputState;
  close: DurationInputState;
  resolve: DurationInputState;
}

function buildInitialTargets(policy: SlaPolicy | null): TargetDrafts {
  return {
    first: splitDuration(policy?.firstResponseTargetSecs ?? null),
    next: splitDuration(policy?.nextResponseTargetSecs ?? null),
    close: splitDuration(policy?.timeToCloseTargetSecs ?? null),
    resolve: splitDuration(policy?.timeToResolveTargetSecs ?? null),
  };
}

function SlaTargetsSection({
  policy,
  targets,
  onChange,
}: {
  policy: SlaPolicy | null;
  targets: TargetDrafts;
  onChange: (next: TargetDrafts) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">
        {t("support-ops.slas.targetsHeading")}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <SlaDurationField
          label={t("support-ops.slas.targets.firstResponse")}
          value={targets.first}
          lockedNonEmpty={policy?.firstResponseTargetSecs != null}
          onChange={(first) => onChange({ ...targets, first })}
        />
        <SlaDurationField
          label={t("support-ops.slas.targets.nextResponse")}
          value={targets.next}
          lockedNonEmpty={policy?.nextResponseTargetSecs != null}
          onChange={(next) => onChange({ ...targets, next })}
        />
        <SlaDurationField
          label={t("support-ops.slas.targets.timeToClose")}
          value={targets.close}
          lockedNonEmpty={policy?.timeToCloseTargetSecs != null}
          onChange={(close) => onChange({ ...targets, close })}
        />
        <SlaDurationField
          label={t("support-ops.slas.targets.timeToResolve")}
          value={targets.resolve}
          lockedNonEmpty={policy?.timeToResolveTargetSecs != null}
          onChange={(resolve) => onChange({ ...targets, resolve })}
        />
      </div>
    </div>
  );
}

function SlaPauseAndHoursFields({
  pauseOnSnooze,
  pauseOnPending,
  scheduleValue,
  existingScheduleId,
  officeHoursEnabled,
  onPauseOnSnoozeChange,
  onPauseOnPendingChange,
  onScheduleChange,
}: {
  pauseOnSnooze: boolean;
  pauseOnPending: boolean;
  scheduleValue: string;
  existingScheduleId: string | null;
  officeHoursEnabled: boolean;
  onPauseOnSnoozeChange: (value: boolean) => void;
  onPauseOnPendingChange: (value: boolean) => void;
  onScheduleChange: (value: string) => void;
}) {
  const { t } = useTranslation("quills");
  const snoozeId = useId();
  const pendingId = useId();
  const scheduleOptions = [
    {
      value: NONE_SCHEDULE,
      label: t("support-ops.slas.officeHoursOptionNone"),
    },
    ...(existingScheduleId
      ? [
          {
            value: existingScheduleId,
            label: t("support-ops.slas.officeHoursOptionCustom", {
              id: existingScheduleId,
            }),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4 border-t pt-4">
      <div className="space-y-3">
        <p className="text-sm font-medium">
          {t("support-ops.slas.pausesHeading")}
        </p>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor={snoozeId}>
              {t("support-ops.slas.pauseOnSnooze")}
            </Label>
            <p className="text-xs text-muted-foreground">
              {t("support-ops.slas.pauseOnSnoozeHint")}
            </p>
          </div>
          <Switch
            id={snoozeId}
            checked={pauseOnSnooze}
            onCheckedChange={onPauseOnSnoozeChange}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor={pendingId}>
              {t("support-ops.slas.pauseOnPending")}
            </Label>
            <p className="text-xs text-muted-foreground">
              {t("support-ops.slas.pauseOnPendingHint")}
            </p>
          </div>
          <Switch
            id={pendingId}
            checked={pauseOnPending}
            onCheckedChange={onPauseOnPendingChange}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label>{t("support-ops.slas.officeHoursLabel")}</Label>
        <Select
          items={scheduleOptions}
          value={scheduleValue}
          onValueChange={(next) => {
            if (next) onScheduleChange(next);
          }}
        >
          <SelectTrigger aria-label={t("support-ops.slas.officeHoursLabel")}>
            <SelectValue>
              {(current: string | null) =>
                scheduleOptions.find((o) => o.value === current)?.label ??
                t("support-ops.slas.officeHoursOptionNone")
              }
            </SelectValue>
          </SelectTrigger>
          <PortalSelectContent>
            <SelectGroup>
              {scheduleOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </PortalSelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {officeHoursEnabled
            ? t("support-ops.slas.officeHoursEnabled")
            : t("support-ops.slas.officeHoursDisabled")}
        </p>
      </div>
    </div>
  );
}

const TARGET_FIELD_MAP = [
  ["first", "firstResponseTargetSecs"],
  ["next", "nextResponseTargetSecs"],
  ["close", "timeToCloseTargetSecs"],
  ["resolve", "timeToResolveTargetSecs"],
] as const;

function parseTargets(
  targets: TargetDrafts,
  policy: SlaPolicy | null,
): { errorKey?: string; values?: Record<string, number | undefined> } {
  const values: Record<string, number | undefined> = {};
  let hasAny = false;
  for (const [draftKey, apiKey] of TARGET_FIELD_MAP) {
    const parsed = parseDurationToSeconds(targets[draftKey]);
    if (parsed === "invalid") {
      return { errorKey: "support-ops.slas.validationRange" };
    }
    if (policy?.[apiKey] != null && parsed === null) {
      return { errorKey: "support-ops.slas.targetLockedHint" };
    }
    if (parsed !== null) hasAny = true;
    values[apiKey] = parsed ?? undefined;
  }
  if (!hasAny) return { errorKey: "support-ops.slas.validationAtLeastOne" };
  return { values };
}

function validateAndBuildPayload(
  name: string,
  targets: TargetDrafts,
  policy: SlaPolicy | null,
  flags: { pauseOnSnooze: boolean; pauseOnPending: boolean; schedule: string },
): { errorKey?: string; payload?: SlaPolicyPayload } {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 120) {
    return { errorKey: "support-ops.slas.validationName" };
  }
  const parsed = parseTargets(targets, policy);
  if (parsed.errorKey || !parsed.values) {
    return { errorKey: parsed.errorKey };
  }
  return {
    payload: {
      name: trimmed,
      firstResponseTargetSecs: parsed.values.firstResponseTargetSecs,
      nextResponseTargetSecs: parsed.values.nextResponseTargetSecs,
      timeToCloseTargetSecs: parsed.values.timeToCloseTargetSecs,
      timeToResolveTargetSecs: parsed.values.timeToResolveTargetSecs,
      pauseOnSnooze: flags.pauseOnSnooze,
      pauseOnPending: flags.pauseOnPending,
      officeHoursScheduleId:
        flags.schedule === NONE_SCHEDULE ? null : flags.schedule,
    },
  };
}

export function SlaPolicyDialog({
  open,
  policy,
  officeHoursEnabled,
  saving,
  onOpenChange,
  onSubmit,
}: SlaPolicyDialogProps) {
  const { t } = useTranslation("quills");
  const nameId = useId();
  const [name, setName] = useState("");
  const [targets, setTargets] = useState<TargetDrafts>(() =>
    buildInitialTargets(null),
  );
  const [pauseOnSnooze, setPauseOnSnooze] = useState(true);
  const [pauseOnPending, setPauseOnPending] = useState(true);
  const [schedule, setSchedule] = useState(NONE_SCHEDULE);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(policy?.name ?? "");
    setTargets(buildInitialTargets(policy));
    setPauseOnSnooze(policy?.pauseOnSnooze ?? true);
    setPauseOnPending(policy?.pauseOnPending ?? true);
    setSchedule(policy?.officeHoursScheduleId ?? NONE_SCHEDULE);
    setError(null);
  }, [open, policy]);

  const handleSubmit = async () => {
    const result = validateAndBuildPayload(name, targets, policy, {
      pauseOnSnooze,
      pauseOnPending,
      schedule,
    });
    if (result.errorKey || !result.payload) {
      setError(t(result.errorKey ?? "support-ops.slas.saveFailed"));
      return;
    }
    setError(null);
    await onSubmit(result.payload);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {policy
              ? t("support-ops.slas.editTitle")
              : t("support-ops.slas.createTitle")}
          </DialogTitle>
          <DialogDescription>
            {policy
              ? t("support-ops.slas.editDescription")
              : t("support-ops.slas.createDescription")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel className="space-y-4">
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor={nameId}>{t("support-ops.slas.nameLabel")}</Label>
            <Input
              id={nameId}
              maxLength={120}
              value={name}
              placeholder={t("support-ops.slas.namePlaceholder")}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <SlaTargetsSection
            policy={policy}
            targets={targets}
            onChange={setTargets}
          />
          <SlaPauseAndHoursFields
            pauseOnSnooze={pauseOnSnooze}
            pauseOnPending={pauseOnPending}
            scheduleValue={schedule}
            existingScheduleId={policy?.officeHoursScheduleId ?? null}
            officeHoursEnabled={officeHoursEnabled}
            onPauseOnSnoozeChange={setPauseOnSnooze}
            onPauseOnPendingChange={setPauseOnPending}
            onScheduleChange={setSchedule}
          />
        </DialogPanel>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={saving}
          >
            {t("support-ops.common.cancel")}
          </Button>
          <Button
            type="button"
            disabled={saving}
            loading={saving}
            onClick={() => void handleSubmit()}
          >
            {saving
              ? t("support-ops.common.saving")
              : policy
                ? t("support-ops.common.save")
                : t("support-ops.common.create")}
          </Button>
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
