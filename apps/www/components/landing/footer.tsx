import { Logo } from "@/components/landing/logo";
import { ThemeToggle } from "@/components/landing/theme-toggle";
import { press } from "@/lib/press";
import { appStoreUrl } from "@/lib/product";

type FooterLink = { href: string; label: string; external?: boolean };

const groups: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/customer-agent", label: "Customer agent" },
      { href: "/capabilities", label: "AI flywheel" },
      { href: "/product/service", label: "Support & service" },
      { href: "/product/inbox", label: "Inbox" },
      { href: "/product/ai", label: "AI assistant" },
      { href: "/product/train", label: "Train" },
      { href: "/product/testing", label: "Testing & evals" },
      { href: "/product/analyze", label: "Analyze" },
      { href: "/product/procedures", label: "Procedures" },
      { href: "/product/operator", label: "Autopilot & ops" },
      { href: "/product/help-center", label: "Help center" },
      { href: "/product/status", label: "Status page" },
      { href: "/product/feedback", label: "Feedback boards" },
      { href: "/product/roadmap-changelog", label: "Roadmap & changelog" },
      { href: "/product/projects", label: "Projects" },
      { href: "/product/widget", label: "Messenger widget" },
      { href: "/features", label: "All features" },
    ],
  },
  {
    title: "AI & Channels",
    links: [
      { href: "/ai-engine", label: "AI engine" },
      { href: "/ai-models", label: "Models & BYOK" },
      { href: "/api-platform", label: "API & MCP platform" },
      { href: "/cli", label: "Agent CLI setup" },
      { href: "/research", label: "AI research" },
      { href: "/channels", label: "All channels" },
      { href: "/channels/live-chat", label: "Live chat & SDKs" },
      { href: "/channels/email", label: "Email & mailboxes" },
      { href: "/channels/voice", label: "Voice AI" },
      { href: "/channels/social", label: "Social & SMS" },
      { href: "/channels/slack", label: "Slack agent" },
      { href: "/channels/github", label: "GitHub inbox" },
      { href: "/integrations", label: "Integrations" },
      { href: "/integrations/helpdesk", label: "Helpdesk coexistence" },
      { href: "/security", label: "Security & trust" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { href: "/solutions/saas", label: "SaaS support" },
      { href: "/solutions/product", label: "Product teams" },
      { href: "/solutions/agencies", label: "Agencies" },
      { href: "/solutions/developer-tools", label: "Developer tools" },
      { href: "/solutions/enterprise", label: "Enterprise" },
      { href: "/solutions/ecommerce", label: "Ecommerce" },
      { href: "/solutions/fintech", label: "Fintech & regulated" },
      { href: "/customers", label: "Customers" },
      { href: "/startups", label: "Startups" },
      { href: "/deployment-services", label: "Deployment services" },
      { href: "/alternatives", label: "Compare tools" },
      { href: "/fin-alternative", label: "vs Fin" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/pricing", label: "Pricing" },
      { href: "/roi-calculator", label: "ROI calculator" },
      { href: "/demo", label: "Interactive demo" },
      { href: "/blueprint", label: "AI support blueprint" },
      { href: "/learn", label: "Learn hub" },
      { href: "/guides", label: "Guides" },
      { href: "/glossary", label: "Support glossary" },
      { href: "/blog", label: "Blog" },
      { href: "/updates", label: "Product updates" },
      { href: "/docs", label: "Documentation" },
      { href: "/api-reference", label: "API reference" },
      { href: "/ai-instructions", label: "Facts for AI" },
      { href: "/llms.txt", label: "llms.txt" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/careers", label: "Careers" },
      { href: "/contact-sales", label: "Contact sales" },
      { href: "/press", label: press.title },
      { href: "/support", label: "Support" },
      { href: "/site-map", label: "Site map" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      ...(appStoreUrl
        ? [{ href: appStoreUrl, label: "iOS app", external: true }]
        : []),
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="container-site">
        <div className="grid gap-12 py-20 md:grid-cols-[0.9fr_2.6fr] md:py-24">
          <div className="space-y-4">
            <a href="/" aria-label="Home" className="inline-flex">
              <Logo />
            </a>
            <p className="max-w-[18rem] text-pretty text-[15px] leading-relaxed text-muted-foreground">
              Customer support, grounded AI, and product feedback in one
              workspace.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:grid-cols-5"
          >
            {groups.map((group) => (
              <div key={group.title} className="min-w-0 text-sm">
                <p className="eyebrow-mono text-foreground">{group.title}</p>
                <ul className="mt-4 space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        className="break-words text-[14px] text-muted-foreground transition-colors hover:text-foreground"
                        {...(link.external
                          ? { target: "_blank", rel: "noreferrer" }
                          : {})}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t py-6 text-[13px] text-muted-foreground">
          {/* The operating company, as named in the terms and privacy policy. */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span>© {new Date().getFullYear()} PlaybookMedia LLC</span>
            <a href="/privacy" className="hover:text-foreground">
              Privacy
            </a>
            <a href="/terms" className="hover:text-foreground">
              Terms
            </a>
            <a href="/security" className="hover:text-foreground">
              Security
            </a>
            <a href="/site-map" className="hover:text-foreground">
              Site map
            </a>
          </div>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
