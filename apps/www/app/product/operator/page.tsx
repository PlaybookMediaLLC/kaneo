import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import {
  FrameMarked,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { FlywheelPageShell } from "@/components/flywheel/flywheel-page-shell";
import { OperatorVisual } from "@/components/flywheel/flywheel-visuals";
import {
  AUTOMATION_SPEC,
  FLYWHEEL_RELATED_ROUTES,
  OPERATOR_PAGE,
} from "@/lib/flywheel";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: OPERATOR_PAGE.meta.title,
  description: OPERATOR_PAGE.meta.description,
  alternates: { canonical: OPERATOR_PAGE.meta.canonical },
});

export default function ProductOperatorPage() {
  const dagSpecSection = (
    <>
      <section
        id="operator-diff-proposals"
        className="border-t border-border py-16 md:py-24"
      >
        <div className="container-site">
          <SectionEyebrow
            left="PR-STYLE CONFIG DIFF PROPOSALS"
            right="WEB CONSOLE + SLACK @MENTIONS"
            accent
          />
          <SectionSplitHeading
            className="mt-6"
            lead="Three target surfaces, zero silent mutations"
            accent="under strict human review"
            description="When Operator spots an operational spike in web or Slack (enforced by `slack_user_links` workspace permissions), it drafts structured config diffs that teammates explicitly inspect and apply or reject."
          />

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {[
              {
                kind: "kb_article",
                title: "Help Center & Knowledge Diffs",
                body: "Propose targeted additions or clarifications to Help Center articles when recurring questions or zero-result searches spike.",
                endpoint:
                  "POST /assistant/operator/proposals/{proposalId}/apply",
              },
              {
                kind: "agent_skill",
                title: "Procedure / Skill Updates",
                body: "Refine `whenToUse` triggers, procedural steps, or scoped `allowedTools` when handoff clusters reveal missing runbook branches.",
                endpoint:
                  "POST /assistant/operator/proposals/{proposalId}/apply",
              },
              {
                kind: "assistant_guidance",
                title: "Guidance Rule Adjustments",
                body: "Propose ordered tone, policy, or escalation wording updates — never modifying live production behavior until a teammate approves.",
                endpoint:
                  "POST /assistant/operator/proposals/{proposalId}/reject",
              },
            ].map((item) => (
              <FrameMarked key={item.kind} tone="surface" className="p-6">
                <span className="border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-foreground">
                  {item.kind}
                </span>
                <h3 className="mt-3 text-lg font-medium text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
                <p className="mt-4 break-all border-t border-border pt-3 font-mono text-[11px] text-muted-foreground">
                  {item.endpoint}
                </p>
              </FrameMarked>
            ))}
          </div>
        </div>
      </section>

      <section
        id="dag-automation-spec"
        className="border-t border-border py-16 md:py-24"
      >
        <div className="container-site">
          <SectionEyebrow
            left="DETERMINISTIC DAG WORKFLOW SPEC"
            right="ADMIN UI + REST API · /automation/workflows"
            accent
          />
          <SectionSplitHeading
            className="mt-6"
            lead="Every trigger, operator, and action"
            accent="in the shipped automation engine"
            description="Compose trigger, branching condition, and atomic action nodes over conversation, message, and link events — with nested `all`/`any` groups and custom `conversation.attr.*` fields."
          />

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <FrameMarked tone="surface" className="p-6">
              <p className="eyebrow-mono text-foreground">10 OUTBOX TRIGGERS</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {AUTOMATION_SPEC.triggers.map((trigger) => (
                  <li
                    key={trigger}
                    className="border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-foreground"
                  >
                    {trigger}
                  </li>
                ))}
              </ul>
            </FrameMarked>

            <FrameMarked tone="surface" className="p-6">
              <p className="eyebrow-mono text-foreground">
                14 CONDITION OPERATORS
              </p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {AUTOMATION_SPEC.operators.map((op) => (
                  <li
                    key={op}
                    className="border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-foreground"
                  >
                    {op}
                  </li>
                ))}
              </ul>
            </FrameMarked>

            <FrameMarked tone="surface" className="p-6">
              <p className="eyebrow-mono text-foreground">7 ATOMIC ACTIONS</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {AUTOMATION_SPEC.actions.map((action) => (
                  <li
                    key={action}
                    className="border border-border bg-background px-2.5 py-1 font-mono text-[11px] text-foreground"
                  >
                    {action}
                  </li>
                ))}
              </ul>
              <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                Closing a conversation checks required-to-close attributes
                first; if any required field is empty, the run fails atomically
                and none of its actions apply.
              </p>
            </FrameMarked>
          </div>
        </div>
      </section>
    </>
  );

  return (
    <FlywheelPageShell
      hero={OPERATOR_PAGE.hero}
      visual={<OperatorVisual />}
      metrics={OPERATOR_PAGE.metrics}
      bands={OPERATOR_PAGE.bands}
      afterBands={dagSpecSection}
      related={FLYWHEEL_RELATED_ROUTES.operator}
      faqs={OPERATOR_PAGE.faqs}
      cta={{
        eyebrow: "SHIPPED OPERATOR & AUTOPILOT",
        title: `Run Conversational Operator, PR diff proposals, and DAG workflows in ${name}`,
        description:
          "Spot operational spikes in web or Slack, review PR-style KB/Skill/Guidance diffs, and pair them with Autopilot signals and deterministic DAG workflows.",
      }}
    />
  );
}
