import { createQuillsTokenRoute } from "@quills/widget/next/server";

export const runtime = "edge";

export const GET = createQuillsTokenRoute({
  secret: process.env.QUILLS_WIDGET_SECRET,
  getUser: async (request) => {
    // Replace with your app's real session check (Better Auth, Clerk, Auth.js, etc.).
    const email = request.headers.get("x-demo-email");
    if (!email) return null;
    return {
      sub: `demo_${email}`,
      email,
      name: email.split("@")[0],
    };
  },
});
