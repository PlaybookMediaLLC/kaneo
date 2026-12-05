import { alternativePath, comparisonList } from "@/lib/comparisons";
import { productPages, productPath } from "@/lib/features";
import { solutionPath, solutions } from "@/lib/solutions";

// The section bars, one per part of the site, so every page in a section shows the same bar.
type Nav = {
  title: string;
  href: string;
  links: { label: string; href: string }[];
};

export const featuresNav: Nav = {
  title: "Features",
  href: "/features",
  links: [
    { label: "Overview", href: "/features" },
    ...productPages.map((page) => ({
      label: page.name,
      href: productPath(page.slug),
    })),
  ],
};

export const solutionsNav: Nav = {
  title: "Solutions",
  href: solutionPath(solutions[0].id),
  links: solutions.map((solution) => ({
    label: solution.label,
    href: solutionPath(solution.id),
  })),
};

export const compareNav: Nav = {
  title: "Compare",
  href: "/alternatives",
  links: [
    { label: "All comparisons", href: "/alternatives" },
    ...comparisonList.map((comparison) => ({
      label: `vs ${comparison.competitor}`,
      href: alternativePath(comparison.slug),
    })),
  ],
};

export const pricingNav: Nav = {
  title: "Pricing",
  href: "/pricing",
  links: [
    { label: "Plans", href: "#plans" },
    { label: "At a glance", href: "#glance-title" },
    { label: "Add-ons", href: "#addons-title" },
    { label: "Compare plans", href: "#compare-title" },
    { label: "Questions", href: "#pricing-faq" },
  ],
};

export const trustNav: Nav = {
  title: "Trust",
  href: "/security",
  links: [
    { label: "Security", href: "/security" },
    { label: "Privacy policy", href: "/privacy" },
    { label: "Terms of service", href: "/terms" },
  ],
};

export const companyNav: Nav = {
  title: "Company",
  href: "/demo",
  links: [
    { label: "Talk to us", href: "/demo" },
    { label: "Press kit", href: "/press" },
    { label: "Support", href: "/support" },
  ],
};
