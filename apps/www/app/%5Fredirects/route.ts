import { redirects } from "@/lib/redirects";

export const dynamic = "force-static";

// Served as /_redirects, which Cloudflare Pages and Netlify read as permanent redirects. Hosts
// that ignore it still have the stand-in pages built at each retired path.
export function GET() {
  const lines = Object.entries(redirects).map(
    ([from, to]) => `${from} ${to} 301`,
  );
  return new Response(`${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
