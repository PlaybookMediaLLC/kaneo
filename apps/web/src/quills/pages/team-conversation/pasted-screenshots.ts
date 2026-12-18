/** Give anonymous clipboard images distinct filenames, retaining any user-supplied names. */
export function pastedScreenshots(
  items: ArrayLike<Pick<DataTransferItem, "kind" | "type" | "getAsFile">>,
) {
  const images: File[] = [];
  const now = Date.now();
  Array.from(items).forEach((item, index) => {
    if (
      item.kind !== "file" ||
      !item.type.startsWith("image/") ||
      item.type === "image/svg+xml"
    )
      return;
    const file = item.getAsFile();
    if (!file) return;
    if (file.name && file.name !== "image.png") {
      images.push(file);
      return;
    }
    const ext = file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "png";
    images.push(
      new File([file], `screenshot-${now}-${index}.${ext}`, {
        type: file.type,
      }),
    );
  });
  return images;
}

const DATA_IMAGE_RE =
  /data:(image\/(?:png|jpeg|jpg|webp|gif));base64,([A-Za-z0-9+/=]{16,})/gi;

/** Converts pasted base64 `data:image/...` payloads from clipboard HTML/text into File objects (#326). */
export function extractDataUrlImages(
  clipboard: Pick<DataTransfer, "getData"> | null | undefined,
): File[] {
  if (!clipboard) return [];
  const raw = clipboard.getData("text/html") || clipboard.getData("text/plain");
  if (!raw || !raw.includes("data:image/")) return [];
  const files: File[] = [];
  const now = Date.now();
  let idx = 0;
  for (const match of raw.matchAll(DATA_IMAGE_RE)) {
    if (files.length >= 5) break;
    const mime = match[1]!.toLowerCase();
    const b64 = match[2]!;
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const ext =
        mime.split("/")[1] === "jpeg" ? "jpg" : (mime.split("/")[1] ?? "png");
      files.push(
        new File([bytes], `pasted-${now}-${idx++}.${ext}`, { type: mime }),
      );
    } catch {
      // Ignore malformed base64 segments.
    }
  }
  return files;
}

/** Collects both file-item screenshots and base64 data-URL images from a paste event. */
export function collectPastedImages(
  event: Pick<ClipboardEvent, "clipboardData" | "preventDefault">,
): File[] {
  if (!event.clipboardData) return [];
  const images = [
    ...pastedScreenshots(event.clipboardData.items),
    ...extractDataUrlImages(event.clipboardData),
  ];
  if (images.length > 0) {
    const plain = event.clipboardData.getData("text/plain");
    if (!plain || plain.trim().startsWith("data:image/")) {
      event.preventDefault();
    }
  }
  return images;
}
