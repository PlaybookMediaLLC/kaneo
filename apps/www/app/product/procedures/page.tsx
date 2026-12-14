import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { SectionEyebrow, SectionSplitHeading } from "@/components/editorial";
import { ProcedureUseCaseTabs } from "@/components/flywheel/flywheel-interactive";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { ProceduresVisual } from "@/components/flywheel/flywheel-visuals";
import {
  FLYWHEEL_RELATED_ROUTES,
  PROCEDURE_USE_CASES,
  PROCEDURES_PAGE,
} from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: PROCEDURES_PAGE.meta.title,
  description: PROCEDURES_PAGE.meta.description,
  alternates: { canonical: PROCEDURES_PAGE.meta.canonical },
});

export default function ProductProceduresPage() {
  const useCaseSection = (
    <section
      id="industry-use-cases"
      className="border-t border-border py-16 md:py-24"
    >
      <div className="container-site">
        <SectionEyebrow
          left="REAL-WORLD PLAYBOOKS"
          right="INTERACTIVE EXAMPLES"
          accent
        />
        <SectionSplitHeading
          className="mt-6"
          lead="See how Procedures combine plain-language steps"
          accent="with scoped tools and approval gates"
          description="Select a scenario below to inspect the exact `whenToUse` trigger, 2,000-character instruction body, `allowedTools` allow-list, Remote MCP integration, and runtime guard trace."
        />
        <div className="mt-10">
          <ProcedureUseCaseTabs useCases={PROCEDURE_USE_CASES} />
        </div>
      </div>
    </section>
  );

  return (
    <FlywheelPageShell
      hero={PROCEDURES_PAGE.hero}
      visual={<ProceduresVisual />}
      metrics={PROCEDURES_PAGE.metrics}
      bands={PROCEDURES_PAGE.bands}
      afterBands={useCaseSection}
      related={FLYWHEEL_RELATED_ROUTES.procedures}
      faqs={PROCEDURES_PAGE.faqs}
      cta={{
        eyebrow: "GOVERNED EXECUTION",
        title: `Codify your support runbooks into ${name} Procedures`,
        description:
          "Attach up to 100 Skills and 100 Remote MCP connectors with least-privilege tool scoping and single-use approval tokens.",
      }}
    />
  );
}
