import { brandText } from "@kaneo/branding";
import React from "react";
import { DetailRows } from "../components/detail-rows";
import { EmailButton } from "../components/email-button";
import { EmailFooter } from "../components/email-footer";
import { EmailIntro } from "../components/email-intro";
import { EmailNote } from "../components/email-note";
import { EmailShell } from "../components/email-shell";
import { FallbackLink } from "../components/fallback-link";
import { footerLinks } from "../components/footer-links";
import { type DateInput, formatDate } from "../components/format-date";
import { Frame } from "../components/frame";
import { Spacer } from "../components/spacer";
import { emailHtmlLang, resolveEmailLocale } from "./resolve-locale";

void React;

export type WorkspaceOwnershipTransferEmailProps = {
  workspaceName: string;
  initiatedByName: string;
  initiatedByEmail?: string;
  recipientName?: string;
  acceptUrl: string;
  to?: string;
  locale?: string | null;
  expiresAt?: DateInput;
  instance?: string;
};

function buildSubtitle(props: WorkspaceOwnershipTransferEmailProps): string {
  const greeting = props.recipientName ? `Hi ${props.recipientName}, ` : "";
  const initiator = props.initiatedByEmail
    ? `${props.initiatedByName} (${props.initiatedByEmail})`
    : props.initiatedByName;
  return `${greeting}${initiator} wants to transfer ownership of ${props.workspaceName} to you. Accepting makes you the workspace owner with full administrative and billing control.`;
}

export const WorkspaceOwnershipTransferEmail = (
  props: WorkspaceOwnershipTransferEmailProps,
) => {
  const {
    workspaceName,
    initiatedByName,
    acceptUrl,
    to,
    locale,
    expiresAt,
    instance,
  } = props;
  const emailLocale = resolveEmailLocale(locale);
  const lang = emailHtmlLang(emailLocale);
  const title = `Transfer ownership of ${workspaceName}`;
  const preview = `${initiatedByName} wants to transfer ownership of ${workspaceName} to you.`;
  const detailRows = [
    { label: "Workspace", value: workspaceName },
    { label: "Sent to", value: to },
    { label: "Instance", value: instance },
    {
      label: "Expires",
      value: expiresAt ? formatDate(expiresAt, lang) : undefined,
    },
  ].filter((row) => Boolean(row.value));

  return (
    <EmailShell title={title} preview={preview} lang={lang}>
      <EmailIntro title={title} subtitle={buildSubtitle(props)} />
      <EmailButton href={acceptUrl}>Accept ownership transfer</EmailButton>
      <FallbackLink
        label="Button not working? Paste this link into your browser:"
        href={acceptUrl}
      />
      {detailRows.length > 0 ? (
        <>
          <Frame title="Transfer details" panelPadding="8px 20px">
            <DetailRows rows={detailRows} />
          </Frame>
          <Spacer size={20} />
        </>
      ) : null}
      <EmailNote title="Didn't expect this?">
        If you weren&apos;t expecting this transfer, you can safely ignore this
        email. Ownership will not change unless you accept.
      </EmailNote>
      <EmailFooter
        title={brandText("Kaneo workspace ownership transfer")}
        links={footerLinks(emailLocale)}
      />
    </EmailShell>
  );
};

WorkspaceOwnershipTransferEmail.PreviewProps = {
  workspaceName: "Acme",
  initiatedByName: "Sarah Chen",
  initiatedByEmail: "sarah@acme.com",
  recipientName: "Maya",
  acceptUrl: brandText(
    "https://cloud.kaneo.app/workspace/transfer/accept?token=example",
  ),
  to: "maya@example.com",
  locale: "en-US",
  expiresAt: "2026-10-13T14:12:00.000Z",
  instance: brandText("cloud.kaneo.app"),
} as WorkspaceOwnershipTransferEmailProps;

export default WorkspaceOwnershipTransferEmail;
