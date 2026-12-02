"use client";

import {
  Activity,
  ArrowRight,
  ChevronRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  FileText,
  Inbox,
  LifeBuoy,
  Lightbulb,
  Map as MapIcon,
  Megaphone,
  Menu,
  MessageCircle,
  Rocket,
  Route,
  Sparkles,
  SquareKanban,
  UsersRound,
  X,
} from "lucide-react";
import { GithubIcon } from "@/components/icons/github-icon";
import {
  IconTile,
  type TileIcon,
  type TileTone,
} from "@/components/landing/home/icon-tile";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Shot } from "@/components/landing/home/kit";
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
import { home, links } from "@/lib/home";
import { screenshots } from "@/lib/screenshots";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics";

const nav = home.nav;

// Product areas and solutions keep the tone colours used across the site, on the same icon
// tiles as the homepage; resources sit on quiet grey tiles.
const marks: Record<string, { icon: TileIcon; tone: TileTone }> = {
  "/product/inbox": { icon: Inbox, tone: "blue" },
  "/product/ai": { icon: Sparkles, tone: "violet" },
  "/product/help-center": { icon: BookOpen, tone: "amber" },
  "/product/status": { icon: Activity, tone: "emerald" },
  "/product/widget": { icon: MessageCircle, tone: "blue" },
  "/product/feedback": { icon: Lightbulb, tone: "violet" },
  "/product/roadmap-changelog": { icon: Megaphone, tone: "violet" },
  "/product/projects": { icon: SquareKanban, tone: "emerald" },
  "/solutions/saas": { icon: LifeBuoy, tone: "blue" },
  "/solutions/product": { icon: Rocket, tone: "violet" },
  "/solutions/agencies": { icon: UsersRound, tone: "amber" },
  "/solutions/developer-tools": { icon: GithubIcon, tone: "graphite" },
  "/docs": { icon: FileText, tone: "muted" },
  "/api-reference": { icon: Braces, tone: "muted" },
  "/guides": { icon: MapIcon, tone: "muted" },
};
const markFor = (href: string) =>
  marks[href] ?? { icon: Route, tone: "muted" as const };

type Item = { href: string; label: string; description: string };

const isExternal = (href: string) => href.startsWith("http");

// True when the current page lives under any of these links.
const within = (pathname: string, hrefs: string[]) =>
  hrefs.some(
    (href) =>
      !isExternal(href) &&
      (pathname === href || pathname.startsWith(`${href}/`)),
  );

const sections = [
  {
    label: nav.product,
    hrefs: [...nav.productItems, ...nav.productMore].map((i) => i.href),
  },
  {
    label: nav.solutions,
    hrefs: [...nav.solutionItems, ...nav.solutionMore].map((i) => i.href),
  },
  { label: nav.resources, hrefs: nav.resourceItems.map((i) => i.href) },
];

function MenuItem({ item }: { item: Item }) {
  return (
    <li>
      <NavigationMenuLink
        href={item.href}
        className="group/item grid grid-cols-[2rem_1fr] gap-x-2.5 rounded-xl px-3 py-2.5 text-foreground hover:bg-stone-100/80 focus:bg-stone-100/80 dark:hover:bg-ink-850 dark:focus:bg-graphite-800"
        {...(isExternal(item.href)
          ? { target: "_blank", rel: "noreferrer" }
          : {})}
      >
        <IconTile
          {...markFor(item.href)}
          size="md"
          className="transition-transform group-hover/item:-translate-y-px motion-reduce:transition-none"
        />
        <span className="min-w-0">
          <span className="flex items-center gap-1 text-sm font-medium">
            {item.label}
            {isExternal(item.href) && (
              <ArrowUpRight
                className="size-3 text-muted-foreground"
                aria-hidden="true"
              />
            )}
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
            {item.description}
          </span>
        </span>
      </NavigationMenuLink>
    </li>
  );
}

