"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Logo } from "@/components/landing/logo";
import { Button } from "@/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import {
  Sheet,
  SheetClose,
  SheetPopup,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { track } from "@/lib/analytics";
import { home, links } from "@/lib/home";
import { cn } from "@/lib/utils";

type InlineLink = {
  href: string;
  label: string;
};

const nav = home.nav;

const isExternal = (href: string) => href.startsWith("http");

const within = (pathname: string, hrefs: string[]) =>
  hrefs.some(
    (href) =>
      !isExternal(href) &&
      (pathname === href || pathname.startsWith(`${href}/`)),
  );

function DropdownRow({
  href,
  label,
  description,
}: {
  href: string;
  label: string;
  description: string;
}) {
  return (
    <NavigationMenuLink
      href={href}
      className="group/row block rounded-lg px-3 py-2.5 text-foreground transition-colors hover:bg-stone-100/80 focus:bg-stone-100/80 dark:hover:bg-ink-850 dark:focus:bg-graphite-800"
    >
      <span className="flex items-center justify-between gap-2 text-sm font-medium">
        <span>{label}</span>
        <ArrowRight
          className="size-3.5 text-muted-foreground transition-transform group-hover/row:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </span>
      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
        {description}
      </span>
    </NavigationMenuLink>
  );
}

function SubLinkList({
  items,
  inlinePrefix,
}: {
  items: InlineLink[];
  inlinePrefix?: string;
}) {
  if (inlinePrefix) {
    return (
      <p className="px-3 pt-1 pb-2 text-[13px] leading-relaxed text-muted-foreground">
        {inlinePrefix}{" "}
        {items.map((item, idx) => (
          <span key={item.href}>
            <a href={item.href} className="link-quiet text-foreground">
              {item.label}
            </a>
            {idx < items.length - 1 ? ", " : ""}
          </span>
        ))}
      </p>
    );
  }
  return (
    <ul className="mt-1 space-y-0.5 px-1">
      {items.map((item) => (
        <li key={item.href}>
          <NavigationMenuLink
            href={item.href}
            className="block rounded-md px-2.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-stone-100/80 hover:text-foreground dark:hover:bg-ink-850"
          >
            {item.label}
          </NavigationMenuLink>
        </li>
      ))}
    </ul>
  );
}

