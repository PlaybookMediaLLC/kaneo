import { brandText } from "@kaneo/branding";

export type EmbedPlatformId =
  | "html"
  | "nextjs"
  | "vite"
  | "react"
  | "tauri"
  | "swift"
  | "vue"
  | "svelte"
  | "element";

export interface PlatformEmbedStep {
  label: string;
  code: string;
}

export interface PlatformEmbedSpec {
  id: EmbedPlatformId;
  label: string;
  install?: string;
  steps: PlatformEmbedStep[];
}

export function normalizeOrigin(apiBase: string): {
  api: string;
  origin: string;
} {
  const clean = apiBase.trim().replace(/\/+$/, "");
  const api = clean.endsWith("/api") ? clean : `${clean}/api`;
  const origin = api.replace(/\/api$/, "");
  return { api, origin };
}

interface SnippetContext {
  api: string;
  origin: string;
  ws: string;
  originLit: string;
  apiLit: string;
}

function nextjsSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  const tokenRoute = [
    'import { createQuillsTokenRoute } from "@quills/widget/next/server";',
    "",
    "export const GET = createQuillsTokenRoute({",
    "  secret: process.env.QUILLS_WIDGET_SECRET,",
    "  getUser: async (request) => {",
    "    const session = await getSession(request);",
    "    if (!session?.user?.email) return null;",
    "    return { sub: session.user.id, email: session.user.email, name: session.user.name };",
    "  },",
    "});",
  ].join("\n");
  const supportClient = [
    '"use client";',
    'import { usePathname } from "next/navigation";',
    'import { QuillsNextSupport } from "@quills/widget/next";',
    "",
    "export function SupportAgent({ userId }: { userId?: string | null }) {",
    "  const pathname = usePathname();",
    `  return <QuillsNextSupport instanceUrl={${ctx.originLit}} workspace={${ctx.ws}} excludePaths={["/embed/*"]} pathname={pathname} userKey={userId} />;`,
    "}",
  ].join("\n");
  const proxyConfig = [
    'import { createQuillsProxyRewrite } from "@quills/widget/next/server";',
    "export default {",
    `  async rewrites() { return { beforeFiles: [createQuillsProxyRewrite(${ctx.apiLit})], afterFiles: [], fallback: [] }; },`,
    "};",
  ].join("\n");
  return {
    id: "nextjs",
    label: "Next.js",
    install: "pnpm add @quills/widget",
    steps: [
      { label: "1. app/api/support/token/route.ts", code: tokenRoute },
      { label: "2. components/support-agent.tsx", code: supportClient },
      {
        label: "3. next.config.ts (optional same-origin proxy)",
        code: proxyConfig,
      },
    ],
  };
}

function viteSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "vite",
    label: "Vite",
    install: "pnpm add @quills/widget",
    steps: [
      {
        label: "1. vite.config.ts (dev & preview proxy)",
        code: [
          'import { defineConfig } from "vite";',
          'import { quillsDevProxy } from "@quills/widget/vite";',
          "",
          "export default defineConfig({",
          `  plugins: [quillsDevProxy({ apiUrl: ${ctx.apiLit} })],`,
          "});",
        ].join("\n"),
      },
      {
        label: "2. src/main.ts (Vanilla TS) or App.tsx (React)",
        code: [
          'import { Quills } from "@quills/widget";',
          "",
          "Quills.init({",
          `  instanceUrl: ${ctx.originLit},`,
          `  workspace: ${ctx.ws},`,
          '  mode: "support",',
          '  initialView: "chat",',
          "});",
        ].join("\n"),
      },
    ],
  };
}

function reactSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "react",
    label: "React",
    install: "pnpm add @quills/widget",
    steps: [
      {
        label: "1. Mount the AI Support Agent (React 18 & 19)",
        code: [
          'import { QuillsSupportAgent, useQuillsSupport } from "@quills/widget/react";',
          "",
          "export function AppSupport({ userId }: { userId?: string }) {",
          "  const { openChat, unreadCount } = useQuillsSupport();",
          "  return (",
          "    <>",
          '      <button type="button" onClick={openChat}>',
          '        Help {unreadCount > 0 ? "(" + unreadCount + ")" : null}',
          "      </button>",
          "      <QuillsSupportAgent",
          `        instanceUrl={${ctx.originLit}}`,
          `        workspace={${ctx.ws}}`,
          "        identityKey={userId}",
          '        getIdentityToken={() => fetch("/api/support/token").then((r) => (r.ok && r.status !== 204 ? r.json().then((d) => d.token) : null))}',
          "      />",
          "    </>",
          "  );",
          "}",
        ].join("\n"),
      },
    ],
  };
}

function tauriSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "tauri",
    label: "Tauri v2",
    install: "pnpm add @quills/widget",
    steps: [
      {
        label:
          "1. src/support.ts (external links, Dock badge & desktop context)",
        code: [
          'import { Quills } from "@quills/widget";',
          'import { attachTauriBridge } from "@quills/widget/tauri";',
          'import { openUrl } from "@tauri-apps/plugin-opener";',
          'import { getCurrentWindow } from "@tauri-apps/api/window";',
          "",
          "Quills.init({",
          `  instanceUrl: ${ctx.originLit},`,
          `  workspace: ${ctx.ws},`,
          '  mode: "support",',
          '  initialView: "chat",',
          "});",
          "",
          "attachTauriBridge({",
          "  openExternalUrl: (url) => openUrl(url),",
          "  onBadgeCount: (count) => getCurrentWindow().setBadgeCount(count || undefined),",
          '  appInfo: { appName: "MyApp", appVersion: "1.0.0" },',
          "});",
        ].join("\n"),
      },
      {
        label: "2. src-tauri/tauri.conf.json (app.security.csp)",
        code: JSON.stringify(
          {
            app: {
              security: {
                csp: `default-src 'self'; script-src 'self' ${ctx.origin}; style-src 'self' 'unsafe-inline'; frame-src 'self' ${ctx.origin}; img-src 'self' data: blob: ${ctx.origin}; connect-src ipc: http://ipc.localhost ${ctx.origin}`,
              },
            },
          },
          null,
          2,
        ),
      },
    ],
  };
}

function swiftSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "swift",
    label: "Swift (iOS & macOS)",
    install:
      '.package(url: "https://github.com/PlaybookMediaLLC/quills-swift.git", from: "0.2.0")',
    steps: [
      {
        label: "1. SwiftUI Sheet (iOS 15+ & macOS 12+)",
        code: [
          "import SwiftUI",
          "import QuillsKit",
          "import QuillsWidget",
          "",
          "struct ContentView: View {",
          "  @State private var showSupport = false",
          "  @StateObject private var support = QuillsWidgetController()",
          "",
          "  private let config = try! QuillsConfiguration(",
          `    instanceURL: URL(string: ${ctx.originLit})!,`,
          `    workspace: ${ctx.ws},`,
          "    mode: .support)",
          "",
          "  var body: some View {",
          '    Button("Support \\(support.unreadCount > 0 ? "(\\(support.unreadCount))" : "")") {',
          "      showSupport = true",
          "    }",
          "    .quillsSupportSheet(",
          "      isPresented: $showSupport,",
          "      configuration: config,",
          "      identityToken: { try await backend.quillsIdentityToken() },",
          "      controller: support)",
          "  }",
          "}",
        ].join("\n"),
      },
    ],
  };
}

function vueSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "vue",
    label: "Vue / Nuxt",
    install: "pnpm add @quills/widget",
    steps: [
      {
        label: "1. plugins/quills.client.ts (Vue 3 / Nuxt 3+)",
        code: [
          'import { QuillsVuePlugin } from "@quills/widget/vue";',
          "",
          "app.use(QuillsVuePlugin, {",
          `  instanceUrl: ${ctx.originLit},`,
          `  workspace: ${ctx.ws},`,
          '  mode: "support",',
          '  initialView: "chat",',
          "});",
        ].join("\n"),
      },
    ],
  };
}

function svelteSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "svelte",
    label: "Svelte / SvelteKit",
    install: "pnpm add @quills/widget",
    steps: [
      {
        label: "1. +layout.svelte",
        code: [
          '<script lang="ts">',
          '  import { quillsSupport, quillsState } from "@quills/widget/svelte";',
          '  import { page } from "$app/stores";',
          "</script>",
          "",
          "<div use:quillsSupport={{",
          `  instanceUrl: ${ctx.originLit},`,
          `  workspace: ${ctx.ws},`,
          "  pathname: $page.url.pathname,",
          "}} />",
        ].join("\n"),
      },
    ],
  };
}

function elementSnippet(ctx: SnippetContext): PlatformEmbedSpec {
  return {
    id: "element",
    label: "Astro / Angular / Web Component",
    install: "pnpm add @quills/widget",
    steps: [
      {
        label:
          "1. Standard Custom Element (works in Astro, Angular, Lit, HTMX, Rails, Laravel)",
        code: [
          'import "@quills/widget/element";',
          "",
          '<!-- Render floating or add inline="true" for an embedded support panel -->',
          `<quills-support instance-url=${ctx.originLit} workspace=${ctx.ws} theme="auto"></quills-support>`,
        ].join("\n"),
      },
    ],
  };
}

/**
 * Copy-pasteable support agent snippets for every primary web, desktop, and native platform.
 */
export function platformEmbedSnippets(
  apiBase: string,
  workspace: string,
): PlatformEmbedSpec[] {
  const { api, origin } = normalizeOrigin(apiBase);
  const ctx: SnippetContext = {
    api,
    origin,
    ws: JSON.stringify(workspace),
    originLit: JSON.stringify(origin),
    apiLit: JSON.stringify(api),
  };
  return [
    nextjsSnippet(ctx),
    viteSnippet(ctx),
    reactSnippet(ctx),
    tauriSnippet(ctx),
    swiftSnippet(ctx),
    vueSnippet(ctx),
    svelteSnippet(ctx),
    elementSnippet(ctx),
  ].map((spec) => ({
    ...spec,
    ...(spec.install ? { install: brandText(spec.install) } : {}),
    steps: spec.steps.map((step) => ({
      ...step,
      code: brandText(step.code),
    })),
  }));
}
