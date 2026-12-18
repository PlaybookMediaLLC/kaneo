import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiOrigin } from "../../core/api-origin";

import type { EmailTemplateEditorProps } from "./parts/email-template-editor";

export const EMAIL_TEMPLATE_KEYS = [
  { key: "support_reply", label: "Support reply" },
  { key: "auto_ack", label: "Auto-acknowledgement" },
  { key: "csat_request", label: "CSAT survey request" },
] as const;

interface SavedEmailTemplate {
  templateKey: string;
  subject: string;
  mode: "blocks" | "html";
  blocksJson?: Array<{
    type: string;
    content?: string;
    label?: string;
    url?: string;
  }>;
  htmlBody?: string | null;
}

function extractTemplateBlocks(blocks: SavedEmailTemplate["blocksJson"]) {
  if (!Array.isArray(blocks)) return {};
  const h = blocks.find((b) => b.type === "header");
  const p = blocks.find((b) => b.type === "text");
  const btn = blocks.find((b) => b.type === "button");
  return {
    heading: h?.content,
    body: p?.content,
    buttonLabel: btn?.label,
    buttonUrl: btn?.url,
  };
}

export function useEmailTemplateEditor({
  workspaceId,
  brandName,
  hidePoweredBy,
}: EmailTemplateEditorProps) {
  const { t } = useTranslation("quills");
  const baseId = useId();
  const [brands, setBrands] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string>("");
  const [templateKey, setTemplateKey] = useState<string>("support_reply");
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

  useEffect(() => {
    let cancelled = false;
    void fetch(
      `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/settings/brands`,
      { credentials: "include" },
    )
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          brands?: Array<{ id: string; name: string; isDefault?: boolean }>;
        };
        const items = data.brands ?? [];
        if (cancelled) return;
        setBrands(items);
        if (items.length > 0) {
          const def = items.find((b) => b.isDefault) ?? items[0]!;
          setSelectedBrandId((prev) => prev || def.id);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [workspaceId]);

  const activeBrandName =
    brands.find((b) => b.id === selectedBrandId)?.name ||
    brandName ||
    "Support";

  const buildPayload = () => ({
    ...(selectedBrandId ? { brandId: selectedBrandId } : {}),
    brand: {
      name: activeBrandName,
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

  const handleLoad = async () => {
    if (!selectedBrandId) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/settings/brands/${encodeURIComponent(selectedBrandId)}/email-templates`,
        { credentials: "include" },
      );
      if (!res.ok) throw new Error("load failed");
      const data = (await res.json()) as { templates?: SavedEmailTemplate[] };
      const match = (data.templates ?? []).find(
        (item) => item.templateKey === templateKey,
      );
      if (!match) {
        setStatus({
          kind: "success",
          message: "No saved override for this template yet; showing default.",
        });
        return;
      }
      setSubject(match.subject);
      setMode(match.mode === "html" ? "html" : "blocks");
      if (match.htmlBody) setHtmlBody(match.htmlBody);
      const parsed = extractTemplateBlocks(match.blocksJson);
      if (parsed.heading !== undefined) setHeading(parsed.heading);
      if (parsed.body !== undefined) setBody(parsed.body);
      if (parsed.buttonLabel !== undefined) setButtonLabel(parsed.buttonLabel);
      if (parsed.buttonUrl !== undefined) setButtonUrl(parsed.buttonUrl);
      setStatus({ kind: "success", message: "Loaded saved template." });
    } catch {
      setStatus({ kind: "error", message: "Could not load saved template." });
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!selectedBrandId) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch(
        `${apiOrigin()}/api/quills/${encodeURIComponent(workspaceId)}/settings/brands/${encodeURIComponent(selectedBrandId)}/email-templates/${encodeURIComponent(templateKey)}`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            locale: "en",
            subject,
            mode,
            blocksJson: [
              { id: "h1", type: "header", content: heading },
              { id: "t1", type: "text", content: body },
              { id: "b1", type: "button", label: buttonLabel, url: buttonUrl },
            ],
            htmlBody: mode === "html" ? htmlBody : null,
          }),
        },
      );
      if (!res.ok) throw new Error("save failed");
      setStatus({ kind: "success", message: "Email template saved." });
    } catch {
      setStatus({ kind: "error", message: "Could not save email template." });
    } finally {
      setBusy(false);
    }
  };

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
    brands,
    selectedBrandId,
    setSelectedBrandId,
    templateKey,
    setTemplateKey,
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
    handleLoad,
    handleSave,
    handlePreview,
    handleSendTest,
  };
}
