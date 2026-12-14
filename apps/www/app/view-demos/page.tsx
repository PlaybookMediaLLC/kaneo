import type { Metadata } from "next";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";

export const metadata: Metadata = redirectMetadata("/demo");

export default function ViewDemosRedirectPage() {
  return <RedirectPage to="/demo" />;
}
