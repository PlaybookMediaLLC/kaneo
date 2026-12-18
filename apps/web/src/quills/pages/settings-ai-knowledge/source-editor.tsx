import { SnippetFields } from "./snippet-fields";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useTeamRuntime } from "../../team/runtime";
import { useAddWebSource } from "../../hooks/team/use-add-web-source";
import { useCreateSnippet } from "../../hooks/team/use-create-snippet";
import { useUpdateSnippet } from "../../hooks/team/use-update-snippet";
import { PortalForm } from "../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogPopup,
  DialogTitle,
  DialogHeader,
  DialogPanel,
  Input,
  Label,
} from "../../ui/upstream";
import type { Editor } from "./source.type";
import { useDocumentUpload } from "./document-upload";

function publicUrl(text: string) {
  if (!URL.canParse(text)) return false;
  const url = new URL(text);
  return (
    ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
  );
}

function sourceSchema(editor: Editor) {
  const snippet = editor !== "web" && editor !== "file";
  return z.object({
    url:
      editor === "web"
        ? z.string().trim().max(2000).refine(publicUrl)
        : z.string(),
    title: z
      .string()
      .trim()
      .min(editor === "web" ? 0 : 1)
      .max(snippet ? 120 : 200),
    content: z
      .string()
      .trim()
      .min(snippet ? 1 : 0)
      .max(2000),
    audience: z.enum(["public", "internal", "team"]),
  });
}
export type Values = z.infer<ReturnType<typeof sourceSchema>>;

function useSubmitSource(editor: Editor, close: () => void) {
  const { workspaceId, viewer } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const web = useAddWebSource(viewer);
  const add = useCreateSnippet(viewer);
  const update = useUpdateSnippet(viewer);
  const upload = useDocumentUpload();
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  async function save({ url, title, content, audience }: Values) {
    const param = { workspaceId };
    setSaving(true);
    try {
      if (editor === "web") await web.mutateAsync({ param, json: { url } });
      else if (editor === "file") {
        if (!(await upload(file, title)))
          return {
            kind: "invalid" as const,
            issues: [{ path: "file", message: t("ai-knowledge.fileError") }],
          };
      } else {
        const json = { title, content, audience };
        if (editor === "snippet") await add.mutateAsync({ param, json });
        else
          await update.mutateAsync({
            param: { workspaceId, snippetId: editor.id },
            json,
          });
      }
      close();
    } finally {
      setSaving(false);
    }
  }
  return { saving, save, setFile };
}
export interface SourceEditorProps {
  editor: Editor;
  close: () => void;
}
export function SourceEditor({ editor, close }: SourceEditorProps) {
  const { t } = useTranslation("quills");
  const { saving, save, setFile } = useSubmitSource(editor, close);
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
        <DialogPanel>
          <PortalForm
            schema={sourceSchema(editor)}
            defaultValues={{
              url: "",
              title: existing?.title ?? "",
              content: existing?.content ?? "",
              audience: existing?.audience ?? "team",
            }}
            submitKey="ai-knowledge.save"
            onSubmit={save}
            footer={() => (
              <Button
                variant="outline"
                type="button"
                disabled={saving}
                onClick={close}
              >
                {t("ai-knowledge.cancel")}
              </Button>
            )}
          >
            {({ control, register, formState: { errors } }) => (
              <>
                {editor === "web" ? (
                  <Label className="grid gap-1">
                    {t("ai-knowledge.url")}
                    <Input
                      type="url"
                      required
                      maxLength={2000}
                      aria-invalid={!!errors.url}
                      {...register("url")}
                    />
                  </Label>
                ) : editor === "file" ? (
                  <>
                    <Label className="grid gap-1">
                      {t("ai-knowledge.name")}
                      <Input
                        required
                        maxLength={200}
                        aria-invalid={!!errors.title}
                        {...register("title")}
                      />
                    </Label>
                    <Label className="grid gap-1">
                      {t("ai-knowledge.upload")}
                      <Input
                        type="file"
                        required
                        accept=".txt,.md,.markdown,.pdf"
                        onChange={(event) =>
                          setFile(event.target.files?.[0] ?? null)
                        }
                      />
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      {t("ai-knowledge.limits")}
                    </p>
                  </>
                ) : (
                  <SnippetFields
                    control={control}
                    register={register}
                    errors={errors}
                  />
                )}
                {errors.url && <p role="alert">{t("ai-knowledge.badURL")}</p>}
                {(errors.title || errors.content || errors.audience) && (
                  <p role="alert">{t("ai-knowledge.problem")}</p>
                )}
              </>
            )}
          </PortalForm>
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
