import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuidePage } from "@/components/landing/guide-page";
import {
  RedirectPage,
  redirectMetadata,
} from "@/components/landing/redirect-page";
import { guideList, guidePath, guides } from "@/lib/guides";
import { retiredGuides } from "@/lib/redirects";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return [
    ...guideList.map((guide) => guide.slug),
    ...Object.keys(retiredGuides),
  ].map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (retiredGuides[slug]) return redirectMetadata(retiredGuides[slug]);
  const data = guides[slug];
  if (!data) return {};

  return {
    title: data.title,
    description: data.description,
    alternates: { canonical: guidePath(data.slug) },
    openGraph: {
      type: "article",
      siteName: "Kaneo",
      images: [`/images/og/guides/${data.slug}.png`],
      title: `${data.title} | Kaneo`,
      description: data.description,
      url: `https://kaneo.app${guidePath(data.slug)}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${data.title} | Kaneo`,
      description: data.description,
      images: [`/images/og/guides/${data.slug}.png`],
    },
  };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  if (retiredGuides[slug]) return <RedirectPage to={retiredGuides[slug]} />;
  const data = guides[slug];
  if (!data) notFound();

  return <GuidePage data={data} />;
}
