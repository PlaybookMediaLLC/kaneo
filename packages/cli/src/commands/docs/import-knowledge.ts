import { Effect } from "effect";
import { uploadAssistantDocument } from "../../api/quills-api.js";
import type { ScannedDoc } from "../../docs/scan-docs.js";
import { emit } from "../../output/emit.js";
import { emitNdjson } from "../../output/ndjson.js";
import { withSpinner } from "../../output/spinner.js";
import { redactDeep } from "../../render/redact.js";
import {
  type DocsImportSummary,
  type KnowledgeImportItem,
  renderDocsSummary,
  renderItemLines,
} from "./import-types.js";

const processKnowledgeDoc = Effect.fn("docs.import.knowledgeDoc")(function* (
  workspaceId: string,
  doc: ScannedDoc,
  dryRun: boolean,
) {
  if (!doc.content) {
    return {
      action: "skip",
      title: doc.title,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      relativePath: doc.relativePath,
      reason: "empty content",
    } satisfies KnowledgeImportItem;
  }
  if (dryRun) {
    return {
      action: "upload",
      title: doc.title,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      relativePath: doc.relativePath,
    } satisfies KnowledgeImportItem;
  }
  const created = yield* withSpinner(`Uploading ${doc.fileName}`)(
    uploadAssistantDocument(workspaceId, {
      title: doc.title,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      content: doc.content,
    }),
  );
  return {
    action: "upload",
    title: created.title,
    fileName: created.fileName,
    mimeType: doc.mimeType,
    relativePath: doc.relativePath,
    documentId: created.id,
  } satisfies KnowledgeImportItem;
});

export const runKnowledgeImport = Effect.fn("docs.import.knowledge")(
  function* (options: {
    readonly workspaceId: string;
    readonly dir: string;
    readonly docs: ReadonlyArray<ScannedDoc>;
    readonly dryRun: boolean;
    readonly ndjson: boolean;
  }) {
    const items: KnowledgeImportItem[] = [];
    let uploaded = 0;
    let skipped = 0;

    for (const doc of options.docs) {
      const item = yield* processKnowledgeDoc(
        options.workspaceId,
        doc,
        options.dryRun,
      );
      items.push(item);
      if (item.action === "skip") skipped += 1;
      else uploaded += 1;
    }

    if (options.ndjson) {
      return yield* emitNdjson(items, renderItemLines, true);
    }

    const summary: DocsImportSummary = redactDeep({
      mode: options.dryRun ? "dry-run" : "apply",
      target: "knowledge",
      workspaceId: options.workspaceId,
      dir: options.dir,
      uploaded,
      skipped,
      items,
    });
    yield* emit(summary, renderDocsSummary);
  },
);
