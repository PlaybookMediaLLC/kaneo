import { Logo } from "@/components/landing/logo";
import { ThemeToggle } from "@/components/landing/theme-toggle";
import { press } from "@/lib/press";
import { appStoreUrl } from "@/lib/product";

type FooterLink = { href: string; label: string; external?: boolean };

const groups: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/product/inbox", label: "Inbox" },
      { href: "/product/ai", label: "AI assistant" },
      { href: "/product/help-center", label: "Help center" },
      { href: "/product/feedback", label: "Feedback & roadmap" },
      { href: "/integrations", label: "Integrations" },
      { href: "/pricing", label: "Pricing" },
      ...(appStoreUrl
        ? [{ href: appStoreUrl, label: "iOS app", external: true }]
        : []),
    ],
  },
  {
    title: "Solutions",
    links: [
      { href: "/solutions/saas", label: "SaaS support" },
      { href: "/solutions/product", label: "Product teams" },
      { href: "/solutions/agencies", label: "Agencies" },
      { href: "/solutions/developer-tools", label: "Developer tools" },
      { href: "/security", label: "Security" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/demo", label: "Talk to us" },
      { href: "/press", label: press.title },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/docs", label: "Documentation" },
      { href: "/api-reference", label: "API reference" },
      { href: "/guides", label: "Guides" },
      { href: "/alternatives", label: "Compare" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "mailto:support@kaneo.app", label: "Email support" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t bg-background">
      <div className="container-site">
        <div className="grid gap-12 py-20 md:grid-cols-[1.1fr_2.4fr] md:py-24">
          <div className="space-y-4">
            <a href="/" aria-label="Home" className="inline-flex">
              <Logo />
            </a>
            <p className="max-w-[18rem] text-pretty text-[15px] leading-relaxed text-muted-foreground">
              Customer support that ships what customers ask for.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 lg:grid-cols-[repeat(5,max-content)] lg:justify-between"
          >
            {groups.map((group) => (
              <div key={group.title} className="min-w-0 text-sm">
                <p className="text-[15px] text-foreground">{group.title}</p>
                <ul className="mt-4 space-y-3">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        className="break-words text-[15px] text-muted-foreground transition-colors hover:text-foreground"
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
          <span>© {new Date().getFullYear()} PlaybookMedia LLC</span>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