const menuSections: {
  label: string;
  hrefs: string[];
  matches?: (pathname: string) => boolean;
  panel: ReactNode;
}[] = [
  {
    label: "Product",
    hrefs: [
      "/customer-agent",
      "/capabilities",
      "/product",
      "/features",
      "/channels",
      "/updates",
    ],
    panel: (
      <div className="w-[680px] p-2">
        <div className="grid grid-cols-2 divide-x divide-border">
          <div className="space-y-1 pr-2">
            <DropdownRow
              href="/customer-agent"
              label="Customer agent overview"
              description="One grounded platform across support and product"
            />
            <SubLinkList
              items={[
                { href: "/product/service", label: "Support & service" },
                { href: "/product/inbox", label: "Shared inbox" },
                { href: "/product/help-center", label: "Help center" },
                { href: "/product/feedback", label: "Feedback boards" },
                {
                  href: "/product/roadmap-changelog",
                  label: "Roadmap & changelog",
                },
                { href: "/product/projects", label: "Projects" },
                { href: "/product/status", label: "Status page" },
              ]}
            />
            <div className="border-t border-border pt-1.5">
              <DropdownRow
                href="/updates"
                label="Product updates"
                description="See recent platform releases"
              />
            </div>
          </div>
          <div className="space-y-1 pl-2">
            <DropdownRow
              href="/capabilities"
              label="How AI works"
              description="The Train, Test, Deploy, Analyze flywheel"
            />
            <SubLinkList
              inlinePrefix="Flywheel:"
              items={[
                { href: "/product/train", label: "Train" },
                { href: "/product/testing", label: "Testing" },
                { href: "/product/procedures", label: "Procedures" },
                { href: "/product/analyze", label: "Analyze" },
              ]}
            />
            <DropdownRow
              href="/product/operator"
              label="Operator & Autopilot"
              description="Conversational Operator, PR diff proposals, and DAG workflows"
            />
            <div className="border-t border-border pt-1.5">
              <DropdownRow
                href="/channels"
                label="Channels"
                description="How customers reach your team"
              />
              <SubLinkList
                inlinePrefix="Supports:"
                items={[
                  { href: "/channels/live-chat", label: "Live chat" },
                  { href: "/channels/email", label: "Email" },
                  { href: "/channels/voice", label: "Voice" },
                  { href: "/channels/social", label: "Social & SMS" },
                  { href: "/channels/slack", label: "Slack" },
                  { href: "/channels/github", label: "GitHub" },
                ]}
              />
            </div>
          </div>
        </div>
        <div className="mt-2 border-t border-border pt-2">
          <NavigationMenuLink
            href="/features"
            className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-stone-100 dark:bg-ink-900 dark:hover:bg-ink-850"
          >
            <span>Explore every capability in one structured index</span>
            <ArrowRight
              className="size-3.5 text-muted-foreground"
              aria-hidden="true"
            />
          </NavigationMenuLink>
        </div>
      </div>
    ),
  },
  {
    label: "AI Technology",
    hrefs: [
      "/ai-engine",
      "/ai-models",
      "/api-platform",
      "/cli",
      "/security",
      "/research",
      "/ai-instructions",
    ],
    panel: (
      <div className="w-[340px] space-y-1 p-2">
        <DropdownRow
          href="/ai-engine"
          label="AI engine"
          description="Retrieval gates, citation guards, and decline policies"
        />
        <SubLinkList
          items={[
            { href: "/ai-models", label: "Models & unlimited BYOK" },
            { href: "/api-platform", label: "API & MCP platform" },
            { href: "/cli", label: "CLI & agent onboarding" },
          ]}
        />
        <div className="border-t border-border pt-1">
          <DropdownRow
            href="/security"
            label="Trust & security"
            description="PostgreSQL RLS, SSO, GDPR, and AI guardrails"
          />
          <DropdownRow
            href="/research"
            label="AI research & evals"
            description="Architecture essays from our 14-suite eval harness"
          />
        </div>
      </div>
    ),
  },
  {
    label: "Integrations",
    hrefs: ["/integrations"],
    panel: (
      <div className="w-[360px] space-y-1 p-2">
        <DropdownRow
          href="/integrations/helpdesk"
          label="Works alongside any helpdesk"
          description="Connect or migrate cleanly without downtime"
        />
        <SubLinkList
          inlinePrefix="Including:"
          items={[
            { href: "/integrations/zendesk", label: "Zendesk" },
            { href: "/integrations/intercom", label: "Intercom" },
            { href: "/integrations/salesforce", label: "Salesforce" },
            { href: "/integrations/hubspot", label: "HubSpot" },
            { href: "/integrations/freshdesk", label: "Freshdesk" },
          ]}
        />
        <div className="border-t border-border pt-1">
          <DropdownRow
            href="/integrations"
            label="API, MCP & 38 connectors"
            description="Search every integration and connect custom MCP servers"
          />
        </div>
      </div>
    ),
  },
  {
    label: "Customers",
    hrefs: [
      "/customers",
      "/solutions",
      "/startups",
      "/alternatives",
      "/fin-alternative",
    ],
    matches: (pathname) => pathname.endsWith("-alternative"),
    panel: (
      <div className="w-[340px] space-y-1 p-2">
        <DropdownRow
          href="/customers"
          label="Customer architectures"
          description="Customer Zero and reference deployment playbooks"
        />
        <SubLinkList
          inlinePrefix="By team:"
          items={[
            { href: "/solutions/saas", label: "SaaS" },
            { href: "/solutions/product", label: "Product" },
            { href: "/solutions/agencies", label: "Agencies" },
            { href: "/solutions/developer-tools", label: "Dev tools" },
          ]}
        />
        <SubLinkList
          inlinePrefix="By industry & scale:"
          items={[
            { href: "/solutions/enterprise", label: "Enterprise" },
            { href: "/solutions/ecommerce", label: "Ecommerce" },
            { href: "/solutions/fintech", label: "Fintech" },
            { href: "/startups", label: "Startups" },
          ]}
        />
        <div className="border-t border-border pt-1">
          <DropdownRow
            href="/alternatives"
            label="Compare alternatives"
            description="Side-by-side vs Fin, Intercom, Zendesk, and more"
          />
        </div>
      </div>
    ),
  },
  {
    label: "Resources",
    hrefs: [
      "/blueprint",
      "/learn",
      "/guides",
      "/glossary",
      "/blog",
      "/roi-calculator",
      "/docs",
      "/api-reference",
      "/deployment-services",
      "/about",
      "/careers",
    ],
    panel: (
      <div className="grid w-[560px] grid-cols-2 divide-x divide-border p-2">
        <div className="space-y-1 pr-2">
          <p className="eyebrow-mono px-3 pt-1">Learn</p>
          <DropdownRow
            href="/blueprint"
            label="AI Support Blueprint"
            description="12-part playbook for launching & scaling AI support"
          />
          <DropdownRow
            href="/learn"
            label="Learn hub & guides"
            description="Deep practical guides for support & product teams"
          />
          <DropdownRow
            href="/glossary"
            label="Support & AI glossary"
            description="48 technical definitions from RAG to RLS"
          />
          <DropdownRow
            href="/roi-calculator"
            label="ROI calculator"
            description="Model 3-year savings vs per-outcome AI pricing"
          />
        </div>
        <div className="space-y-1 pl-2">
          <p className="eyebrow-mono px-3 pt-1">Docs & Company</p>
          <SubLinkList
            items={[
              { href: "/docs", label: "Documentation" },
              { href: "/api-reference", label: "API reference" },
              { href: "/deployment-services", label: "Deployment services" },
              { href: "/blog", label: "Blog" },
              { href: "/about", label: "About" },
              { href: "/careers", label: "Careers" },
              { href: "/support", label: "Support" },
            ]}
          />
        </div>
      </div>
    ),
  },
];

