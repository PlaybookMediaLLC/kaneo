import { createHmac, timingSafeEqual } from "node:crypto";

export function verifyGiteaSignature(
  payload: string,
  secret: string,
  signatureHeader: string | undefined,
): boolean {
  if (!signatureHeader || !secret) {
    return false;
  }

  let provided = signatureHeader.trim();
  if (provided.toLowerCase().startsWith("sha256=")) {
    provided = provided.slice(7);
  }
  if (!/^[\da-f]{64}$/i.test(provided)) {
    return false;
  }

  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  const a = Buffer.from(provided, "hex");
  const b = Buffer.from(expected, "hex");
  return timingSafeEqual(a, b);
}
