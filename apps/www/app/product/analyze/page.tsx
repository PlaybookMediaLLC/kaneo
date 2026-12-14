import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { AnalyzeVisual } from "@/components/flywheel/flywheel-visuals";
import { ANALYZE_PAGE, FLYWHEEL_RELATED_ROUTES } from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: ANALYZE_PAGE.meta.title,
  description: ANALYZE_PAGE.meta.description,
  alternates: { canonical: ANALYZE_PAGE.meta.canonical },
});

export default function ProductAnalyzePage() {
  return (
    <FlywheelPageShell
      hero={ANALYZE_PAGE.hero}
      visual={<AnalyzeVisual />}
      metrics={ANALYZE_PAGE.metrics}
      bands={ANALYZE_PAGE.bands}
      related={FLYWHEEL_RELATED_ROUTES.analyze}
      faqs={ANALYZE_PAGE.faqs}
      cta={{
        eyebrow: "OBSERVABLE BY DESIGN",
        title: `Measure real resolutions and close gaps in ${name}`,
        description:
          "Track confirmed vs. assumed resolutions, review Teach suggestions in minutes, and keep daily and monthly AI spend under hard caps.",
      }}
    />
  );
}
