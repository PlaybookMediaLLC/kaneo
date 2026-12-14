import { brandText } from "@kaneo/branding";

export const WIDGET_FORMATS = ["script", "react", "npm"] as const;
export type WidgetFormat = (typeof WIDGET_FORMATS)[number];

export const WIDGET_PLACEMENTS = ["left", "right"] as const;
export type WidgetPlacement = (typeof WIDGET_PLACEMENTS)[number];

export type WidgetSnippetResult = {
  readonly workspaceSlug: string;
  readonly apiUrl: string;
  readonly format: WidgetFormat;
  readonly placement: WidgetPlacement;
  readonly sdkUrl: string;
  readonly snippet: string;
};

export function placementFromPosition(
  position: string | undefined,
): WidgetPlacement {
  if (!position) return "right";
  const lower = position.toLowerCase();
  return lower === "left" || lower.includes("left") ? "left" : "right";
}

export function buildWidgetSnippet(options: {
  readonly apiUrl: string;
  readonly workspaceSlug: string;
  readonly format: WidgetFormat;
  readonly placement: WidgetPlacement;
}): WidgetSnippetResult {
  const baseUrl = options.apiUrl.replace(/\/+$/, "");
  const encodedSlug = encodeURIComponent(options.workspaceSlug);
  const sdkUrl = `${baseUrl}/api/quills-public/${encodedSlug}/widget/sdk.js`;

  let snippet: string;
  switch (options.format) {
    case "script":
      snippet = [
        "<script>",
        "  window.Quills=window.Quills||function(){(window.Quills.q=window.Quills.q||[]).push(arguments)};",
        `  Quills("init", { placement: "${options.placement}" });`,
        "</script>",
        `<script src="${sdkUrl}" defer></script>`,
      ].join("\n");
      break;
    case "react":
      snippet = [
        `import { QuillsWidget } from "${brandText("@quills/widget")}/react";`,
        "",
        "export function SupportWidget() {",
        "  return (",
        "    <QuillsWidget",
        `      workspace="${options.workspaceSlug}"`,
        `      instanceUrl="${baseUrl}"`,
        `      placement="${options.placement}"`,
        "    />",
        "  );",
        "}",
      ].join("\n");
      break;
    case "npm":
      snippet = [
        `import { Quills } from "${brandText("@quills/widget")}";`,
        "",
        "Quills.init({",
        `  workspace: "${options.workspaceSlug}",`,
        `  instanceUrl: "${baseUrl}",`,
        `  placement: "${options.placement}",`,
        "});",
      ].join("\n");
      break;
  }

  return {
    workspaceSlug: options.workspaceSlug,
    apiUrl: baseUrl,
    format: options.format,
    placement: options.placement,
    sdkUrl,
    snippet,
  };
}
