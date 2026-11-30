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
      { href: "/mobile", label: "Mobile app" },
      { href: "/pricing", label: "Pricing" },
      { href: "/plugins", label: "Plugins" },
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
      { href: "/solutions/oss", label: "Open source" },
      { href: "/security", label: "Security" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/demo", label: "Talk to us" },
      { href: "/blog", label: "Blog" },
      { href: "/community", label: "Community" },
      { href: "/press", label: press.title },
      {
        href: "https://github.com/sponsors/andrejsshell",
        label: "Sponsor",
        external: true,
      },
      {
        href: "https://discord.com/invite/rU4tSyhXXU",
        label: "Discord",
        external: true,
      },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/docs", label: "Documentation" },
      { href: "/docs/core", label: "Self-hosting" },
      { href: "/api-reference", label: "API reference" },
      { href: "/guides", label: "Guides" },
      { href: "/alternatives", label: "Compare" },
      {
        href: "https://github.com/usekaneo/kaneo/blob/main/CONTRIBUTING.md",
        label: "Contributing",
        external: true,
      },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      {
        href: "https://github.com/usekaneo/kaneo/blob/main/LICENSE",
        label: "Licence",
        external: true,
      },
      { href: "mailto:support@kaneo.app", label: "support@kaneo.app" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t bg-stone-50 px-6 py-14 sm:py-20 dark:bg-graphite-950">
      <div className="mx-auto w-full max-w-6xl">
        <div className="grid gap-12 md:grid-cols-[1.2fr_2fr]">
          <div className="space-y-4">
            <a href="/" aria-label="Kaneo home" className="inline-flex">
              <Logo />
            </a>
            <p className="max-w-xs text-pretty text-sm leading-relaxed text-muted-foreground">
              Open-source customer support, feedback and projects in one place.
              Hosted by us or by you.
            </p>
            <a
              href="https://github.com/usekaneo/kaneo"
              className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
            >
              GitHub
            </a>
          </div>
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5"
          >
            {groups.map((group) => (
              <div key={group.title} className="min-w-0 space-y-3 text-sm">
                <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </p>
                <ul className="space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        className="break-words text-foreground/80 transition-colors hover:text-foreground"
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
        <div className="mt-14 flex items-center justify-between border-t pt-6 text-xs text-muted-foreground">
          <span>English</span>
          <ThemeToggle />
        </div>
      </div>
    </footer>
  );
}
