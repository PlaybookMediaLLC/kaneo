import {
  Activity,
  Bot,
  CheckCircle2,
  Clock,
  FileText,
  GitBranch,
  KeyRound,
  Layers,
  Lock,
  MessageSquare,
  Plug,
  Radio,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Workflow,
} from "lucide-react";
import { FrameMarked } from "@/components/editorial";

function VisualHeader({
  eyebrow,
  status,
  accent = false,
}: {
  eyebrow: string;
  status: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-5 py-3">
      <span className="eyebrow-mono inline-flex items-center gap-2 text-foreground">
        <span
          aria-hidden="true"
          className={
            accent
              ? "inline-block size-1.5 bg-signal"
              : "inline-block size-1.5 bg-foreground/45"
          }
        />
        {eyebrow}
      </span>
      <span className="font-mono text-[11px] text-muted-foreground">
        {status}
      </span>
    </div>
  );
}

export function CustomerAgentVisual() {
  const stages = [
    {
      step: "01",
      icon: ShieldCheck,
      label: "Audience-Scoped Retrieval Gate",
      detail: "3 public sources >= 0.35 floor · team/internal excluded",
      badge: "PASS",
    },
    {
      step: "02",
      icon: Bot,
      label: "Post-LLM Citation & Decline Guard",
      detail: "Confidence 0.91 >= 0.75 · verbatim quote verified",
      badge: "CITED",
    },
    {
      step: "03",
      icon: Sparkles,
      label: "Autopilot Demand Signal",
      detail: "Matched thread to Roadmap post #142 (+1 customer vote)",
      badge: "LINKED",
    },
  ];
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="GROUNDED PIPELINE"
        status="RETRIEVAL -> GUARD -> LOOP"
        accent
      />
      <div className="divide-y divide-border">
        {stages.map((stage) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.step}
              className="flex items-start justify-between gap-4 p-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center border border-border bg-background text-foreground">
                  <Icon className="size-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    STAGE {stage.step}
                  </p>
                  <p className="mt-0.5 text-sm font-medium text-foreground">
                    {stage.label}
                  </p>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                    {stage.detail}
                  </p>
                </div>
              </div>
              <span className="shrink-0 border border-border bg-background px-2 py-0.5 font-mono text-[10px] tracking-wider text-foreground">
                {stage.badge}
              </span>
            </div>
          );
        })}
      </div>
    </FrameMarked>
  );
}

export function TrainVisual() {
  const sources = [
    { label: "Help Center & Status", scope: "public", cap: "Multi-locale" },
    {
      label: "Assistant Snippets",
      scope: "public | team | internal",
      cap: "Up to 500",
    },
    { label: "Public Web Sources", scope: "public", cap: "Up to 100 URLs" },
    {
      label: "Procedures / Skills",
      scope: "agent | copilot",
      cap: "Up to 100",
    },
    { label: "Guidance Rules", scope: "prioritized", cap: "Up to 100" },
    {
      label: "Remote MCP Connectors",
      scope: "lookup | ask | auto_write",
      cap: "Up to 100",
    },
  ];
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="TRAINING SURFACE"
        status="VISIBILITY CEILINGS"
        accent
      />
      <div className="divide-y divide-border">
        {sources.map((src) => (
          <div
            key={src.label}
            className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-sm"
          >
            <div className="flex items-center gap-2.5">
              <Layers
                className="size-3.5 text-muted-foreground"
                aria-hidden="true"
              />
              <span className="font-medium text-foreground">{src.label}</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="border border-border bg-background px-2 py-0.5 text-muted-foreground">
                {src.scope}
              </span>
              <span className="bg-foreground/5 px-2 py-0.5 text-foreground">
                {src.cap}
              </span>
            </div>
          </div>
        ))}
      </div>
    </FrameMarked>
  );
}

