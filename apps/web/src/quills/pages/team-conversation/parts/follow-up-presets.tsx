import { Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { GetReplyFollowUpsResponse } from "../../../api/team/get-reply-follow-ups";
import { IconButton } from "../../../ui/inbox/icon-button";
import { Button, Badge } from "../../../ui/upstream";

export interface FollowUpPresetsProps {
  config: GetReplyFollowUpsResponse;
  selected: string;
  onChoose: (name: string) => void;
  onDefault: (name: string | null) => void;
  onRemove: (name: string) => void;
}

export function FollowUpPresets({
  config,
  selected,
  onChoose,
  onDefault,
  onRemove,
}: FollowUpPresetsProps) {
  const { t } = useTranslation("quills");
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!config.presets.length) return null;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">
        {t("support-ops.followUps.presets")}
      </p>
      <div className="divide-y rounded-lg border">
        {config.presets.map(({ name }) => {
          const active = config.defaultName === name;
          return (
            <div className="flex flex-wrap items-center gap-1 p-1.5" key={name}>
              <Button
                variant={selected === name ? "secondary" : "ghost"}
                size="sm"
                className="min-w-0 flex-1 justify-start"
                aria-pressed={selected === name}
                aria-label={t("support-ops.followUps.usePreset", { name })}
                onClick={() => {
                  setConfirm(null);
                  onChoose(name);
                }}
              >
                <span className="truncate">{name}</span>
                {active ? (
                  <Badge variant="outline" size="sm">
                    {t("support-ops.followUps.default")}
                  </Badge>
                ) : null}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                aria-label={
                  active
                    ? t("support-ops.followUps.disableDefault")
                    : t("support-ops.followUps.defaultFor", { name })
                }
                onClick={() => {
                  setConfirm(null);
                  onDefault(active ? null : name);
                }}
              >
                {active
                  ? t("support-ops.followUps.disableDefault")
                  : t("support-ops.followUps.setDefault")}
              </Button>
              <IconButton
                label={t("support-ops.followUps.remove", { name })}
                onClick={() => setConfirm(name)}
              >
                <Trash2 aria-hidden />
              </IconButton>
            </div>
          );
        })}
      </div>
      {confirm && (
        <div
          role="group"
          aria-label={t("support-ops.followUps.remove", { name: confirm })}
          className="flex items-center gap-2"
        >
          <span className="min-w-0 flex-1 truncate text-sm">
            {t("support-ops.followUps.remove", { name: confirm })}
          </span>
          <Button variant="outline" size="sm" onClick={() => setConfirm(null)}>
            {t("support-ops.common.cancel")}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => {
              setConfirm(null);
              onRemove(confirm);
            }}
          >
            {t("support-ops.followUps.confirm")}
          </Button>
        </div>
      )}
    </div>
  );
}
