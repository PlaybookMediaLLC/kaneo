import type { Metadata } from "next";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";

export const metadata: Metadata = redirectMetadata("/startups");

export default function StartupPackRedirectPage() {
  return <RedirectPage to="/startups" />;
}
