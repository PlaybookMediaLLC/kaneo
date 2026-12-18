import { z } from "zod";
import { createFileRoute } from "@tanstack/react-router";
import { evaluateMyPortalAccessQuery } from "@/quills/api/portal/evaluate-my-portal-access";
import { getPublicPortalConfigQuery } from "@/quills/api/portal/get-public-portal-config";
import type { Viewer } from "@/quills/core/types";
import { PortalRoute } from "@/quills/portal/layout";

export const Route = createFileRoute("/portal/$workspaceId")({
  validateSearch: z.object({
    product: z.coerce
      .string()
      .min(1)
      .max(48)
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
      .optional(),
  }),
  beforeLoad: async ({ context, params }) => {
    const { ensureQuillsI18n } = await import("@/quills/i18n/load");
    await ensureQuillsI18n();
    const viewer: Viewer = context.user?.id
      ? { kind: "user", id: context.user.id }
      : { kind: "anonymous" };
    const input = { param: { workspace: params.workspaceId } };
    const configQuery = getPublicPortalConfigQuery(input, viewer);
    const accessQuery = evaluateMyPortalAccessQuery(input, viewer);
    await Promise.all([
      context.queryClient.prefetchQuery(configQuery),
      context.queryClient.prefetchQuery(accessQuery),
    ]);
    return {
      quillsPortal: {
        workspaceId: params.workspaceId,
        viewer,
        portalAvailable: Boolean(
          context.queryClient.getQueryData(configQuery.queryKey),
        ),
        accessGranted:
          context.queryClient.getQueryData(accessQuery.queryKey)?.granted ===
          true,
      },
    };
  },
  component: PortalRoute,
});
