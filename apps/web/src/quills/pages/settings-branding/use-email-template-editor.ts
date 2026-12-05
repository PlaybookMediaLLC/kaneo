import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiOrigin } from "../../core/api-origin";

import type { EmailTemplateEditorProps } from "./parts/email-template-editor";

export function useEmailTemplateEditor({
  workspaceId,
  brandName,
  hidePoweredBy,
}: EmailTemplateEditorProps) {
  const { t } = useTranslation("quills");
  const baseId = useId();
  const [mode, setMode] = useState<"blocks" | "html">("blocks");
  const [subject, setSubject] = useState("Update on {{subject}}");
  const [heading, setHeading] = useState("Hi {{customerName}},");
  const [body, setBody] = useState(
    "We've replied to your conversation and wanted to share the latest update.",
  );
  const [buttonLabel, setButtonLabel] = useState("View conversation");
  const [buttonUrl, setButtonUrl] = useState(
    "https://example.com/portal/r/demo",
  );
  const [htmlBody, setHtmlBody] = useState(
    "<p>Hi {{customerName}},</p><p>We've replied to your request.</p>",
  );
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [testTo, setTestTo] = useState("");
  const [status, setStatus] = useState<{
    kind: "error" | "success";
    message: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const buildPayload = () => ({
    brand: {
      name: brandName || "Support",
      ...(hidePoweredBy ? { hidePoweredBy: true } : {}),
    },
    subject,
    mode,
    blocksJson: [
      { id: "h1", type: "header", content: heading },
      { id: "t1", type: "text", content: body },
      { id: "b1", type: "button", label: buttonLabel, url: buttonUrl },
    ],
    htmlBody: mode === "html" ? htmlBody : null,
    variables: {
      customerName: "Alex",
      subject: "Account access question",
    },
  });

  const handlePreview = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/settings/email-templates/preview`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(buildPayload()),
        },
      );
      if (!res.ok) throw new Error("preview failed");
      const data = (await res.json()) as { html: string };
      setPreviewHtml(data.html);
    } catch {
      setStatus({
        kind: "error",
        message: t("settings-workspace.branding.emailTemplates.previewFailed"),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    if (!testTo.trim()) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/settings/email-templates/send-test`,
        {
          method: "POST",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...buildPayload(), to: testTo.trim() }),
        },
      );
      if (!res.ok) throw new Error("send test failed");
      const data = (await res.json()) as { html: string };
      setPreviewHtml(data.html);
      setStatus({
        kind: "success",
        message: t("settings-workspace.branding.emailTemplates.sentTest"),
      });
    } catch {
      setStatus({
        kind: "error",
        message: t("settings-workspace.branding.emailTemplates.sendTestFailed"),
      });
    } finally {
      setBusy(false);
    }
  };

  return {
    t,
    baseId,
    mode,
    setMode,
    subject,
    setSubject,
    heading,
    setHeading,
    body,
    setBody,
    buttonLabel,
    setButtonLabel,
    buttonUrl,
    setButtonUrl,
    htmlBody,
    setHtmlBody,
    previewHtml,
    testTo,
    setTestTo,
    status,
    busy,
    handlePreview,
    handleSendTest,
  };
}
