import type { Metadata } from "next";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";

export const metadata: Metadata = redirectMetadata("/security");

export default function TrustReliabilityRedirectPage() {
  return <RedirectPage to="/security" />;
}