export function TestingVisual() {
  const checks = [
    {
      id: "pre_auto_guardrail_eval_gate",
      category: "6/6 deterministic replay checks",
      status: "PASS",
    },
    {
      id: "live_qa_weighted_scorecard",
      category: "critical-fail override · 1-click add-to-eval",
      status: "96 / 100",
    },
    {
      id: "staged_release_digest_eval",
      category: "POST /assistant/releases/{releaseId}/eval",
      status: "VERIFIED",
    },
    {
      id: "canary_rollout_cohort",
      category: "draft -> canary 10% / 50% -> live 100%",
      status: "50% LIVE",
    },
    {
      id: "instant_rollback_ready",
      category: "POST /assistant/releases/{releaseId}/rollback",
      status: "1-CLICK",
    },
  ];
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="EVALS · QA SCORECARDS · RELEASES"
        status="DIGEST-BOUND GATE"
        accent
      />
      <div className="divide-y divide-border font-mono text-xs">
        {checks.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-3 px-5 py-3"
          >
            <div className="min-w-0">
              <p className="truncate text-foreground">{item.id}</p>
              <p className="mt-0.5 break-all text-[11px] text-muted-foreground">
                {item.category}
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 border border-border bg-background px-2 py-0.5 text-[10px] text-foreground">
              <CheckCircle2
                className="size-3 text-success"
                aria-hidden="true"
              />
              {item.status}
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-background px-5 py-3 text-xs">
        <span className="font-mono text-muted-foreground">
          draft -&gt; canary 10%/50% -&gt; live
        </span>
        <span className="inline-flex items-center gap-2 font-mono text-[11px] text-foreground">
          <Lock className="size-3" aria-hidden="true" />
          1-click rollback armed
        </span>
      </div>
    </FrameMarked>
  );
}

export function AnalyzeVisual() {
  const rows = [
    { label: "Confirmed resolutions", value: "96", share: "40.0%" },
    { label: "Assumed resolutions (silent)", value: "53", share: "22.1%" },
    { label: "Handed off to team", value: "78", share: "32.5%" },
    { label: "Reopened after resolution", value: "7", share: "2.9%" },
  ];
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="OBSERVABILITY & BUDGET"
        status="30-DAY AGGREGATE"
        accent
      />
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3 border-b border-border pb-4">
          <div className="border border-border bg-background p-3.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Involvements
            </p>
            <p className="mt-1 text-2xl font-normal tabular-nums text-foreground">
              240
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              62.1% combined resolution
            </p>
          </div>
          <div className="border border-border bg-background p-3.5">
            <p className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              Budget Cap
            </p>
            <p className="mt-1 text-2xl font-normal tabular-nums text-foreground">
              $64 / $100
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Fallback: draft_mode @ 100%
            </p>
          </div>
        </div>
        <div className="mt-4 space-y-2.5">
          {rows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-2 text-xs"
            >
              <span className="text-muted-foreground">{row.label}</span>
              <span className="font-mono tabular-nums text-foreground">
                {row.value}{" "}
                <span className="text-muted-foreground">({row.share})</span>
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Activity className="size-3.5" aria-hidden="true" />
            Teach loop: 4 gaps awaiting review
          </span>
          <span className="font-mono text-[11px] text-foreground">
            3-step review
          </span>
        </div>
      </div>
    </FrameMarked>
  );
}

