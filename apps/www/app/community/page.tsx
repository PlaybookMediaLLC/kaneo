import type { Metadata } from "next";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";

// The community page listed projects built on the open-source upstream; albus is not open
// source, so the page is retired (REDESIGN_PLAN.md Round 4).
export const metadata: Metadata = redirectMetadata("/");

export default function Page() {
  return <RedirectPage to="/" />;
}