// The quiet row of secondary links under or beside a menu's main items.
function MoreLinks({
  title,
  items,
}: {
  title: string;
  items: { href: string; label: string }[];
}) {
  return (
    <div>
      <p className="px-2.5 text-[12px] font-medium text-muted-foreground">
        {title}
      </p>
      <ul className="mt-1.5">
        {items.map((item) => (
          <li key={item.href}>
            <NavigationMenuLink
              href={item.href}
              className="group/more flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm text-foreground/80 hover:bg-stone-100/80 hover:text-foreground focus:bg-stone-100/80 dark:hover:bg-ink-850 dark:focus:bg-graphite-800"
            >
              {item.label}
              <ArrowRight
                className="size-3.5 -translate-x-1 text-muted-foreground opacity-0 transition-[opacity,translate] group-hover/more:translate-x-0 group-hover/more:opacity-100 motion-reduce:transition-none"
                aria-hidden="true"
              />
            </NavigationMenuLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

const panels: Record<string, ReactNode> = {
  [nav.product]: (
    <div className="grid w-[760px] grid-cols-[1fr_15rem] gap-2 p-2">
      <ul className="grid grid-cols-2 gap-0.5">
        {nav.productItems.map((item) => (
          <MenuItem key={item.href} item={item} />
        ))}
      </ul>
      <div className="flex flex-col gap-4 rounded-xl bg-stone-50 p-3 ring-1 ring-foreground/5 dark:bg-ink-850">
        <NavigationMenuLink
          href={nav.productFeature.href}
          className="group/feature block rounded-lg p-0 hover:bg-transparent focus:bg-transparent"
        >
          <Shot
            shot={screenshots.inbox}
            crop={screenshots.inbox.focus}
            className="rounded-lg shadow-raised transition-transform duration-300 group-hover/feature:-translate-y-0.5 motion-reduce:transition-none"
          />
          <span className="mt-2.5 flex items-center gap-1 px-0.5 text-sm font-medium text-foreground">
            {nav.productFeature.label}
            <ArrowRight
              className="size-3.5 transition-transform group-hover/feature:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </span>
        </NavigationMenuLink>
        <MoreLinks title="More" items={nav.productMore} />
      </div>
    </div>
  ),
  [nav.solutions]: (
    <div className="grid w-[600px] grid-cols-[1fr_12rem] gap-2 p-2">
      <ul className="grid gap-0.5">
        {nav.solutionItems.map((item) => (
          <MenuItem key={item.href} item={item} />
        ))}
      </ul>
      <div className="self-start rounded-xl bg-stone-50 p-3 ring-1 ring-foreground/5 dark:bg-ink-850">
        <MoreLinks title="Also" items={nav.solutionMore} />
      </div>
    </div>
  ),
  [nav.resources]: (
    <ul className="grid w-[560px] grid-cols-2 gap-0.5 p-2">
      {nav.resourceItems.map((item) => (
        <MenuItem key={item.href} item={item} />
      ))}
    </ul>
  ),
};

// Plain text links, muted until hovered or current, as on an editorial page.
const pill =
  "h-9 rounded-full bg-transparent px-3 text-[15px] font-normal text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground focus:bg-transparent data-[state=open]:bg-transparent data-[state=open]:text-foreground data-[active=true]:text-foreground";

const quiet =
  "h-9 items-center rounded-full px-4 text-[14px] font-medium text-foreground transition-colors hover:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function Navbar() {
  const pathname = usePathname() ?? "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // Logo, menu and actions on the page column; once you scroll the bar only gains a
  // background, a blur and a hairline, so nothing moves.
  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "sticky top-0 z-50 h-[72px] border-b transition-[background-color,border-color] duration-300 motion-reduce:transition-none",
        scrolled
          ? "border-border bg-background/80 backdrop-blur-xl"
          : "border-transparent",
      )}
    >
      <div className="container-site grid h-[72px] grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <a
          className="-mx-1.5 flex h-9 w-fit items-center rounded-full px-1.5 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href="/"
          aria-label={nav.homeLabel}
        >
          <Logo />
        </a>
        <NavigationMenu
          className="max-md:hidden"
          delayDuration={60}
          skipDelayDuration={300}
        >
          <NavigationMenuList className="gap-1">
            {sections.map((section) => (
              <NavigationMenuItem key={section.label}>
                <NavigationMenuTrigger
                  data-active={within(pathname, section.hrefs)}
                  className={cn(
                    pill,
                    "gap-1 *:[svg]:size-3 *:[svg]:opacity-50",
                  )}
                >
                  {section.label}
                </NavigationMenuTrigger>
                <NavigationMenuContent className="top-0! mt-0! data-[motion=from-end]:slide-in-from-right-8! data-[motion=from-start]:slide-in-from-left-8! data-[motion=to-end]:slide-out-to-right-8! data-[motion=to-start]:slide-out-to-left-8! motion-reduce:animate-none!">
                  {panels[section.label]}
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

        <div className="flex items-center justify-end gap-1">
          <a className={cn(quiet, "hidden md:inline-flex")} href={links.signIn}>
            {nav.signIn}
          </a>
          <Button
            className={cn(
              "group h-10 gap-1 rounded-full pr-3 pl-4 text-[14px] font-medium",
              track("Start free", "nav"),
            )}
            render={<a href={links.signUp} />}
          >
            {home.hero.primaryCta}
            <ChevronRight
              className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
              aria-hidden="true"
            />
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
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  const groups: { title: string; items: Item[] }[] = [
    { title: nav.product, items: nav.productItems },
    { title: nav.solutions, items: nav.solutionItems },
    { title: nav.resources, items: nav.resourceItems },
  ];

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        aria-label={nav.menu}
        render={
          <Button
            className="size-9 rounded-full md:hidden"
            size="icon"
            variant="ghost"
          />
        }
      >
        <Menu className="size-5" />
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
            <X className="size-5" />
          </SheetClose>
        </div>
        <nav aria-label={nav.menu} className="px-3 pt-2 pb-4">
          {groups.map((group) => (
            <div key={group.title} className="border-b py-3 last:border-b-0">
              <p className="px-2 pb-1 text-[12px] font-medium text-muted-foreground">
                {group.title}
              </p>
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
                          "flex min-h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors hover:bg-stone-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring dark:hover:bg-ink-850",
                          current && "bg-stone-100 dark:bg-ink-850",
                        )}
                      >
                        <IconTile {...markFor(item.href)} size="sm" />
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
            className="mt-1 flex min-h-12 items-center justify-between rounded-xl px-2 text-[15px] font-medium hover:bg-stone-100 dark:hover:bg-ink-850"
          >
            {nav.pricing}
            <ArrowRight
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </a>
        </nav>
        <div className="sticky bottom-0 grid grid-cols-2 gap-3 border-t bg-background/90 px-4 py-4 backdrop-blur-xl">
          <Button
            className="h-11 rounded-full"
            variant="outline"
            render={<a href={links.signIn} />}
          >
            {nav.signIn}
          </Button>
          <Button
            className={cn("h-11 rounded-full", track("Start free", "menu"))}
            render={<a href={links.signUp} />}
          >
            {home.hero.primaryCta}
          </Button>
        </div>
      </SheetPopup>
    </Sheet>
  );
}
