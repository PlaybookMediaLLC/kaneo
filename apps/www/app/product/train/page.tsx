import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { TrainVisual } from "@/components/flywheel/flywheel-visuals";
import { FLYWHEEL_RELATED_ROUTES, TRAIN_PAGE } from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: TRAIN_PAGE.meta.title,
  description: TRAIN_PAGE.meta.description,
  alternates: { canonical: TRAIN_PAGE.meta.canonical },
});

export default function ProductTrainPage() {
  return (
    <FlywheelPageShell
      hero={TRAIN_PAGE.hero}
      visual={<TrainVisual />}
      metrics={TRAIN_PAGE.metrics}
      bands={TRAIN_PAGE.bands}
      related={FLYWHEEL_RELATED_ROUTES.train}
      faqs={TRAIN_PAGE.faqs}
      cta={{
        eyebrow: "NEXT STEP · TEST",
        title: `Verify your ${name} training before going live`,
        description:
          "Once your knowledge ceilings, procedures, and decline policies are set, run the deterministic eval gate before turning on auto mode.",
        secondaryCta: { href: "/product/testing", label: "Explore Testing" },
      }}
    />
  );
}
