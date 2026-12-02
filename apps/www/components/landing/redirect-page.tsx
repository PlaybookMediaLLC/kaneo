import type { Metadata } from "next";

// A retired page's stand-in: it sends the visitor to `to` at once. React hoists the meta
// refresh into <head>; the link is there for anyone whose browser ignores it.
export function RedirectPage({ to }: { to: string }) {
  return (
    <main className="mx-auto max-w-xl px-6 py-24 text-[15px]">
      <meta httpEquiv="refresh" content={`0; url=${to}`} />
      <p>
        This page has moved to{" "}
        <a className="font-medium underline" href={to}>
          {to}
        </a>
        .
      </p>
    </main>
  );
}

export function redirectMetadata(to: string): Metadata {
  return {
    title: "Moved",
    robots: { index: false, follow: true },
    alternates: { canonical: to },
  };
}
