import { brand } from "@kaneo/branding";
import { Check } from "lucide-react";
import type { Metadata } from "next";
import {
  EditorialCta,
  PageFaqSection,
  SectionEyebrow,
  SectionSplitHeading,
} from "@/components/editorial";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { PricingCompare } from "@/components/landing/pricing-compare";
import { PricingPlans } from "@/components/landing/pricing-plans";
import { SectionNav } from "@/components/landing/section-nav";
import { Headline } from "@/components/landing/stage";
import { CostEstimator } from "@/components/pricing/cost-estimator";
import { withSocialMetadata } from "@/lib/metadata";
import { addOns, faq, tiers, trial, usd } from "@/lib/pricing";
import { pricingNav } from "@/lib/section-navs";

const name = brand.name;

export const metadata: Metadata = withSocialMetadata({
  title: "Pricing",
  description:
    "Starter $10, Growth $40 and Business $120 a month, 20% off yearly, with AI replies included and no seat fees from Growth up. Start a 14-day free trial.",
  alternates: {
    canonical: "/pricing",
  },
});

// The numbers that decide a plan, one row each.
const glance: { label: string; values: string[] }[] = [
  {
    label: "Price, billed monthly",
    values: tiers.map((tier) =>
      tier.price ? `$${tier.price.monthly} a month` : "Custom",
    ),
  },
  {
    label: "Price, billed yearly",
    values: tiers.map((tier) =>
      tier.price
        ? `${usd(tier.price.annual)} a month (${usd(tier.price.annual * 12)} a year)`
        : "Custom contract",
    ),
  },
  {
    label: "AI replies included each month",
    values: tiers.map((tier) => tier.aiReplies),
  },
  {
    label: "Extra AI replies",
    values: tiers.map((tier) => (tier.price ? "$10 per 1,000" : "Custom")),
  },
  { label: "Members", values: tiers.map((tier) => tier.members) },
  {
    label: "Support",
    values: ["Email", "Email", "Priority email", "Direct line to the team"],
  },
  {
    label: "Hosting",
    values: [
      `${name} Cloud`,
      `${name} Cloud`,
      `${name} Cloud`,
      "Dedicated instance in the EU",
    ],
  },
  {
    label: "Free trial",
    values: tiers.map((tier) =>
      tier.price ? "14 days, no card" : "On request",
    ),
  },
  { label: "Best for", values: tiers.map((tier) => tier.bestFor) },
];

export default function PricingPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...pricingNav} />
      <main className="min-h-screen overflow-x-clip bg-background text-foreground">
        <section
          id="plans"
          className="container-site pt-12 pb-16 md:pt-16 md:pb-20"
        >
          <PageIntro
            title="Simple pricing"
            subtitle="AI replies included, no seat fees from Growth up"
            description={`Pick the plan that fits your volume. Every paid plan starts with a ${trial}.`}
          />
          <div className="mt-12">
            <PricingPlans />
          </div>
          <p className="mt-6 flex items-start gap-3 text-[15px] text-muted-foreground">
            <Check
              className="mt-0.5 size-4 shrink-0 text-foreground"
              aria-hidden="true"
            />
            Every plan includes the inbox, the AI assistant, a help center, a
            status page, feedback boards, a public roadmap, a changelog and
            project boards.
          </p>
        </section>

        <section
          id="estimator"
          aria-labelledby="estimator-title"
          className="border-t border-border py-20 md:py-28"
        >
          <div className="container-site">
            <SectionEyebrow
              left="COST ESTIMATOR"
              right="LIVE VOLUME &amp; BYOK MODEL"
              accent
            />
            <SectionSplitHeading
              id="estimator-title"
              lead="Estimate your exact monthly cost"
              accent="and compare against $0.99/outcome stacks"
              description="Slide your conversation volume, resolution rate, and team size. Toggle your own model key (BYOK) to see unlimited uncounted AI replies in action."
              className="mt-6"
            />
            <div className="mt-10">
              <CostEstimator />
            </div>
          </div>
        </section>

        <div className="container-site">
          <section
            aria-labelledby="glance-title"
            className="border-t py-20 md:py-28"
          >
            <Headline
              id="glance-title"
              title="Plans at a glance"
              subtitle="the numbers that decide a plan"
            />
            <div className="mt-12 grid gap-3 md:hidden">
              {tiers.map((tier, index) => (
                <div key={tier.id} className="rounded-2xl border bg-card p-5">
                  <h3 className="text-[17px]">{tier.name}</h3>
                  <dl className="mt-3 text-[14px]">
                    {glance.map((row) => (
                      <div
                        key={row.label}
                        className="flex justify-between gap-6 border-t py-2.5"
                      >
                        <dt className="shrink-0 text-muted-foreground">
                          {row.label}
                        </dt>
                        <dd className="text-right">{row.values[index]}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
            <div className="mt-12 hidden overflow-hidden rounded-2xl border md:block">
              <table className="w-full border-collapse text-left text-[14px]">
                <caption className="sr-only">Plans at a glance</caption>
                <thead className="bg-card">
                  <tr>
                    <th scope="col" className="w-[22%] p-4 font-normal">
                      <span className="sr-only">Detail</span>
                    </th>
                    {tiers.map((tier) => (
                      <th
                        key={tier.id}
                        scope="col"
                        className="p-4 text-[16px] font-normal"
                      >
                        {tier.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {glance.map((row) => (
                    <tr key={row.label} className="border-t">
                      <th
                        scope="row"
                        className="p-4 font-normal text-muted-foreground"
                      >
                        {row.label}
                      </th>
                      {row.values.map((value, index) => (
                        <td key={tiers[index].id} className="p-4">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section
            aria-labelledby="addons-title"
            className="border-t py-20 md:py-28"
          >
            <Headline
              id="addons-title"
              title="Add-ons"
              subtitle="get more out of any plan"
            />
            <ul className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {addOns.map((addOn) => (
                <li
                  key={addOn.name}
                  className="flex flex-col rounded-2xl border bg-card p-6"
                >
                  <h3 className="text-[17px]">{addOn.name}</h3>
                  <p className="mt-2 flex-1 text-[14px] leading-relaxed text-muted-foreground">
                    {addOn.body}
                  </p>
                  <p className="mt-6 text-display-sm tabular-nums">
                    {addOn.price}{" "}
                    <span className="text-[14px] text-muted-foreground">
                      {addOn.unit}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section
            aria-labelledby="compare-title"
            className="border-t py-20 md:py-28"
          >
            <Headline
              id="compare-title"
              title="Compare every plan"
              subtitle="feature by feature"
            />
            <div className="mt-10">
              <PricingCompare />
            </div>
          </section>
        </div>

        <PageFaqSection
          id="pricing-faq"
          title="Pricing FAQs"
          description={`Have a billing or Enterprise question? Email ${brand.supportEmail} or run a 3-year model in the ROI calculator.`}
          items={faq}
        />

        <EditorialCta
          eyebrow="NO SEAT TAX FROM GROWTH UP"
          title={`Start with ${name} free for 14 days`}
          description="Bring your inbox, grounded AI customer agent, help center, status page, feedback boards, roadmap, and projects into one workspace."
          secondaryCta={{ href: "/contact-sales", label: "Contact sales" }}
        />
      </main>
      <Footer />
    </>
  );
}
