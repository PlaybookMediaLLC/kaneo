import type {
  BuildTwimlGatherXmlInput,
  NormalizedChannelMessage,
  NormalizedVoiceTurn,
} from "./constants.js";

function parseTimestampIso(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
}

function parseOptionalFloat01(raw: string | undefined): number | null {
  if (!raw?.trim()) return null;
  const value = Number.parseFloat(raw);
  if (!Number.isFinite(value)) return null;
  return Math.max(0, Math.min(1, value));
}

function parseOptionalNonNegInt(raw: string | undefined): number | null {
  if (!raw?.trim()) return null;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

function extractTwilioMessageSid(form: Record<string, string>): string {
  const raw = form.MessageSid ?? form.SmsMessageSid ?? form.SmsSid ?? "";
  return raw.trim();
}

function isTwilioWhatsapp(from: string, to: string | undefined): boolean {
  const lowerFrom = from.toLowerCase();
  const lowerTo = (to ?? "").toLowerCase();
  return lowerFrom.startsWith("whatsapp:") || lowerTo.startsWith("whatsapp:");
}

function extractTwilioMediaUrls(form: Record<string, string>): string[] {
  const mediaCount = Math.min(10, parseOptionalNonNegInt(form.NumMedia) ?? 0);
  const mediaUrls: string[] = [];
  for (let i = 0; i < mediaCount; i += 1) {
    const url = form[`MediaUrl${i}`]?.trim();
    if (url) mediaUrls.push(url);
  }
  return mediaUrls;
}

/**
 * Extracts a normalized inbound message from a Twilio SMS or WhatsApp webhook form body.
 */
export function normalizeTwilioSmsPayload(
  form: Record<string, string>,
  fallbackTimestampIso?: string,
): NormalizedChannelMessage | null {
  const messageSid = extractTwilioMessageSid(form);
  const from = (form.From ?? "").trim();
  if (!messageSid || !from) {
    return null;
  }

  const timestampIso =
    parseTimestampIso(form.Timestamp ?? form.DateSent) ??
    fallbackTimestampIso ??
    new Date(0).toISOString();

  return {
    provider: isTwilioWhatsapp(from, form.To) ? "whatsapp" : "sms",
    externalMessageId: messageSid,
    externalThreadId: from,
    senderExternalId: from,
    senderName: form.ProfileName?.trim() || null,
    body: form.Body ?? "",
    timestampIso,
    mediaUrls: extractTwilioMediaUrls(form),
  };
}

/**
 * Extracts a normalized voice call turn from a Twilio Voice webhook form body.
 */
export function normalizeTwilioVoicePayload(
  form: Record<string, string>,
): NormalizedVoiceTurn | null {
  const callSid = (form.CallSid ?? "").trim();
  if (!callSid) return null;

  return {
    callSid,
    from: (form.From ?? "").trim(),
    to: (form.To ?? "").trim(),
    callStatus: (form.CallStatus ?? "unknown").trim(),
    speechResult: form.SpeechResult?.trim() || null,
    confidence: parseOptionalFloat01(form.Confidence),
    digits: form.Digits?.trim() || null,
    recordingUrl: form.RecordingUrl?.trim() || null,
    callDurationSecs: parseOptionalNonNegInt(
      form.CallDuration ?? form.Duration,
    ),
  };
}

function isInvalidXmlControlCode(code: number): boolean {
  if (code === 0x09 || code === 0x0a || code === 0x0d) return false;
  return code < 0x20 || code === 0x7f;
}

function stripInvalidXmlControls(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i += 1) {
    if (!isInvalidXmlControlCode(value.charCodeAt(i))) {
      out += value[i]!;
    }
  }
  return out;
}

/**
 * Escapes XML special characters for safe interpolation in both text nodes and attributes.
 */
export function escapeXml(value: string): string {
  return stripInvalidXmlControls(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildSayElement(
  sayText: string | undefined,
  language?: string,
): string {
  const trimmed = sayText?.trim();
  if (!trimmed) return "";
  const langAttr = language?.trim()
    ? ` language="${escapeXml(language.trim())}"`
    : "";
  return `<Say${langAttr}>${escapeXml(trimmed)}</Say>`;
}

/**
 * Builds a valid TwiML `<Response>` XML payload with full XML escaping to prevent injection.
 */
export function buildTwimlGatherXml(input: BuildTwimlGatherXmlInput): string {
  const sayXml = buildSayElement(input.sayText, input.language);

  if (input.handoffNumber?.trim()) {
    const numberXml = `<Dial><Number>${escapeXml(input.handoffNumber.trim())}</Number></Dial>`;
    return `<?xml version="1.0" encoding="UTF-8"?><Response>${sayXml}${numberXml}</Response>`;
  }

  if (input.hangup) {
    return `<?xml version="1.0" encoding="UTF-8"?><Response>${sayXml}<Hangup/></Response>`;
  }

  const attrs = ['input="speech dtmf"', 'method="POST"'];
  if (input.actionUrl?.trim()) {
    attrs.push(`action="${escapeXml(input.actionUrl.trim())}"`);
  }
  attrs.push(
    `speechTimeout="${escapeXml((input.speechTimeout ?? "auto").trim())}"`,
  );

  const gatherXml = sayXml
    ? `<Gather ${attrs.join(" ")}>${sayXml}</Gather>`
    : `<Gather ${attrs.join(" ")}/>`;
  return `<?xml version="1.0" encoding="UTF-8"?><Response>${gatherXml}</Response>`;
}
