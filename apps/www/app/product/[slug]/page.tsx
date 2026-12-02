import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FeaturePage } from "@/components/landing/feature-page";
import { productPages, productPath } from "@/lib/features";
import { withSocialMetadata } from "@/lib/metadata";

type Params = { slug: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return productPages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = productPages.find((item) => item.slug === slug);
  if (!page) return {};
  return withSocialMetadata({
    title: page.name,
    description: page.metaDescription,
    alternates: { canonical: productPath(page.slug) },
  });
}

export default async function ProductRoute({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const page = productPages.find((item) => item.slug === slug);
  if (!page) notFound();
  return <FeaturePage page={page} />;
}
