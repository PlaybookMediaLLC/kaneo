import type { Editor } from "@tiptap/core";

export interface SlashRange {
  from: number;
  to: number;
}

export interface ArticleSlashCommand {
  id: string;
  labelKey: string;
  keywords: string;
  needsImageUrl?: boolean;
  run: (editor: Editor, range: SlashRange) => void;
}

/** Slash commands for the Linear-style Help Center block editor. */
export const articleSlashCommands: readonly ArticleSlashCommand[] = [
  {
    id: "heading-2",
    labelKey: "team-help-center.slash.heading2",
    keywords: "heading h2 title section",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .toggleHeading({ level: 2 })
        .run();
    },
  },
  {
    id: "heading-3",
    labelKey: "team-help-center.slash.heading3",
    keywords: "subheading h3 heading",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .toggleHeading({ level: 3 })
        .run();
    },
  },
  {
    id: "callout",
    labelKey: "team-help-center.slash.callout",
    keywords: "callout note tip info quote blockquote",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .toggleBlockquote()
        .insertContent("Note: ")
        .run();
    },
  },
  {
    id: "bullet-list",
    labelKey: "team-help-center.slash.bulletList",
    keywords: "bullet list unordered ul",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleBulletList().run();
    },
  },
  {
    id: "ordered-list",
    labelKey: "team-help-center.slash.orderedList",
    keywords: "numbered ordered list steps ol",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleOrderedList().run();
    },
  },
  {
    id: "code-block",
    labelKey: "team-help-center.slash.codeBlock",
    keywords: "code snippet pre fence",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run();
    },
  },
  {
    id: "image",
    labelKey: "team-help-center.slash.image",
    keywords: "image picture photo screenshot img",
    needsImageUrl: true,
    run: () => undefined,
  },
  {
    id: "divider",
    labelKey: "team-help-center.slash.divider",
    keywords: "divider hr line separator rule",
    run: (editor, range) => {
      editor.chain().focus().deleteRange(range).setHorizontalRule().run();
    },
  },
  {
    id: "table",
    labelKey: "team-help-center.slash.table",
    keywords: "table grid columns rows",
    run: (editor, range) => {
      editor
        .chain()
        .focus()
        .deleteRange(range)
        .insertTable({ rows: 3, cols: 3 })
        .run();
    },
  },
];

/** Filters slash commands by query text typed after `/`. */
export function filterSlashCommands(
  query: string,
): readonly ArticleSlashCommand[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return articleSlashCommands;
  return articleSlashCommands.filter(
    (cmd) =>
      cmd.id.includes(needle) || cmd.keywords.toLowerCase().includes(needle),
  );
}
