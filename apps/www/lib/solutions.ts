import { home } from "@/lib/home";

// Use-case pages reuse the homepage tab copy and point at the product pages that back each claim.
const products: Record<string, string[]> = {
  saas: ["inbox", "ai", "help-center", "widget"],
  product: ["feedback", "roadmap-changelog", "projects", "widget"],
  agencies: ["projects", "help-center", "inbox", "status"],
  oss: ["feedback", "roadmap-changelog", "projects", "inbox"],
};

export const solutions = home.useCases.tabs.map((tab) => ({
  ...tab,
  products: products[tab.id] ?? [],
}));

export const solutionPath = (id: string) => `/solutions/${id}`;
