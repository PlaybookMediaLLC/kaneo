import { Check, Copy } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Input,
  Label,
  copyToClipboard,
  toast,
} from "../../../ui/upstream";
import { resolveWebhookUrl } from "../channel-helpers";

export interface WebhookUrlFieldProps {
  path: string | null;
  label?: string;
}

export function WebhookUrlField({ path, label }: WebhookUrlFieldProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const [copied, setCopied] = useState(false);
  const fullUrl = resolveWebhookUrl(path);

  const handleCopy = async () => {
    if (!fullUrl) return;
    const ok = await copyToClipboard(fullUrl);
    if (ok) {
      setCopied(true);
      toast.success(t("channels-admin.common.copied"));
      window.setTimeout(() => setCopied(false), 1800);
    } else {
      toast.error(t("channels-admin.common.copyFailed"));
    }
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label ?? t("channels-admin.common.webhookUrl")}
      </Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          readOnly
          value={fullUrl ?? ""}
          placeholder={t("channels-admin.common.webhookUrlPlaceholder")}
          className="font-mono text-xs"
        />
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!fullUrl}
          onClick={() => void handleCopy()}
        >
          {copied ? (
            <Check aria-hidden="true" className="size-3.5" />
          ) : (
            <Copy aria-hidden="true" className="size-3.5" />
          )}
          {t("channels-admin.common.copy")}
        </Button>
      </div>
    </div>
  );
}
