import type { Ui } from "../../render/ui.js";
import type { WidgetSnippetResult } from "../../widget/snippet.js";
import type { HelpCenterImportAction } from "../docs/import.js";

export type SetupWorkspaceInfo = {
  readonly id: string | null;
  readonly name: string;
  readonly slug: string;
  readonly status: "existing" | "create" | "created";
};

export type SetupArticlesSummary = {
  readonly create: ReadonlyArray<HelpCenterImportAction>;
  readonly update: ReadonlyArray<HelpCenterImportAction>;
  readonly skip: ReadonlyArray<HelpCenterImportAction>;
  readonly categoriesToCreate: ReadonlyArray<{
    readonly name: string;
    readonly slug: string;
  }>;
  readonly categoriesCreated?: number;
};

export type SetupSummary = {
  readonly mode: "plan" | "apply";
  readonly workspace: SetupWorkspaceInfo;
  readonly actions: ReadonlyArray<string>;
  readonly articles: SetupArticlesSummary;
  readonly widgetSnippet: WidgetSnippetResult;
};

export function renderSetup(ui: Ui, summary: SetupSummary): string[] {
  const { theme, glyphs } = ui;
  const heading =
    summary.mode === "plan"
      ? `Setup plan for ${summary.workspace.name}`
      : `Setup complete for ${summary.workspace.name}`;
  const lines = [
    "",
    `  ${theme.success(glyphs.tick)} ${theme.strong(heading)} ${theme.muted(`(${summary.workspace.slug})`)}`,
    "",
    `  ${theme.strong("Actions")}`,
    ...summary.actions.map(
      (action) => `    ${theme.muted(glyphs.dot)} ${action}`,
    ),
  ];

  if (
    summary.articles.create.length > 0 ||
    summary.articles.update.length > 0 ||
    summary.articles.skip.length > 0
  ) {
    lines.push(
      "",
      `  ${theme.strong("Articles")}`,
      `    ${theme.muted("Create".padEnd(12))} ${summary.articles.create.length}`,
      `    ${theme.muted("Update".padEnd(12))} ${summary.articles.update.length}`,
      `    ${theme.muted("Skip".padEnd(12))} ${summary.articles.skip.length}`,
    );
  }

  lines.push(
    "",
    `  ${theme.strong("Widget snippet")}`,
    ...summary.widgetSnippet.snippet.split("\n").map((line) => `    ${line}`),
    "",
  );
  return lines;
}
