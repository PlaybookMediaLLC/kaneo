import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { uploadObject } from "../../../core/upload-object";
import { useCreateSettingsUpload } from "../../../hooks/team/use-create-settings-upload";
import { useDeleteWidgetIcon } from "../../../hooks/team/use-delete-widget-icon";
import { useSaveWidgetIconKey } from "../../../hooks/team/use-save-widget-icon-key";
import { useTeamRuntime } from "../../../team/runtime";
import { Button, SettingsRow, Spinner, toast } from "../../../ui/upstream";

export interface LauncherIconRowProps {
  workspaceId: string;
  iconUrl: string | null;
  disabled?: boolean;
}

const RASTER_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_ICON_BYTES = 512 * 1024;

/** Uploads or removes a raster-only custom launcher button icon (<= 512 KB, no SVG). */
export function LauncherIconRow({
  workspaceId,
  iconUrl,
  disabled,
}: LauncherIconRowProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const param = { workspaceId };
  const createUpload = useCreateSettingsUpload();
  const saveIcon = useSaveWidgetIconKey(team.viewer);
  const removeIcon = useDeleteWidgetIcon(team.viewer);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const run = async (work: () => Promise<unknown>, okKey: string) => {
    setBusy(true);
    try {
      await work();
      toast.success(t(okKey));
    } catch {
      toast.error(t("settings-conversations.widget.launcherIconFailed"));
    } finally {
      setBusy(false);
    }
  };

  const upload = (file: File) => {
    if (!RASTER_TYPES.includes(file.type) || file.size > MAX_ICON_BYTES) {
      toast.error(t("settings-conversations.widget.launcherIconType"));
      return;
    }
    void run(async () => {
      const meta = { contentType: file.type, size: file.size };
      const target = await createUpload.mutateAsync({
        param,
        json: { purpose: "widget_icon", filename: file.name, ...meta },
      });
      await uploadObject(file, target);
      await saveIcon.mutateAsync({ param, json: { key: target.key, ...meta } });
    }, "settings-conversations.widget.launcherIconSaved");
  };

  return (
    <SettingsRow
      title={t("settings-conversations.widget.launcherIcon")}
      description={t("settings-conversations.widget.launcherIconText")}
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={t("settings-conversations.widget.uploadLauncherIcon")}
          disabled={disabled || busy}
          onClick={() => input.current?.click()}
          className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-muted text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-64"
        >
          {busy ? (
            <Spinner />
          ) : iconUrl ? (
            <img
              src={iconUrl}
              alt={t("settings-conversations.widget.launcherIcon")}
              className="size-full object-cover"
            />
          ) : (
            <ImagePlus aria-hidden="true" className="size-4" />
          )}
        </button>
        <input
          ref={input}
          type="file"
          accept={RASTER_TYPES.join(",")}
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) upload(file);
          }}
        />
        {iconUrl && !disabled ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() =>
              void run(
                () => removeIcon.mutateAsync({ param }),
                "settings-conversations.widget.launcherIconRemoved",
              )
            }
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            {t("settings-conversations.widget.removeImage")}
          </Button>
        ) : null}
      </div>
    </SettingsRow>
  );
}
