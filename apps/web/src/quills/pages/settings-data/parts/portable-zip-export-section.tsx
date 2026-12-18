import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";
import {
  Button,
  SettingsCard,
  SettingsRow,
  SettingsSection,
  toast,
} from "../../../ui/upstream";
import {
  BackupScheduleForm,
  type BackupScheduleInput,
} from "./backup-schedule-form";

function triggerBase64ZipDownload(zipBase64: string, fileName: string) {
  const bin = atob(zipBase64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(
    new Blob([bytes], { type: "application/zip" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

async function putExportSchedule(
  workspaceId: string,
  input: BackupScheduleInput,
) {
  const res = await client["quills"][":workspaceId"]["transfer"][
    "export-schedule"
  ].$put({
    param: { workspaceId },
    json: {
      enabled: true,
      cadence: input.cadence,
      destinationEndpoint: input.endpoint.trim(),
      bucket: input.bucket.trim(),
      prefix: input.prefix.trim() || "backups/",
      region: input.region.trim() || "auto",
      accessKey: input.accessKeyId.trim(),
      secretAccessKey: input.secretAccessKey.trim(),
    },
  });
  return res.ok;
}

async function fetchAndDownloadZip(workspaceId: string) {
  const res = await client["quills"][":workspaceId"]["transfer"][
    "full-export"
  ].$post({ param: { workspaceId }, json: { format: "zip" } });
  if (!res.ok)
    return void toast.error("Could not generate workspace ZIP export.");
  const data = await res.json();
  triggerBase64ZipDownload(data.zipBase64, data.fileName);
  toast.success(`Downloaded ${data.fileName}`);
}

async function removeExportSchedule(workspaceId: string) {
  const res = await client["quills"][":workspaceId"]["transfer"][
    "export-schedule"
  ].$delete({ param: { workspaceId } });
  return res.ok;
}

function usePortableExportActions(workspaceId: string, disabled: boolean) {
  const qc = useQueryClient();
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const schedKey = [
    "quills",
    workspaceId,
    "transfer",
    "export-schedule",
  ] as const;
  const schedule = useQuery({
    queryKey: schedKey,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["transfer"][
        "export-schedule"
      ].$get({ param: { workspaceId } });
      return res.ok ? res.json() : null;
    },
    enabled: !disabled,
  });
  const downloadZip = async () => {
    setExporting(true);
    try {
      await fetchAndDownloadZip(workspaceId);
    } finally {
      setExporting(false);
    }
  };
  const saveSchedule = async (input: BackupScheduleInput) => {
    if (!input.endpoint.trim() || !input.bucket.trim()) return false;
    setSaving(true);
    try {
      const ok = await putExportSchedule(workspaceId, input);
      if (!ok)
        return (void toast.error("Could not save scheduled backup."), false);
      toast.success("Scheduled S3/R2 backup saved.");
      await qc.invalidateQueries({ queryKey: schedKey });
      return true;
    } finally {
      setSaving(false);
    }
  };
  const deleteSchedule = async () => {
    if (await removeExportSchedule(workspaceId)) {
      toast.success("Backup schedule removed.");
      await qc.invalidateQueries({ queryKey: schedKey });
    }
  };
  return {
    exporting,
    saving,
    activeSchedule: schedule.data?.schedule ?? null,
    downloadZip,
    saveSchedule,
    deleteSchedule,
  };
}

/** Portable workspace .zip download and scheduled S3/R2 backup config (#327). */
export function PortableZipExportSection({
  workspaceId,
  disabled,
}: {
  workspaceId: string;
  disabled: boolean;
}) {
  const { t } = useTranslation("quills");
  const state = usePortableExportActions(workspaceId, disabled);

  return (
    <SettingsSection
      title={t("settings-data.portable.title", {
        defaultValue: "Full portable workspace backup (.zip)",
      })}
      description={t("settings-data.portable.description", {
        defaultValue:
          "Download an open-format ZIP archive (NDJSON + Markdown KB + manifest) or schedule recurring S3/R2 exports.",
      })}
    >
      <SettingsCard>
        <SettingsRow
          title={t("settings-data.portable.downloadTitle", {
            defaultValue: "Download full workspace .zip",
          })}
          description={t("settings-data.portable.downloadDesc", {
            defaultValue:
              "Includes all portable tables, Markdown KB articles, and attachment bytes (secrets omitted).",
          })}
        >
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || state.exporting}
            onClick={() => void state.downloadZip()}
          >
            <Archive className="size-3.5" aria-hidden="true" />
            {state.exporting ? "Exporting…" : "Download .zip"}
          </Button>
        </SettingsRow>
        <SettingsRow
          title={t("settings-data.portable.scheduleTitle", {
            defaultValue: "Scheduled S3 / R2 backup",
          })}
          description={
            state.activeSchedule
              ? `Active (${state.activeSchedule.cadence}) -> ${state.activeSchedule.bucket}/${state.activeSchedule.prefix}`
              : "Configure an S3-compatible destination for automated backups."
          }
        >
          <BackupScheduleForm
            disabled={disabled}
            saving={state.saving}
            hasActiveSchedule={Boolean(state.activeSchedule)}
            onSave={state.saveSchedule}
            onDelete={() => void state.deleteSchedule()}
          />
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  );
}
