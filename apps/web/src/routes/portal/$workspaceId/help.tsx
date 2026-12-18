import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/portal/$workspaceId/help")({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/portal/$workspaceId/hc",
      params,
    });
  },
});
