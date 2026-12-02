import type { Metadata } from "next";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";

// Plugins ran on self-hosted installs only; albus is hosted, so the page is retired.
export const metadata: Metadata = redirectMetadata("/integrations");

export default function Page() {
  return <RedirectPage to="/integrations" />;
}
