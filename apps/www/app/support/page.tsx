import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import { PageIntro } from "@/components/landing/page-intro";
import { SectionNav } from "@/components/landing/section-nav";
import { withSocialMetadata } from "@/lib/metadata";
import { companyNav } from "@/lib/section-navs";

export const metadata: Metadata = withSocialMetadata({
  title: "Support",
  description: `Get help with ${brand.name}: email support, documentation, signing in on web and mobile, deleting your account, and privacy or security requests.`,
  alternates: { canonical: "/support" },
});

const email = `mailto:${brand.supportEmail}?subject=Support%20request`;
const app = new URL(brand.clientUrl).host;

// Only describe what the product does today; no response times are promised.
const topics = [
  {
    title: "Email support",
    body: "Write from the address on your account. Include your workspace name and, for a bug, the steps that cause it.",
    link: { href: email, label: brand.supportEmail },
  },
  {
    title: "Documentation",
    body: "Setup guides, how-tos and the full API reference.",
    link: { href: "/docs", label: "Read the docs" },
  },
  {
    title: "Signing in",
    body: `Use the web app at ${app} or the iOS and Android apps. On a self-hosted instance, enter your server's address on the mobile sign-in screen.`,
    link: { href: brand.clientUrl, label: `Open ${app}` },
  },
  {
    title: "Delete your account",
    body: "Delete it yourself in the web app under Settings → Profile, or in the mobile app under Account.",
  },
  {
    title: "Privacy requests",
    body: "To export or erase personal data, email us from the address on your account.",
    link: { href: "/privacy", label: "Privacy policy" },
  },
  {
    title: "Security reports",
    body: "Found a vulnerability? Report it privately and we'll follow up.",
    link: { href: "/security", label: "Security" },
  },
];

export default function SupportPage() {
  return (
    <>
      <Navbar />
      <SectionNav {...companyNav} current="/support" />
      <main className="min-h-screen bg-background text-foreground">
        <section className="pt-12 pb-12 md:pt-16">
          <div className="container-site">
            <PageIntro
              eyebrow="Support"
              title={`Get help with ${brand.name}`}
              description="Email us, read the docs, or manage your account yourself."
            />
          </div>
        </section>
        <section className="pb-20" aria-label="Ways to get help">
          <div className="container-site">
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {topics.map((topic) => (
                <li
                  key={topic.title}
                  className="rounded-2xl border bg-card p-6"
                >
                  <h2 className="text-[17px] tracking-[-0.01em]">
                    {topic.title}
                  </h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                    {topic.body}
                  </p>
                  {topic.link && (
                    <a
                      href={topic.link.href}
                      className="mt-3 inline-block text-[15px] text-foreground link-quiet"
                    >
                      {topic.link.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
