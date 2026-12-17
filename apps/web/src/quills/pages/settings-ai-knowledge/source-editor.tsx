import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { useAddWebSource } from "../../hooks/team/use-add-web-source";
import { useCreateSnippet } from "../../hooks/team/use-create-snippet";
import { useUpdateSnippet } from "../../hooks/team/use-update-snippet";
import {
  Button,
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogHeader,
  DialogPanel,
  DialogFooter,
  Input,
  Textarea,
} from "../../ui/upstream";
import type { Editor } from "./source.type";
import { useDocumentUpload } from "./document-upload";

function publicUrl(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  return ["https:", "http:"].includes(url.protocol) &&
    !url.username &&
    !url.password
    ? text
    : null;
}

function useSubmitSource(editor: Editor, close: () => void) {
  const { workspaceId, viewer } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const web = useAddWebSource(viewer);
  const add = useCreateSnippet(viewer);
  const update = useUpdateSnippet(viewer);
  const upload = useDocumentUpload();
  const [file, setFile] = useState<File | null>(null);
  async function save(form: FormData) {
    if (saving) return;
    const param = { workspaceId };
    const title = String(form.get("title")).trim();
    setError("");
    setSaving(true);
    try {
      if (editor === "web") {
        const url = publicUrl(form.get("url"));
        if (!url) return setError(t("ai-knowledge.badURL"));
        await web.mutateAsync({ param, json: { url } });
      } else if (editor === "file") {
        if (!(await upload(file, title)))
          return setError(t("ai-knowledge.fileError"));
      } else {
        const audience = form.get("audience");
        if (
          audience !== "public" &&
          audience !== "internal" &&
          audience !== "team"
        )
          return setError(t("ai-knowledge.problem"));
        const json = {
          title,
          content: String(form.get("content")).trim(),
          audience,
        } as const;
        if (editor === "snippet") await add.mutateAsync({ param, json });
        else
          await update.mutateAsync({
            param: { workspaceId, snippetId: editor.id },
            json,
          });
      }
      close();
    } catch {
      setError(t("ai-knowledge.problem"));
    } finally {
      setSaving(false);
    }
  }
  return { error, saving, save, setFile };
}

export function SourceEditor({
  editor,
  close,
}: {
  editor: Editor;
  close: () => void;
}) {
  const { t } = useTranslation("quills");
  const { saving, error, save, setFile } = useSubmitSource(editor, close);
  const existing = typeof editor === "object" ? editor : null;
  const title =
    editor === "web"
      ? t("ai-knowledge.web")
      : editor === "file"
        ? t("ai-knowledge.file")
        : t("ai-knowledge.snippet");
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) close();
      }}
    >
      <DialogPopup>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void save(new FormData(event.currentTarget));
          }}
        >
          <DialogPanel className="grid gap-4 text-sm">
            {editor === "web" ? (
              <label>
                {t("ai-knowledge.url")}
                <Input required name="url" type="url" maxLength={2000} />
              </label>
            ) : editor === "file" ? (
              <>
                <label>
                  {t("ai-knowledge.name")}
                  <Input required maxLength={200} name="title" />
                </label>
                <label>
                  {t("ai-knowledge.upload")}
                  <Input
                    required
                    type="file"
                    accept=".txt,.md,.markdown,.pdf"
                    onChange={(event) =>
                      setFile(event.target.files?.[0] ?? null)
                    }
                  />
                </label>
                <p className="text-xs text-muted-foreground">
                  {t("ai-knowledge.limits")}
                </p>
              </>
            ) : (
              <>
                <label>
                  {t("ai-knowledge.question")}
                  <Input
                    required
                    maxLength={120}
                    name="title"
                    defaultValue={existing?.title}
                  />
                </label>
                <label>
                  {t("ai-knowledge.answer")}
                  <Textarea
                    required
                    maxLength={2000}
                    name="content"
                    defaultValue={existing?.content}
                  />
                </label>
                <label className="grid gap-1">
                  {t("ai-knowledge.audience")}
                  <select
                    className="rounded-md border bg-background p-2"
                    name="audience"
                    defaultValue={existing?.audience ?? "team"}
                  >
                    <option value="team">{t("ai-knowledge.team")}</option>
                    <option value="public">{t("ai-knowledge.public")}</option>
                    <option value="internal">
                      {t("ai-knowledge.internal")}
                    </option>
                  </select>
                </label>
              </>
            )}
            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
          </DialogPanel>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={close}
            >
              {t("ai-knowledge.cancel")}
            </Button>
            <Button type="submit" loading={saving}>
              {t("ai-knowledge.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogPopup>
    </Dialog>
  );
}
