import type { Ui } from "../../render/ui.js";

export const DOCS_TARGETS = ["help-center", "knowledge"] as const;
export type DocsTarget = (typeof DOCS_TARGETS)[number];

export type HelpCenterImportAction = {
  readonly action: "create" | "update" | "skip";
  readonly slug: string;
  readonly title: string;
  readonly relativePath: string;
  readonly categorySlug: string | null;
  readonly articleId?: string;
  readonly published?: boolean;
  readonly reason?: string;
};

export type HelpCenterPlan = {
  readonly categoriesToCreate: ReadonlyArray<{
    readonly name: string;
    readonly slug: string;
  }>;
  readonly create: ReadonlyArray<HelpCenterImportAction>;
  readonly update: ReadonlyArray<HelpCenterImportAction>;
  readonly skip: ReadonlyArray<HelpCenterImportAction>;
  readonly items: ReadonlyArray<HelpCenterImportAction>;
};

export type KnowledgeImportItem = {
  readonly action: "upload" | "skip";
  readonly title: string;
  readonly fileName: string;
  readonly mimeType: "text/plain" | "text/markdown";
  readonly relativePath: string;
  readonly documentId?: string;
  readonly reason?: string;
};

export type DocsImportSummary =
  | {
      readonly mode: "dry-run" | "apply";
      readonly target: "help-center";
      readonly workspaceId: string;
      readonly dir: string;
      readonly categoriesToCreate: ReadonlyArray<{
        readonly name: string;
        readonly slug: string;
      }>;
      readonly categoriesCreated: number;
      readonly create: ReadonlyArray<HelpCenterImportAction>;
      readonly update: ReadonlyArray<HelpCenterImportAction>;
      readonly skip: ReadonlyArray<HelpCenterImportAction>;
      readonly items: ReadonlyArray<HelpCenterImportAction>;
    }
  | {
      readonly mode: "dry-run" | "apply";
      readonly target: "knowledge";
      readonly workspaceId: string;
      readonly dir: string;
      readonly uploaded: number;
      readonly skipped: number;
      readonly items: ReadonlyArray<KnowledgeImportItem>;
    };

export function renderDocsSummary(
  ui: Ui,
  summary: DocsImportSummary,
): string[] {
  const { theme, glyphs } = ui;
  const heading =
    summary.mode === "dry-run"
      ? `Dry run (${summary.target})`
      : `Imported docs (${summary.target})`;

  if (summary.target === "knowledge") {
    return [
      "",
      `  ${theme.success(glyphs.tick)} ${theme.strong(heading)}`,
      `    ${theme.muted("Uploaded".padEnd(12))} ${summary.uploaded}`,
      `    ${theme.muted("Skipped".padEnd(12))} ${summary.skipped}`,
      "",
    ];
  }

  return [
    "",
    `  ${theme.success(glyphs.tick)} ${theme.strong(heading)}`,
    `    ${theme.muted("Categories".padEnd(12))} ${summary.mode === "dry-run" ? `${summary.categoriesToCreate.length} to create` : `${summary.categoriesCreated} created`}`,
    `    ${theme.muted("Create".padEnd(12))} ${summary.create.length}`,
    `    ${theme.muted("Update".padEnd(12))} ${summary.update.length}`,
    `    ${theme.muted("Skip".padEnd(12))} ${summary.skip.length}`,
    "",
  ];
}

export function renderItemLines(
  ui: Ui,
  items: ReadonlyArray<HelpCenterImportAction | KnowledgeImportItem>,
): string[] {
  const { theme } = ui;
  if (items.length === 0) {
    return ["", `  ${theme.muted("No files matched.")}`, ""];
  }
  return [
    "",
    ...items.map(
      (item) =>
        `  ${theme.strong(item.action.padEnd(7))} ${item.title} ${theme.muted(`(${item.relativePath})`)}`,
    ),
    "",
  ];
}
