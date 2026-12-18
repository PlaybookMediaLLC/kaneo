import { createBaseExtensions, isValidUrl } from "@kaneo/editor";
import type { Editor } from "@tiptap/core";
import { useEditor } from "@tiptap/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SlashRange } from "./article-slash-commands";

export type EditorTrigger =
  | { kind: "slash"; query: string; range: SlashRange }
  | { kind: "mention"; query: string; range: SlashRange }
  | null;

export function detectEditorTrigger(
  before: string,
  from: number,
): EditorTrigger {
  const slash = before.match(/(?:^|\s)\/([a-z0-9-]*)$/i);
  if (slash) {
    const query = slash[1] ?? "";
    return {
      kind: "slash",
      query,
      range: { from: from - query.length - 1, to: from },
    };
  }
  const mention = before.match(/(?:^|\s)@([^\s@]*)$/);
  if (mention) {
    const query = mention[1] ?? "";
    return {
      kind: "mention",
      query,
      range: { from: from - query.length - 1, to: from },
    };
  }
  return null;
}

export function insertArticleMentionLink(
  editor: NonNullable<ReturnType<typeof useEditor>>,
  range: SlashRange,
  title: string,
  href: string,
) {
  editor
    .chain()
    .focus()
    .deleteRange(range)
    .insertContent({
      type: "text",
      text: title,
      marks: [{ type: "link", attrs: { href } }],
    })
    .run();
}

function readTriggerFromEditor(active: Editor): EditorTrigger {
  const { from } = active.state.selection;
  const before = active.state.doc.textBetween(
    Math.max(0, from - 40),
    from,
    "\n",
  );
  return detectEditorTrigger(before, from);
}

function pasteUrlLink(
  readOnly: boolean,
  editor: Editor | null,
  from: number,
  to: number,
  event: ClipboardEvent,
): boolean {
  if (readOnly || from === to || !editor) return false;
  const pasted = event.clipboardData?.getData("text/plain")?.trim() ?? "";
  if (!isValidUrl(pasted)) return false;
  editor.chain().focus().setLink({ href: pasted }).run();
  return true;
}

export function useMarkdownBodyEditor(input: {
  value: string;
  readOnly: boolean;
  label: string;
  placeholder: string;
  onChange: (markdown: string) => void;
}) {
  const [trigger, setTrigger] = useState<EditorTrigger>(null);
  const lastEmitted = useRef(input.value);
  const latest = useRef({ readOnly: input.readOnly, onChange: input.onChange });
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);
  useLayoutEffect(() => {
    latest.current = { readOnly: input.readOnly, onChange: input.onChange };
  });

  const editor = useEditor({
    extensions: createBaseExtensions({ placeholder: input.placeholder }),
    content: input.value,
    contentType: "markdown",
    editable: !input.readOnly,
    editorProps: {
      attributes: { "aria-label": input.label },
      handlePaste: (view, event) =>
        pasteUrlLink(
          latest.current.readOnly,
          editorRef.current,
          view.state.selection.from,
          view.state.selection.to,
          event,
        ),
    },
    onUpdate: ({ editor: active }) => {
      const md = active.getMarkdown().replace(/\r\n/g, "\n");
      lastEmitted.current = md;
      latest.current.onChange(md);
      setTrigger(readTriggerFromEditor(active));
    },
    onSelectionUpdate: ({ editor: active }) =>
      setTrigger(readTriggerFromEditor(active)),
  });
  editorRef.current = editor;

  useEffect(() => {
    editor?.setEditable(!input.readOnly);
  }, [editor, input.readOnly]);

  useEffect(() => {
    if (!editor || input.value === lastEmitted.current) return;
    lastEmitted.current = input.value;
    editor.commands.setContent(input.value, {
      emitUpdate: false,
      contentType: "markdown",
    });
  }, [editor, input.value]);

  return { editor, trigger, clearTrigger: () => setTrigger(null) };
}
