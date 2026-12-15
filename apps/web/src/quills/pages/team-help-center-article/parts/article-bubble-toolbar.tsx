import { isValidUrl } from "@kaneo/editor";
import type { Editor } from "@tiptap/core";
import { BubbleMenu } from "@tiptap/react/menus";
import {
  Bold,
  Code,
  Italic,
  Link2,
  Quote,
  Strikethrough,
  Unlink,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import { Button, Input } from "../../../ui/upstream";

export interface ArticleBubbleToolbarProps {
  editor: Editor;
}

function resolveSafeLinkHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("//")) return null;
  const isRootRelative = trimmed.startsWith("/");
  const candidate =
    /^https?:\/\//i.test(trimmed) || isRootRelative
      ? trimmed
      : `https://${trimmed}`;
  return isRootRelative || isValidUrl(candidate) ? candidate : null;
}

/** Selection formatting toolbar (BubbleMenu) with inline marks and safe URL link editor. */
export function ArticleBubbleToolbar({ editor }: ArticleBubbleToolbarProps) {
  const { t } = useTranslation("quills");
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState("");

  const openLink = () => {
    const existing = editor.getAttributes("link").href;
    setHref(typeof existing === "string" ? existing : "");
    setLinkOpen(true);
  };

  const applyLink = () => {
    const resolved = resolveSafeLinkHref(href);
    if (resolved === null) return;
    if (resolved === "") editor.chain().focus().unsetLink().run();
    else editor.chain().focus().setLink({ href: resolved }).run();
    setLinkOpen(false);
  };

  return (
    <BubbleMenu editor={editor}>
      <div
        role="toolbar"
        aria-label={t("team-help-center.toolbar.label")}
        className="flex items-center gap-0.5 rounded-lg border border-border bg-popover p-1 shadow-md"
      >
        {linkOpen ? (
          <div className="flex items-center gap-1 px-1">
            <Input
              dir="ltr"
              aria-label={t("team-help-center.toolbar.linkUrl")}
              placeholder={t("team-help-center.toolbar.linkPlaceholder")}
              value={href}
              onChange={(event) => setHref(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  applyLink();
                } else if (event.key === "Escape") {
                  setLinkOpen(false);
                }
              }}
              className="h-7 w-48 text-xs"
            />
            <Button size="xs" onClick={applyLink}>
              {t("team-help-center.toolbar.applyLink")}
            </Button>
          </div>
        ) : (
          <>
            <IconButton
              className="size-7"
              label={t("team-help-center.toolbar.bold")}
              aria-pressed={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <Bold aria-hidden="true" className="size-3.5" />
            </IconButton>
            <IconButton
              className="size-7"
              label={t("team-help-center.toolbar.italic")}
              aria-pressed={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <Italic aria-hidden="true" className="size-3.5" />
            </IconButton>
            <IconButton
              className="size-7"
              label={t("team-help-center.toolbar.strike")}
              aria-pressed={editor.isActive("strike")}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <Strikethrough aria-hidden="true" className="size-3.5" />
            </IconButton>
            <IconButton
              className="size-7"
              label={t("team-help-center.toolbar.code")}
              aria-pressed={editor.isActive("code")}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <Code aria-hidden="true" className="size-3.5" />
            </IconButton>
            <IconButton
              className="size-7"
              label={t("team-help-center.toolbar.quote")}
              aria-pressed={editor.isActive("blockquote")}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <Quote aria-hidden="true" className="size-3.5" />
            </IconButton>
            <IconButton
              className="size-7"
              label={t("team-help-center.toolbar.link")}
              aria-pressed={editor.isActive("link")}
              onClick={openLink}
            >
              <Link2 aria-hidden="true" className="size-3.5" />
            </IconButton>
            {editor.isActive("link") ? (
              <IconButton
                className="size-7"
                label={t("team-help-center.toolbar.unlink")}
                onClick={() => editor.chain().focus().unsetLink().run()}
              >
                <Unlink aria-hidden="true" className="size-3.5" />
              </IconButton>
            ) : null}
          </>
        )}
      </div>
    </BubbleMenu>
  );
}
