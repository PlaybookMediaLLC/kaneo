import { fileURLToPath } from "node:url";
import { HTTPException } from "hono/http-exception";

export type TranscriptMessage = {
  label: string;
  timestamp: string;
  content: string;
  internal: boolean;
};

// Unifont covers the basic multilingual plane. Keep supplementary characters
// legible as Unicode code points instead of printing indistinguishable boxes.
const printable = (text: string) =>
  text.replace(
    /[\u{10000}-\u{10ffff}]/gu,
    (char) => `[U+${char.codePointAt(0)!.toString(16).toUpperCase()}]`,
  );

function checkRenderSize(
  title: string,
  details: readonly string[],
  messages: readonly TranscriptMessage[],
) {
  // Bound both rendering work and whitespace-only pagination independently of
  // the shared 5,000-message cap. Never silently cut off a message.
  let size = 0;
  let breaks = 0;
  for (const text of [
    title,
    ...details,
    ...messages.flatMap((m) => [m.label, m.content]),
  ]) {
    size += text.length;
    breaks += text.match(/[\r\n]/g)?.length ?? 0;
    if (size > 250_000 || breaks > 10_000) {
      throw new HTTPException(409, {
        message:
          "This transcript is too large for PDF. Export as Markdown instead.",
      });
    }
  }
}

export async function renderTranscriptPdf(
  title: string,
  details: readonly string[],
  messages: readonly TranscriptMessage[],
  footer: string,
) {
  checkRenderSize(title, details, messages);
  const { default: PDFDocument } = await import("pdfkit");
  const font = fileURLToPath(
    import.meta
      .resolve("@fontsource/unifont/files/unifont-latin-400-normal.woff"),
  );
  const doc = new PDFDocument({
    size: "A4",
    margin: 46,
    font,
    info: { Title: title },
  });
  doc.fontSize(16).fillColor("#192436").text(title);
  doc
    .moveDown(0.5)
    .fontSize(11)
    .fillColor("#405064")
    .text(printable(details.join("\n")));
  doc.moveDown();
  for (const message of messages) {
    if (doc.y + 55 > doc.page.height - doc.page.margins.bottom) doc.addPage();
    doc
      .fontSize(11)
      .fillColor(message.internal ? "#984400" : "#244f85")
      .text(printable(`${message.label} · ${message.timestamp}`));
    doc
      .moveDown(0.25)
      .fontSize(12)
      .fillColor("#192436")
      .text(printable(message.content), { lineGap: 2 });
    doc.moveDown();
  }
  if (footer) doc.fillColor("#984400").text(footer);
  doc.end();
  const chunks: Buffer[] = [];
  for await (const chunk of doc) chunks.push(chunk);
  return Buffer.concat(chunks).toString("base64");
}
