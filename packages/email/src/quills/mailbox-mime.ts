import net, { type LookupFunction } from "node:net";
import tls from "node:tls";
import nodemailer from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";

export interface RawMimeBuildInput {
  from: string;
  fromName?: string | null;
  to: string[];
  cc?: string[];
  /**
   * Kept ONLY for caller envelope routing — NEVER written into the RFC 5322 wire bytes
   * unless `includeBccHeaderForDraft` is explicitly true (e.g., private Drafts folder).
   */
  bcc?: string[];
  includeBccHeaderForDraft?: boolean;
  subject: string;
  text: string;
  html?: string | null;
  messageId?: string;
  inReplyTo?: string | null;
  references?: string[];
  attachments?: Array<{
    filename: string;
    contentType: string;
    content: Uint8Array | Buffer;
    contentId?: string | null;
    disposition?: "inline" | "attachment";
  }>;
}

function formatFrom(email: string, name?: string | null): string {
  if (!name?.trim()) return email;
  const safe = name.replace(/["\\\r\n]/g, "").trim();
  return safe ? `"${safe}" <${email}>` : email;
}

/**
 * Compiles a standards-compliant RFC 5322 MIME buffer using Nodemailer's MailComposer.
 * Strictly omits `Bcc:` headers on wire transmission bytes (#301 / OpenDesk #566).
 */
export async function buildRawMimeMessage(
  input: RawMimeBuildInput,
): Promise<Buffer> {
  const composer = new MailComposer({
    from: formatFrom(input.from, input.fromName),
    to: input.to.join(", "),
    ...(input.cc?.length ? { cc: input.cc.join(", ") } : {}),
    ...(input.includeBccHeaderForDraft && input.bcc?.length
      ? { bcc: input.bcc.join(", ") }
      : {}),
    subject: input.subject,
    text: input.text,
    ...(input.html ? { html: input.html } : {}),
    ...(input.messageId ? { messageId: input.messageId } : {}),
    ...(input.inReplyTo ? { inReplyTo: input.inReplyTo } : {}),
    ...(input.references?.length ? { references: input.references } : {}),
    ...(input.attachments?.length
      ? {
          attachments: input.attachments.map((att) => ({
            filename: att.filename,
            contentType: att.contentType,
            content: Buffer.from(att.content),
            ...(att.contentId ? { cid: att.contentId } : {}),
            contentDisposition: att.disposition ?? "attachment",
          })),
        }
      : {}),
  });
  return composer.compile().build();
}

export interface PerMailboxSmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  username: string;
  password: string;
  /** SSRF-safe DNS lookup callback (`createDestinationLookup()`). */
  lookup?: LookupFunction;
}

export interface PerMailboxSmtpSendResult {
  messageId: string;
  accepted: string[];
  rejected: string[];
}

/** Opens a TCP or TLS socket using the caller's SSRF-safe DNS lookup callback. */
export function openSmtpLookupSocket(
  config: Pick<PerMailboxSmtpConfig, "host" | "port" | "secure" | "lookup">,
  cb: (
    err: Error | null,
    socket?: { connection: net.Socket; secured: boolean },
  ) => void,
): void {
  const opts = { host: config.host, port: config.port, lookup: config.lookup };
  const socket = config.secure
    ? tls.connect({
        ...opts,
        servername: config.host,
        rejectUnauthorized: true,
      })
    : net.connect(opts);
  const onError = (err: Error) => {
    socket.removeListener("connect", onConnect);
    socket.removeListener("secureConnect", onConnect);
    cb(err);
  };
  const onConnect = () => {
    socket.removeListener("error", onError);
    cb(null, { connection: socket, secured: config.secure });
  };
  socket.once("error", onError);
  socket.once(config.secure ? "secureConnect" : "connect", onConnect);
}

/**
 * Sends a compiled email via a workspace/user's own SMTP server with strict TLS
 * verification (`rejectUnauthorized: true`), SSRF-safe DNS lookup on socket connect,
 * explicit `To`/`Cc`/`Bcc` envelope, and zero `Bcc:` header leakage on the wire (#301).
 */
export async function sendPerMailboxSmtp(
  config: PerMailboxSmtpConfig,
  input: RawMimeBuildInput,
): Promise<PerMailboxSmtpSendResult> {
  const raw = await buildRawMimeMessage({
    ...input,
    includeBccHeaderForDraft: false,
  });
  const envelopeTo = [
    ...new Set([...input.to, ...(input.cc ?? []), ...(input.bcc ?? [])]),
  ];
  const transport = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure,
    auth: { user: config.username, pass: config.password },
    tls: { servername: config.host, rejectUnauthorized: true },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
    ...(config.lookup
      ? {
          dnsTimeout: 10_000,
          getSocket: (
            _options: unknown,
            cb: (
              err: Error | null,
              res?: { connection: net.Socket; secured: boolean },
            ) => void,
          ) => openSmtpLookupSocket(config, cb),
        }
      : {}),
  } as Parameters<typeof nodemailer.createTransport>[0]);
  try {
    const info = await transport.sendMail({
      envelope: { from: input.from, to: envelopeTo },
      raw,
    });
    return {
      messageId: info.messageId || input.messageId || "",
      accepted: (info.accepted ?? []).map(String),
      rejected: (info.rejected ?? []).map(String),
    };
  } finally {
    transport.close();
  }
}
