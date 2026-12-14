"use client";

import { brand } from "@kaneo/branding";
import "@scalar/api-reference-react/style.css";
import type { AnyApiReferenceConfiguration } from "@scalar/api-reference-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Footer } from "@/components/landing/footer";
import { Navbar } from "@/components/landing/navbar";
import {
  resolveIsDark,
  THEME_CHANGE_EVENT,
  THEME_STORAGE_KEY,
} from "@/lib/theme";

const ScalarApiReference = dynamic(
  () =>
    import("@scalar/api-reference-react").then((mod) => ({
      default: mod.ApiReferenceReact,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
        <h1 className="sr-only">{brand.name} API Reference</h1>
        Loading interactive API reference...
      </div>
    ),
  },
);

// Scalar themed with the site's tokens: the same fonts, colors, regular-weight headings and
// pill controls as the marketing pages. Its sidebar sticks under the 72px site navbar.
const SCALAR_CUSTOM_CSS = `
  .light-mode,
  .dark-mode,
  :root {
    --scalar-font: var(--font-sans);
    --scalar-font-code: var(--font-mono);
    --scalar-background-1: var(--background);
    --scalar-background-2: var(--card);
    --scalar-background-3: var(--muted);
    --scalar-background-accent: var(--accent);
    --scalar-color-1: var(--foreground);
    --scalar-color-2: var(--muted-foreground);
    --scalar-color-3: var(--muted-foreground);
    --scalar-color-accent: var(--foreground);
    --scalar-border-color: var(--border);
    --scalar-radius: 0.5rem;
    --scalar-radius-lg: 0.75rem;
    --scalar-radius-xl: 1rem;
    --scalar-bold: 500;
    --scalar-semibold: 500;
    --scalar-sidebar-background-1: var(--background);
    --scalar-sidebar-color-1: var(--foreground);
    --scalar-sidebar-color-2: var(--muted-foreground);
    --scalar-sidebar-color-active: var(--foreground);
    --scalar-sidebar-item-hover-background: transparent;
    --scalar-sidebar-item-hover-color: var(--foreground);
    --scalar-sidebar-item-active-background: var(--card);
    --scalar-sidebar-border-color: var(--border);
    --scalar-sidebar-search-background: var(--card);
    --scalar-sidebar-search-border-color: var(--border);
    --scalar-sidebar-search-color: var(--muted-foreground);
    --scalar-header-height: 0px;
    --scalar-custom-header-height: 72px;
  }
  .scalar-app h1,
  .scalar-app h2,
  .scalar-app .section-header,
  .scalar-app .section-header-label {
    font-weight: 400;
    letter-spacing: -0.015em;
  }
  .scalar-app .bg-sidebar-b-search {
    border-radius: 9999px;
    min-height: 2.5rem;
  }
`;

function useOpenApiSpec() {
  const [specContent, setSpecContent] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);

    void fetch("/openapi.json", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.text();
      })
      .then((text) => {
        if (!controller.signal.aborted) {
          setSpecContent(text);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load OpenAPI spec",
        );
      });

    return () => {
      controller.abort();
    };
  }, [retryCount]);

  const retry = useCallback(() => {
    setSpecContent(null);
    setRetryCount((count) => count + 1);
  }, []);

  return { specContent, loadError, retry };
}

export function ApiReferenceClient() {
  const [isDark, setIsDark] = useState(false);
  const { specContent, loadError, retry } = useOpenApiSpec();

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => setIsDark(resolveIsDark());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === THEME_STORAGE_KEY) {
        sync();
      }
    };

    sync();
    media.addEventListener("change", sync);
    window.addEventListener(THEME_CHANGE_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener(THEME_CHANGE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const configuration = useMemo<AnyApiReferenceConfiguration>(
    () => ({
      content: specContent ?? undefined,
      telemetry: false,
      showDeveloperTools: "never",
      withDefaultFonts: false,
      darkMode: isDark,
      forceDarkModeState: isDark ? "dark" : "light",
      hideDarkModeToggle: true,
      defaultHttpClient: {
        targetKey: "shell",
        clientKey: "curl",
      },
      agent: {
        disabled: true,
      },
      mcp: {
        disabled: true,
      },
      customCss: SCALAR_CUSTOM_CSS,
    }),
    [isDark, specContent],
  );

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <Navbar />
      {/* On large screens the reference sits in the site column, under the logo. */}
      <main className="min-h-[calc(100dvh-72px)] border-t lg:container-site">
        {loadError ? (
          <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
            <h1 className="sr-only">{brand.name} API Reference</h1>
            <p className="text-sm text-muted-foreground">
              Failed to load interactive API reference ({loadError}).
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={retry}
                className="min-h-10 cursor-pointer border border-border bg-foreground px-4 text-xs font-medium text-background transition-opacity hover:opacity-90"
              >
                Retry loading spec
              </button>
              <a
                href="/openapi.json"
                className="inline-flex min-h-10 items-center border border-border bg-background px-4 text-xs font-medium text-foreground hover:bg-accent"
              >
                Open raw /openapi.json
              </a>
            </div>
          </div>
        ) : specContent ? (
          <ScalarApiReference configuration={configuration} />
        ) : (
          <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
            <h1 className="sr-only">{brand.name} API Reference</h1>
            Loading interactive API reference...
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
