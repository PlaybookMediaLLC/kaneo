import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { ServiceVisual } from "@/components/flywheel/flywheel-visuals";
import { FLYWHEEL_RELATED_ROUTES, SERVICE_PAGE } from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: SERVICE_PAGE.meta.title,
  description: SERVICE_PAGE.meta.description,
  alternates: { canonical: SERVICE_PAGE.meta.canonical },
});

export default function ProductServicePage() {
  return (
    <FlywheelPageShell
      hero={SERVICE_PAGE.hero}
      visual={<ServiceVisual />}
      metrics={SERVICE_PAGE.metrics}
      bands={SERVICE_PAGE.bands}
      related={FLYWHEEL_RELATED_ROUTES.service}
      faqs={SERVICE_PAGE.faqs}
      cta={{
        eyebrow: "ONE QUEUE · ZERO SEAT TAX",
        title: `Bring your whole team into ${name} Support & Service`,
        description:
          "Unite your grounded AI Customer Agent, shared inbox, 3 native ticket categories, and multi-brand Help Center — with unlimited teammates from Growth up.",
      }}
    />
  );
}
