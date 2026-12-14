import { brand } from "@kaneo/branding";
import type { Metadata } from "next";
import { EditorialCta } from "@/components/editorial";
import { BlogIndex } from "@/components/landing/blog-index";
import { Footer } from "@/components/landing/footer";
import { breadcrumbJsonLd, JsonLd } from "@/components/landing/json-ld";
import { Navbar } from "@/components/landing/navbar";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";
import {
  blogPath,
  getFeaturedPost,
  getPosts,
  getUsedCategories,
} from "@/lib/blog";
import { withSocialMetadata } from "@/lib/metadata";

const empty = getPosts().length === 0;
const name = brand.name;

export const metadata: Metadata = empty
  ? redirectMetadata("/guides")
  : withSocialMetadata({
      title: "Blog",
      description: `Engineering notes, AI evaluation studies, and product essays from the ${name} team on running customer support and closing the feedback loop.`,
      alternates: {
        canonical: "/blog",
        types: { "application/rss+xml": `${brand.publicUrl}/blog/rss.xml` },
      },
    });

export default function Page() {
  if (empty) return <RedirectPage to="/guides" />;
  const posts = getPosts();
  const featured = getFeaturedPost();
  const rest = posts.filter((post) => post.slug !== featured?.slug);

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name, path: "/" },
          { name: "Blog", path: "/blog" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Blog",
          name: `${name} blog`,
          url: `${brand.publicUrl}/blog`,
          inLanguage: "en",
          publisher: { "@type": "Organization", name },
          blogPost: posts.map((post) => ({
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            datePublished: post.date,
            url: `${brand.publicUrl}${blogPath(post.slug)}`,
            author: { "@type": "Person", name: post.author.name },
          })),
        }}
      />
      <Navbar />
      <main className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
        <BlogIndex
          categories={getUsedCategories()}
          description="Field notes on building grounded AI support agents, eval gates, remote MCP action approvals, multi-brand portals, and closing the loop from ticket to verified release."
          eyebrow="Blog"
          featured={featured}
          posts={rest}
          title="Engineering, AI evals, and closing the feedback loop"
        />
        <EditorialCta
          eyebrow="TRY IT LIVE"
          title={`Run support and product feedback in one ${name} workspace`}
          description="Start with a 14-day free trial, flat pricing with unlimited teammates on Growth and up, and unlimited BYOK AI replies."
        />
      </main>
      <Footer />
    </>
  );
}