const mobileGroups: { title: string; items: InlineLink[] }[] = [
  {
    title: "Product",
    items: [
      { href: "/customer-agent", label: "Customer agent" },
      { href: "/capabilities", label: "AI flywheel" },
      { href: "/product/service", label: "Support & service" },
      { href: "/product/inbox", label: "Shared inbox" },
      { href: "/product/feedback", label: "Feedback & roadmap" },
      { href: "/channels", label: "Channels" },
    ],
  },
  {
    title: "AI & Integrations",
    items: [
      { href: "/ai-engine", label: "AI engine" },
      { href: "/ai-models", label: "Models & BYOK" },
      { href: "/api-platform", label: "API & MCP" },
      { href: "/cli", label: "Agent CLI" },
      { href: "/integrations", label: "Integrations" },
      { href: "/security", label: "Security" },
    ],
  },
  {
    title: "Customers & Resources",
    items: [
      { href: "/customers", label: "Customers" },
      { href: "/solutions/enterprise", label: "Enterprise" },
      { href: "/startups", label: "Startups" },
      { href: "/blueprint", label: "Blueprint" },
      { href: "/roi-calculator", label: "ROI calculator" },
      { href: "/docs", label: "Documentation" },
      { href: "/blog", label: "Blog" },
      { href: "/glossary", label: "Glossary" },
    ],
  },
];

const pill =
  "h-9 rounded-full bg-transparent px-2.5 text-[14px] font-normal text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus:bg-transparent data-[state=open]:bg-transparent data-[state=open]:text-foreground data-[active=true]:text-foreground";

const quiet =
  "h-9 items-center rounded-full px-3 text-[14px] font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function Navbar() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "sticky top-0 z-50 h-[72px] border-b transition-[background-color,border-color] duration-300 motion-reduce:transition-none",
        scrolled
          ? "border-border bg-background/85 backdrop-blur-xl"
          : "border-transparent bg-background/70 backdrop-blur-sm",
      )}
    >
      <div className="container-site flex h-[72px] items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <a
            className="-mx-1.5 flex h-9 w-fit shrink-0 items-center rounded-full px-1.5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            href="/"
            aria-label={nav.homeLabel}
          >
            <Logo />
          </a>
          <NavigationMenu
            className="max-lg:hidden"
            delayDuration={60}
            skipDelayDuration={300}
          >
            <NavigationMenuList className="gap-0.5">
              {menuSections.map((section) => (
                <NavigationMenuItem key={section.label}>
                  <NavigationMenuTrigger
                    data-active={
                      within(pathname, section.hrefs) ||
                      Boolean(section.matches?.(pathname))
                    }
                    className={cn(
                      pill,
                      "gap-1 *:[svg]:size-3 *:[svg]:opacity-50",
                    )}
                  >
                    {section.label}
                  </NavigationMenuTrigger>
                  <NavigationMenuContent className="top-0! mt-0! data-[motion=from-end]:slide-in-from-right-8! data-[motion=from-start]:slide-in-from-left-8! data-[motion=to-end]:slide-out-to-right-8! data-[motion=to-start]:slide-out-to-left-8! motion-reduce:animate-none!">
                    {section.panel}
                  </NavigationMenuContent>
                </NavigationMenuItem>
              ))}
              <NavigationMenuItem>
                <NavigationMenuLink
                  href="/pricing"
                  data-active={pathname === "/pricing"}
                  aria-current={pathname === "/pricing" ? "page" : undefined}
                  className={cn(pill, "inline-flex items-center")}
                >
                  {nav.pricing}
                </NavigationMenuLink>
              </NavigationMenuItem>
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        <div className="flex items-center justify-end gap-1.5">
          <a className={cn(quiet, "hidden xl:inline-flex")} href={links.signIn}>
            {nav.signIn}
          </a>
          <a
            className={cn(quiet, "hidden md:inline-flex")}
            href="/contact-sales"
          >
            Contact sales
          </a>
          <Button
            variant="outline"
            className="hidden h-9 rounded-none px-3.5 text-[14px] font-medium sm:inline-flex"
            render={<a href="/demo" />}
          >
            View demo
          </Button>
          <Button
            className={cn(
              "h-9 rounded-none px-4 text-[14px] font-medium",
              track("Start free", "nav"),
            )}
            render={<a href={links.signUp} />}
          >
            {home.hero.primaryCta}
          </Button>
          <MobileNavigation pathname={pathname} />
        </div>
      </div>
    </header>
  );
}