export function ProceduresVisual() {
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="SKILL DEFINITION"
        status="POST /assistant/skills"
        accent
      />
      <div className="space-y-4 p-5 font-mono text-xs">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            name &amp; assignments
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="border border-border bg-background px-2.5 py-1 text-foreground">
              Refund requests
            </span>
            <span className="bg-signal px-2 py-0.5 text-[10px] text-ink-950">
              agent: true
            </span>
            <span className="border border-border bg-background px-2 py-0.5 text-[10px] text-foreground">
              copilot: true
            </span>
          </div>
        </div>
        <div className="border border-border bg-background p-3.5">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            whenToUse
          </p>
          <p className="mt-1 font-sans text-[13px] leading-relaxed text-foreground">
            A customer asks for a refund, duplicate invoice check, or billing
            credit.
          </p>
        </div>
        <div className="border border-border bg-background p-3.5">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
            allowedTools (scoped write allow-list)
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              "billing_get_invoice",
              "billing_propose_credit",
              "add_private_note",
            ].map((tool) => (
              <span
                key={tool}
                className="inline-flex items-center gap-1 border border-border px-2 py-0.5 text-[11px] text-foreground"
              >
                <Plug
                  className="size-3 text-muted-foreground"
                  aria-hidden="true"
                />
                {tool}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <KeyRound className="size-3.5 text-foreground" aria-hidden="true" />
            Policy: ask (single-use approval token)
          </span>
          <span>max 2,000 chars</span>
        </div>
      </div>
    </FrameMarked>
  );
}

export function OperatorVisual() {
  const nodes = [
    {
      icon: Radio,
      type: "SPIKE ALERT",
      title: "Handoff rate +38% on `sso-callback` threads",
      detail:
        "Detected in GET /assistant/operator/overview across chat, email & voice",
    },
    {
      icon: MessageSquare,
      type: "WEB + SLACK OPS",
      title: "@operator diagnose sso-callback spike & draft fix",
      detail: "Verified via slack_user_links workspace RBAC before running",
    },
    {
      icon: GitBranch,
      type: "PR DIFF PROPOSAL",
      title: "kb_article + agent_skill diff awaiting approval",
      detail: "Explicit human-in-the-loop apply / reject — never auto-mutated",
    },
    {
      icon: Workflow,
      type: "DAG WORKFLOWS",
      title: "10 triggers · 14 operators · 7 atomic actions",
      detail:
        "Deterministic inbox routing paired with Autopilot signals & Teach drafts",
    },
  ];
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="CONVERSATIONAL OPERATOR"
        status="SPIKES · PR DIFFS · DAG OPS"
        accent
      />
      <div className="divide-y divide-border">
        {nodes.map((node) => {
          const Icon = node.icon;
          return (
            <div key={node.type} className="flex items-start gap-3.5 p-4">
              <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center border border-border bg-background text-foreground">
                <Icon className="size-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <span className="font-mono text-[10px] tracking-wider text-muted-foreground">
                  {node.type}
                </span>
                <p className="mt-0.5 truncate font-mono text-xs font-medium text-foreground">
                  {node.title}
                </p>
                <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                  {node.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </FrameMarked>
  );
}

export function ServiceVisual() {
  return (
    <FrameMarked tone="surface" className="overflow-hidden">
      <VisualHeader
        eyebrow="SHARED INBOX & TICKETS"
        status="COLLISION GUARD ACTIVE"
        accent
      />
      <div className="space-y-3.5 p-5">
        <div className="border border-border bg-background p-3.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
              <FileText className="size-3.5" aria-hidden="true" />
              Private Handoff Note (Internal Only)
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">
              confidence 64%
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Reason: restricted topic (refunds). Attempted: checked Refund Policy
            article + billing invoice #INV-4092. Handed to Billing team.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 font-mono text-[11px]">
          {[
            { icon: MessageSquare, kind: "customer", sub: "Portal visible" },
            { icon: Lock, kind: "back_office", sub: "Internal only" },
            { icon: Ticket, kind: "tracker", sub: "Up to 500 linked" },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.kind}
                className="min-w-0 border border-border bg-background p-2.5"
              >
                <Icon className="size-3.5 text-foreground" aria-hidden="true" />
                <p className="mt-1.5 break-words font-medium text-foreground">
                  {item.kind}
                </p>
                <p className="mt-0.5 font-sans text-[11px] text-muted-foreground">
                  {item.sub}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 text-foreground">
            <Users className="size-3.5" aria-hidden="true" />
            Maya is viewing · collision warning live
          </span>
          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
            <Clock className="size-3" aria-hidden="true" />
            Undo / scheduled send
          </span>
        </div>
      </div>
    </FrameMarked>
  );
}
