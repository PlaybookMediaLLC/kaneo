import { Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Button } from "../../../ui/upstream";
import { BackupScheduleFields } from "./backup-schedule-fields";

export interface BackupScheduleInput {
  cadence: "daily" | "weekly" | "monthly";
  endpoint: string;
  bucket: string;
  prefix: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface BackupScheduleFormProps {
  disabled: boolean;
  saving: boolean;
  hasActiveSchedule: boolean;
  initialValues?: Partial<BackupScheduleInput>;
  onSave: (input: BackupScheduleInput) => Promise<PortalProblem | void>;
  onDelete: () => void;
}

const schema = z.object({
  cadence: z.enum(["daily", "weekly", "monthly"]),
  endpoint: z.string().trim().min(1),
  bucket: z.string().trim().min(1),
  prefix: z.string().trim(),
  region: z.string().trim(),
  accessKeyId: z.string().trim().min(4),
  secretAccessKey: z.string().trim().min(8),
});

export function BackupScheduleForm({
  disabled,
  saving,
  hasActiveSchedule,
  initialValues,
  onSave,
  onDelete,
}: BackupScheduleFormProps) {
  const { t } = useTranslation("quills");
  const locked = disabled || saving;
  return (
    <PortalForm
      schema={schema}
      defaultValues={{
        cadence: initialValues?.cadence ?? "weekly",
        endpoint: initialValues?.endpoint ?? "",
        bucket: initialValues?.bucket ?? "",
        prefix: initialValues?.prefix ?? "backups/",
        region: initialValues?.region ?? "auto",
        accessKeyId: initialValues?.accessKeyId ?? "",
        secretAccessKey: initialValues?.secretAccessKey ?? "",
      }}
      submitKey="settings-connections.data.portable.saveSchedule"
      resetOnSuccess
      disabled={locked}
      className="max-w-md"
      onSubmit={onSave}
      footer={() =>
        hasActiveSchedule ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={locked}
            onClick={onDelete}
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            {t("settings-connections.data.portable.deleteSchedule")}
          </Button>
        ) : null
      }
    >
      {(form) => <BackupScheduleFields form={form} locked={locked} />}
    </PortalForm>
  );
}
