import type { Metadata } from "next";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";

// albus has no App Store listing yet (branding appStoreUrl is null), so the mobile page is
// retired until there is an app to download.
export const metadata: Metadata = redirectMetadata("/features");

export default function Page() {
  return <RedirectPage to="/features" />;
}
