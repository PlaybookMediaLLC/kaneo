import { brand } from "@kaneo/branding";

export const dynamic = "force-static";

const SITE = brand.publicUrl.replace(/\/$/, "");
const APP = brand.clientUrl.replace(/\/$/, "");

export function GET() {
  const catalog = {
    linkset: [
      {
        anchor: `${APP}/api`,
        "service-desc": [
          {
            href: `${SITE}/openapi.json`,
            type: "application/openapi+json",
          },
        ],
        "service-doc": [
          {
            href: `${SITE}/api-reference`,
            type: "text/html",
          },
        ],
        status: [
          {
            href: `${SITE}/security`,
            type: "text/html",
          },
        ],
      },
    ],
  };

  return new Response(`${JSON.stringify(catalog, null, 2)}\n`, {
    headers: {
      "Content-Type": "application/linkset+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
