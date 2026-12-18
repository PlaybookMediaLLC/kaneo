import { useTranslation } from "react-i18next";
import { Button, Input, Textarea } from "../../../ui/upstream";

export interface QuickSetupPanelProps {
  websiteUrl: string;
  productDescription: string;
  running: boolean;
  onWebsiteChange: (value: string) => void;
  onDescChange: (value: string) => void;
  onSubmit: () => void;
}

/** Two-field panel for one-click widget & AI support agent quick setup. */
export function QuickSetupPanel({
  websiteUrl,
  productDescription,
  running,
  onWebsiteChange,
  onDescChange,
  onSubmit,
}: QuickSetupPanelProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-2 border-t border-border pt-3">
      <Input
        type="url"
        size="sm"
        value={websiteUrl}
        onChange={(e) => onWebsiteChange(e.target.value)}
        placeholder={t("team-share.widget.quickSetupUrlPlaceholder")}
        aria-label={t("team-share.widget.quickSetupUrlLabel")}
      />
      <Textarea
        size="sm"
        rows={2}
        value={productDescription}
        onChange={(e) => onDescChange(e.target.value)}
        placeholder={t("team-share.widget.quickSetupDescPlaceholder")}
        aria-label={t("team-share.widget.quickSetupDescLabel")}
      />
      <div className="flex items-center gap-2">
        <Button size="xs" disabled={running} onClick={onSubmit}>
          {running
            ? t("team-share.widget.quickSetupRunning")
            : t("team-share.widget.quickSetupApply")}
        </Button>
      </div>
    </div>
  );
}
