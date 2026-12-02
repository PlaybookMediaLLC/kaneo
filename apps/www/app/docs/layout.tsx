import { brand } from "@kaneo/branding";
import { DocsLayout as FumaDocsLayout } from "fumadocs-ui/layouts/docs";
import type { ReactNode } from "react";
import "@/app/documentation.css";
import { DocsProvider } from "@/app/docs/provider";
import { DocsShellNav } from "@/components/docs/docs-shell-nav";
import { DocsSidebar } from "@/components/docs/docs-sidebar";
import { Footer } from "@/components/landing/footer";
import { JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import { docsSource, getDocsSidebarSections } from "@/lib/docs/source";

// Docs wear the marketing chrome: the site navbar and footer, and the same page column, so the
// logo, sidebar and content line up with every other page.
export default function DocsLayout({ children }: { children: ReactNode }) {
  const sections = getDocsSidebarSections();
  const docsSearchJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: `${brand.name} Docs`,
    url: `${brand.publicUrl}/docs`,
    potentialAction: {
      "@type": "SearchAction",
      target: `${brand.publicUrl}/docs?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <DocsProvider>
      <div className="docs-shell min-h-dvh bg-background text-foreground">
        <JsonLd data={docsSearchJsonLd} />
        <Navbar />
        <DocsShellNav sections={sections} />
        <div className="container-site lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10">
          <DocsSidebar sections={sections} />
          <FumaDocsLayout
            tree={docsSource.pageTree}
            nav={{ enabled: false }}
            sidebar={{ enabled: false }}
            searchToggle={{ enabled: false }}
            themeSwitch={{ enabled: false }}
          >
            {children}
          </FumaDocsLayout>
        </div>
        <Footer />
      </div>
    </DocsProvider>
  );
}
