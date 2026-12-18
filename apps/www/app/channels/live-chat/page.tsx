import { brand, brandText } from "@kaneo/branding";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import {
  EditorialCta,
  EditorialHero,
  FrameMarked,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { CopyButton } from "@/components/landing/copy-button";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import {
  liveChatFaqs,
  widgetFrameworks,
  widgetSecurityAndLocales,
  widgetSurfaces,
} from "@/lib/channels";
import { links } from "@/lib/home";
import { withSocialMetadata } from "@/lib/metadata";

const name = brand.name;
const widgetPkg = brandText("@quills/widget");

export const metadata: Metadata = withSocialMetadata({
  title: "Live Chat & Embeddable Widget",
  description: `Embed the ${name} Messenger Widget across 10+ web frameworks and 4 native mobile SDKs: Home, Messages, Help + AI Ask, Feedback, Roadmap, Changelog, Surveys, Screenshot Annotation, 13 locales incl. RTL Arabic, HS256 JWT identity, and SHA-256 PoW anti-spam.`,
  alternates: { canonical: "/channels/live-chat" },
});

export default function LiveChatChannelPage() {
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
          eyebrow="LIVE CHAT & EMBEDDABLE WIDGET"
          title="An embeddable messenger that does more than chat"
          highlight="more than chat"
          description={`Ship real-time support chat, grounded AI Ask, Help Center search, Feedback boards, Roadmap, Changelog, Surveys, and Screenshot Annotation inside one package for 10+ web frameworks and 4 native mobile SDKs.`}
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{
            href: "#mobile-sdks",
            label: "View framework & SDK tabs",
          }}
          badges={[
            "8 built-in widget surfaces",
            "13 locales incl. RTL Arabic",
            "HS256 JWT verified identity",
            "SHA-256 PoW anti-spam",
          ]}
          visual={
            <FrameMarked tone="signal" className="p-6 md:p-7">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="eyebrow-mono text-foreground">
                  MESSENGER SURFACES
                </span>
                <span className="eyebrow-mono">{widgetPkg}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-sm">
                {widgetSurfaces.map((surface, index) => (
                  <div
                    key={surface.name}
                    className="border border-border bg-background p-3"
                  >
                    <p className="font-mono text-[11px] text-muted-foreground">
                      0{index + 1}
                    </p>
                    <p className="mt-1 font-medium text-foreground">
                      {surface.name}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-4 border-t border-border pt-3 font-mono text-xs text-muted-foreground">
                Verified identity: HS256 JWT · Anti-spam: SHA-256 PoW · Locales:
                13 (incl. RTL Arabic)
              </p>
            </FrameMarked>
          }
        />

        <section aria-labelledby="surfaces-heading" className="py-16 md:py-24">
          <div className="container-site">
            <SectionEyebrow
              left="IN-WIDGET CAPABILITIES"
              right="CHAT + HELP + PRODUCT LOOP"
              accent
            />
            <SectionSplitHeading
              id="surfaces-heading"
              className="mt-6"
              lead="Eight customer surfaces,"
              accent="one lightweight embed"
              description="Enable only the tabs you want per brand. Every conversation, vote, survey response, and annotated screenshot lands in one workspace with full user context."
            />

            <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {widgetSurfaces.map((surface, index) => (
                <div
                  key={surface.name}
                  className="border border-border bg-background p-6"
                >
                  <span className="font-mono text-xs text-muted-foreground">
                    0{index + 1}
                  </span>
                  <h3 className="mt-3 text-base font-medium text-foreground">
                    {surface.name}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {surface.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          aria-labelledby="security-locales-heading"
          className="border-t border-border bg-stone-50 py-16 dark:bg-ink-900 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="IDENTITY, ABUSE PROTECTION & I18N"
              right="PRODUCTION HARDENED"
              accent
            />
            <h2
              id="security-locales-heading"
              className="mt-6 text-display-sm md:text-display-md"
            >
              Global localization and verified identity built in
            </h2>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {widgetSecurityAndLocales.map((item) => (
                <FrameMarked
                  key={item.title}
                  tone="default"
                  className="p-6 md:p-7"
                >
                  <p className="eyebrow-mono">{item.eyebrow}</p>
                  <h3 className="mt-3 text-lg font-medium text-foreground">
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

        <section
          id="mobile-sdks"
          aria-labelledby="frameworks-heading"
          className="scroll-mt-24 border-t border-border py-16 md:py-24"
        >
          <div className="container-site">
            <SectionEyebrow
              left="WEB FRAMEWORKS & NATIVE MOBILE SDKS"
              right="10 TARGETS"
              accent
            />
            <SectionSplitHeading
              id="frameworks-heading"
              className="mt-6"
              lead="Drop into any web framework"
              accent="or native mobile app"
              description="First-class adapters for React, Next.js, Vue, Svelte, Solid, plain HTML (plus Web Components, Tauri, and Electron), alongside native Swift, Kotlin, Flutter, and React Native SDKs."
            />

            <div className="mt-10">
              <Tabs defaultValue="react">
                <TabsList className="flex-wrap rounded-none border border-border bg-stone-50 p-1 dark:bg-ink-900">
                  {widgetFrameworks.map((framework) => (
                    <TabsTab
                      key={framework.id}
                      value={framework.id}
                      className="rounded-none px-3.5 font-mono text-xs"
                    >
                      {framework.label}
                    </TabsTab>
                  ))}
                </TabsList>

                {widgetFrameworks.map((framework) => (
                  <TabsPanel
                    key={framework.id}
                    value={framework.id}
                    className="mt-4"
                  >
                    <FrameMarked tone="default" className="overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border bg-background px-4 py-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="eyebrow-mono text-foreground">
                            {framework.kind === "mobile"
                              ? "NATIVE MOBILE SDK"
                              : "WEB WIDGET ADAPTER"}
                          </span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {framework.filename}
                          </span>
                          <span className="border border-border bg-stone-50 px-2 py-0.5 font-mono text-[11px] text-foreground dark:bg-ink-900">
                            {framework.install}
                          </span>
                        </div>
                        <CopyButton
                          text={framework.code}
                          label={`Copy ${framework.label}`}
                        />
                      </div>
                      <pre className="overflow-x-auto bg-ink-950 p-5 font-mono text-[13px] leading-relaxed text-paper-100">
                        <code>{framework.code}</code>
                      </pre>
                    </FrameMarked>
                  </TabsPanel>
                ))}
              </Tabs>
            </div>
          </div>
        </section>

        <PageFaqSection
          title="Live Chat & Widget FAQs"
          description="Framework support, verified JWT sessions, anti-spam, and localization."
          items={liveChatFaqs}
        />

        <EditorialCta
          eyebrow="EMBED IN MINUTES"
          title="Add live chat, AI Ask, and feedback to your product today"
          description="Or let Claude Code, Codex, or Cursor install the matching widget adapter automatically from /getting-started.md."
          primaryCta={{ href: links.signUp, label: "Start 14-day free trial" }}
          secondaryCta={{ href: "/cli", label: "Set up via AI coding agent" }}
        />
      </main>
      <Footer />
    </>
  );
}
