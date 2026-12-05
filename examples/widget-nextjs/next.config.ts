import type { NextConfig } from "next";
import { createQuillsProxyRewrite } from "@quills/widget/next/server";

const nextConfig: NextConfig = {
  async rewrites() {
    const quillsApi = process.env.QUILLS_API_URL;
    return {
      beforeFiles: quillsApi ? [createQuillsProxyRewrite(quillsApi)] : [],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
