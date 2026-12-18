import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { githubCapabilities, githubFaqs } from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "GitHub Issues Inbox",
  description: `Bidirectional GitHub Issues Inbox in ${name}: GitHub issues land straight in your shared support queue, teammate replies post back as GitHub comments, and every thread links directly to Feedback Boards and Project Tasks.`,
  alternates: { canonical: "/channels/github" },
});

const loopSteps = [
  {
    step: "01",
    tag: "GITHUB → INBOX",
    title: "Issue opened on GitHub",
    detail:
      "New issues and comments ingest straight into your shared support queue with repository metadata.",
  },
  {
    step: "02",
    tag: "SHARED TRIAGE",
    title: "Internal notes, SLAs & Copilot",
    detail:
      "Teammates collaborate privately, assign owners, and draft grounded replies without exposing internal notes.",
  },
  {
    step: "03",
    tag: "INBOX → GITHUB",
    title: "Reply posts as a GitHub comment",
    detail:
      "Sending a public reply publishes directly back onto the original GitHub issue thread.",
  },
  {
    step: "04",
    tag: "PRODUCT GRAPH",
    title: "Linked to Feedback, Projects & Releases",
    detail:
      "Attach the thread to a Feedback post or Project task so everyone affected is updated when the release verifies.",
  },
];

export default function GithubChannelPage() {
  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-background text-foreground">
        <div className="border-b border-border py-3">
          <div className="container-site">
            <a
              href="/channels"
              className="link-quiet inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All channels
            </a>
          </div>
        </div>

        <EditorialHero
          eyebrow={`GITHUB ISSUES INBOX · ${name.toUpperCase()} DIFFERENTIATOR`}
          title="Turn GitHub Issues into a bidirectional support queue"
          highlight="bidirectional support queue"
          description={`For developer tools and product-led software teams, bug reports and support requests arrive on GitHub every day. ${name} brings GitHub issues straight into your shared inbox, posts teammate replies back as GitHub comments, and links every thread directly to Feedback Boards and Project Tasks.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "/product/feedback",
            label: "See Feedback & Roadmap",
          }}
          badges={[
            "Bidirectional issue & comment sync",
            "Private teammate notes & SLAs",
            "Direct Feedback & Project links",
            "Verified release notifications",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  BIDIRECTIONAL ISSUE LOOP
                </span>
                <span className="eyebrow-mono">
                  GITHUB ↔ {name.toUpperCase()}
                </span>
              </div>
              <ol className="mt-4 space-y-2.5">
                {loopSteps.map((item) => (
                  <li
                    key={item.step}
                    className="border border-border bg-background p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-foreground">
                        {item.step} · {item.title}
                      </span>
                      <span className="eyebrow-mono shrink-0">{item.tag}</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ol>
            </FrameMarked>
          }
        />

        <section
          aria-labelledby="github-capabilities-heading"
          className="py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="WHY TEAMS LOVE IT"
              right="BUILT FOR PRODUCT & DEV TOOLS"
              accent
            />
            <SectionSplitHeading
              id="github-capabilities-heading"
              className="mt-6"
              lead="Support answers in one queue."
              accent="Engineering ships from linked context."
              description="Most helpdesks treat GitHub as an external link pasted into a note. We make GitHub issues first-class support conversations wired directly into your product workflow."
            />

            <div className="mt-12 grid gap-6 md:grid-cols-2">
              {githubCapabilities.map((item) => (
                <FrameMarked
                  key={item.title}
                  tone="default"
                  className="p-6 md:p-8"
                >
                  <p className="eyebrow-mono">{item.eyebrow}</p>
                  <h3 className="mt-3 text-xl font-medium text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </FrameMarked>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-stone-50 py-14 dark:bg-ink-900 md:py-20">
          <div className="container-site">
            <SectionEyebrow left="CONNECTED WORKFLOWS" right="CLOSE THE LOOP" />
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                {
                  eyebrow: "SHARED INBOX",
                  title: "Manage GitHub alongside chat & email",
                  body: "Apply the same SLA policies, macros, assignments, collision protection, and Copilot assistance across every queue.",
                  href: "/product/inbox",
                },
                {
                  eyebrow: "FEEDBACK BOARDS",
                  title: "Roll GitHub requests into customer demand",
                  body: "Link incoming issues to Feedback posts so product managers see combined demand from chat, email, portal, and GitHub.",
                  href: "/product/feedback",
                },
                {
                  eyebrow: "PROJECT BOARDS",
                  title: "Track fixes straight into verified releases",
                  body: "Connect issues to engineering project tasks and notify reporters automatically when the fix ships.",
                  href: "/product/projects",
                },
              ].map((card) => (
                <a
                  key={card.href}
                  href={card.href}
                  className="group flex flex-col justify-between border border-border bg-background p-6 transition-colors hover:border-foreground/40"
                >
                  <div>
                    <p className="eyebrow-mono">{card.eyebrow}</p>
                    <h3 className="mt-3 text-lg font-medium text-foreground group-hover:underline">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {card.body}
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 font-mono text-xs text-foreground">
                    Explore
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>
          </div>
        </section>

        <PageFaqSection
          title="GitHub Issues Inbox FAQs"
          description="Bidirectional comments, private notes, and Feedback/Project links."
          items={githubFaqs}
        />

        <EditorialCta
          eyebrow="CONNECT YOUR REPOSITORIES"
          title="Stop losing customer issues across GitHub tabs"
          description="Route GitHub issues into your shared support inbox, reply back as native comments, and ship fixes linked to real customer demand."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/channels", label: "Explore all channels" }}
        />
      </main>
      <Footer />
    </>
  );
}
