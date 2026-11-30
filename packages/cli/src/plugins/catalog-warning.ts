import { brandText } from "@kaneo/branding";
import type { CatalogLookup } from "./lookup-catalog.js";

export function catalogWarning(
  packageName: string,
  catalog: Exclude<CatalogLookup, { status: "listed" }>,
): string {
  return catalog.status === "unlisted"
    ? `${packageName}${brandText(" is not listed in the Kaneo plugin catalog. Plugins run with full access to Kaneo, so only add packages you trust.")}`
    : `${brandText("Could not check the Kaneo plugin catalog: ")}${catalog.reason}. Only add packages you trust.`;
}
