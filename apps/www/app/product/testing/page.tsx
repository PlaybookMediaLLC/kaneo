import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
  FrameMarked,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { TestingVisual } from "@/components/flywheel/flywheel-visuals";
import {
  EVAL_SUITES,
  FLYWHEEL_RELATED_ROUTES,
  TESTING_PAGE,
} from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: TESTING_PAGE.meta.title,
  description: TESTING_PAGE.meta.description,
  alternates: { canonical: TESTING_PAGE.meta.canonical },
});

export default function ProductTestingPage() {
  const evalSuiteMatrix = (
    <section
      id="live-eval-suites"
      className="border-t border-border py-16 md:py-24"
    >
      <div className="container-site">
        <SectionEyebrow
          left="RELEASE LIFECYCLE & 14 LIVE EVAL SUITES"
          right="PRE-AUTO GATE · QA · CANARY"
          accent
        />
        <SectionSplitHeading
          className="mt-6"
          lead="Every AI path benchmarked before launch,"
          accent="graded in production, and rolled out in stages"
          description="Combine the mandatory deterministic replay gate (`POST /assistant/eval-runs`), Live Conversation QA Monitors & weighted Scorecards (with critical-fail overrides and 1-click Add to Eval Suite), Staged Releases (`draft -> canary 10%/50% -> live 100%` with digest-bound evals and 1-click rollback), and 14 live provider evaluation suites where every `safety:` check must pass 100%."
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            {
              step: "STAGE 01 · DRAFT",
              title: "Snapshot & Config Diff",
              body: "Package active skills, guidance rules, and decline topics into an immutable release and inspect diffs via GET /assistant/releases/{releaseId}/diff.",
            },
            {
              step: "STAGE 02 · CANARY 10% / 50%",
              title: "Digest-Bound Eval + Live QA",
              body: "Pass POST /assistant/releases/{releaseId}/eval against the exact config digest, expose 10% then 50% of traffic, and watch weighted QA Scorecards.",
            },
            {
              step: "STAGE 03 · LIVE 100% / ROLLBACK",
              title: "Full Promotion or Instant Rollback",
              body: "Promote to 100% live when QA metrics hold, or click once (POST /assistant/releases/{releaseId}/rollback) to restore the prior release immediately.",
            },
          ].map((stage) => (
            <FrameMarked key={stage.step} tone="surface" className="p-5">
              <p className="eyebrow-mono text-foreground">{stage.step}</p>
              <h3 className="mt-2.5 text-base font-medium text-foreground">
                {stage.title}
              </h3>
              <p className="mt-2 break-words text-xs leading-relaxed text-muted-foreground">
                {stage.body}
              </p>
            </FrameMarked>
          ))}
        </div>

        <FrameMarked tone="surface" className="mt-10">
          <div className="max-w-full overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-background font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3.5 font-medium">AI Capability</th>
                  <th className="px-5 py-3.5 font-medium">Eval Suite</th>
                  <th className="px-5 py-3.5 font-medium">Pass Bar</th>
                  <th className="px-5 py-3.5 font-medium">
                    Verified Behavior &amp; Safety Invariants
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {EVAL_SUITES.map((entry) => (
                  <tr key={entry.suite} className="align-top">
                    <td className="px-5 py-3.5 font-medium text-foreground">
                      {entry.feature}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-muted-foreground">
                      {entry.suite}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-foreground">
                      {entry.bar}
                    </td>
                    <td className="px-5 py-3.5 text-[13px] leading-relaxed text-muted-foreground">
                      {entry.checks}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </FrameMarked>
      </div>
    </section>
  );

  return (
    <FlywheelPageShell
      hero={TESTING_PAGE.hero}
      visual={<TestingVisual />}
      metrics={TESTING_PAGE.metrics}
      bands={TESTING_PAGE.bands}
      afterBands={evalSuiteMatrix}
      related={FLYWHEEL_RELATED_ROUTES.testing}
      faqs={TESTING_PAGE.faqs}
      cta={{
        eyebrow: "SHIP WITH CONFIDENCE",
        title: `Test, score, and canary-release ${name} today`,
        description:
          "Run the deterministic eval gate, auto-grade closed threads with weighted QA scorecards, and promote staged releases from draft to canary to live with 1-click rollback.",
      }}
    />
  );
}