function MobileNavigation({ pathname }: { pathname: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={nav.menu}
        render={
          <Button
            className="size-9 rounded-full lg:hidden"
            size="icon"
            variant="ghost"
          />
        }
      >
        <Menu className="size-5" aria-hidden="true" />
      </SheetTrigger>
      <SheetPopup
        side="top"
        showCloseButton={false}
        className="max-h-dvh overflow-y-auto bg-background pb-[env(safe-area-inset-bottom)] motion-reduce:transition-none"
      >
        <SheetTitle className="sr-only">{nav.menu}</SheetTitle>
        <div className="sticky top-0 z-10 flex h-16 shrink-0 items-center justify-between border-b bg-background/90 px-4 backdrop-blur-xl">
          <a href="/" aria-label={nav.homeLabel} onClick={() => setOpen(false)}>
            <Logo />
          </a>
          <SheetClose
            aria-label={nav.closeMenu}
            render={
              <Button
                className="size-10 rounded-full"
                size="icon"
                variant="ghost"
              />
            }
          >
            <X className="size-5" aria-hidden="true" />
          </SheetClose>
        </div>
        <nav aria-label={nav.menu} className="px-3 pt-2 pb-4">
          {mobileGroups.map((group) => (
            <div key={group.title} className="border-b py-3 last:border-b-0">
              <p className="eyebrow-mono px-2 pb-1.5">{group.title}</p>
              <ul className="grid sm:grid-cols-2">
                {group.items.map((item) => {
                  const current = within(pathname, [item.href]);
                  return (
                    <li key={item.href}>
                      <a
                        href={item.href}
                        aria-current={current ? "page" : undefined}
                        onClick={() => setOpen(false)}
                        className={cn(
                          "flex min-h-11 items-center rounded-lg px-2.5 text-[15px] font-medium transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-850",
                          current && "bg-stone-100 dark:bg-ink-850",
                        )}
                      >
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <a
            href="/pricing"
            onClick={() => setOpen(false)}
            aria-current={pathname === "/pricing" ? "page" : undefined}
            className="mt-1 flex min-h-12 items-center justify-between rounded-lg px-2.5 text-[15px] font-medium hover:bg-stone-100 dark:hover:bg-ink-850"
          >
            {nav.pricing}
            <ArrowRight
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </a>
        </nav>
        <div className="sticky bottom-0 space-y-2 border-t bg-background/90 px-4 py-4 backdrop-blur-xl">
          <div className="grid grid-cols-2 gap-3">
            <Button
              className="h-11 rounded-none"
              variant="outline"
              render={<a href="/demo" onClick={() => setOpen(false)} />}
            >
              View demo
            </Button>
            <Button
              className={cn("h-11 rounded-none", track("Start free", "menu"))}
              render={<a href={links.signUp} onClick={() => setOpen(false)} />}
            >
              {home.hero.primaryCta}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 pt-1">
            <a
              href="/contact-sales"
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center justify-center rounded-lg text-[14px] font-medium text-muted-foreground transition-colors hover:bg-stone-100 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring dark:hover:bg-ink-850"
            >
              Contact sales
            </a>
            <a
              href={links.signIn}
              onClick={() => setOpen(false)}
              className="flex min-h-10 items-center justify-center rounded-lg text-[14px] font-medium text-muted-foreground transition-colors hover:bg-stone-100 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring dark:hover:bg-ink-850"
            >
              {nav.signIn}
            </a>
          </div>
        </div>
      </SheetPopup>
    </Sheet>
  );
}
