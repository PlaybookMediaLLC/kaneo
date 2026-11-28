import { useTranslation } from "react-i18next";
import { Input, Label } from "../../../ui/upstream";
export interface EmailTemplateFieldsProps {
  mode: "blocks" | "html";
  baseId: string;
  disabled?: boolean;
  heading: string;
  body: string;
  buttonLabel: string;
  buttonUrl: string;
  htmlBody: string;
  setHeading: (value: string) => void;
  setBody: (value: string) => void;
  setButtonLabel: (value: string) => void;
  setButtonUrl: (value: string) => void;
  setHtmlBody: (value: string) => void;
}
export function EmailTemplateFields({
  mode,
  baseId,
  disabled,
  heading,
  body,
  buttonLabel,
  buttonUrl,
  htmlBody,
  setHeading,
  setBody,
  setButtonLabel,
  setButtonUrl,
  setHtmlBody,
}: EmailTemplateFieldsProps) {
  const { t } = useTranslation("quills");
  return (
    <>
      {mode === "blocks" ? (
        <>
          <div className="space-y-1">
            <Label htmlFor={`${baseId}-heading`}>
              {t("settings-workspace.branding.emailTemplates.heading")}
            </Label>
            <Input
              id={`${baseId}-heading`}
              value={heading}
              disabled={disabled}
              onChange={(e) => setHeading(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${baseId}-body`}>
              {t("settings-workspace.branding.emailTemplates.body")}
            </Label>
            <textarea
              id={`${baseId}-body`}
              rows={3}
              value={body}
              disabled={disabled}
              onChange={(e) => setBody(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor={`${baseId}-button-label`}>
                {t("settings-workspace.branding.emailTemplates.buttonLabel")}
              </Label>
              <Input
                id={`${baseId}-button-label`}
                value={buttonLabel}
                disabled={disabled}
                onChange={(e) => setButtonLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${baseId}-button-url`}>
                {t("settings-workspace.branding.emailTemplates.buttonUrl")}
              </Label>
              <Input
                id={`${baseId}-button-url`}
                value={buttonUrl}
                disabled={disabled}
                onChange={(e) => setButtonUrl(e.target.value)}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="space-y-1">
          <Label htmlFor={`${baseId}-html-body`}>
            {t("settings-workspace.branding.emailTemplates.htmlBody")}
          </Label>
          <textarea
            id={`${baseId}-html-body`}
            rows={7}
            value={htmlBody}
            disabled={disabled}
            onChange={(e) => setHtmlBody(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
          />
        </div>
      )}
    </>
  );
}
