import { getBrandedOpenApiSpec } from "@/lib/docs/source";

export const dynamic = "force-static";

export function GET() {
  const spec = getBrandedOpenApiSpec();
  return new Response(JSON.stringify(spec), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
