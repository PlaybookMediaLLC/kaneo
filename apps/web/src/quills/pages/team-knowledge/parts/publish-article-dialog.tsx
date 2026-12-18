import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { problemOf } from "../../../core/problem-of";
import { useCreateHelpCenterArticle } from "../../../hooks/team/use-create-help-center-article";
import { useUpdateHelpCenterArticle } from "../../../hooks/team/use-update-help-center-article";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { PortalForm } from "../../../ui/portal-form";
import {
  Button,
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogPopup,
  DialogTitle,
  Field,
  FieldError,
  FieldLabel,
  Input,
  Textarea,
  toast,
} from "../../../ui/upstream";

const schema = z.object({
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(20000),
});

export interface PublishArticleDialogProps {
  workspaceId: string;
  fromSetup?: boolean;
}

/** Button + modal composer to create and immediately publish a Help Center article. */
export function PublishArticleDialog({
  workspaceId,
  fromSetup = false,
}: PublishArticleDialogProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  const navigate = useNavigate();
  const team = useTeamRuntime();
  const canPublish = team.permissions.create && team.permissions.update;
  const [open, setOpen] = useState(() => fromSetup && canPublish);
  const autoOpened = useRef(fromSetup && canPublish);
  const createArticle = useCreateHelpCenterArticle(team.viewer);
  const updateArticle = useUpdateHelpCenterArticle(team.viewer);

  useEffect(() => {
    if (fromSetup && canPublish && !autoOpened.current) {
      autoOpened.current = true;
      setOpen(true);
    }
  }, [fromSetup, canPublish]);

  if (!canPublish) return null;

  const submitArticle = async ({ title, content }: z.infer<typeof schema>) => {
    let createdId = "";
    const createProblem = await problemOf(
      createArticle
        .mutateAsync({ param: { workspaceId }, json: { title, content } })
        .then((created) => {
          createdId = created.id;
        }),
    );
    if (createProblem) return createProblem;
    const publishProblem = await problemOf(
      updateArticle.mutateAsync({
        param: { workspaceId, articleId: createdId },
        json: { published: true },
      }),
    );
    if (publishProblem) return publishProblem;
    setOpen(false);
    toast.success(t("team.setup.toasts.articlePublished"));
    if (fromSetup) void navigate({ to: teamHref(workspaceId) });
    return undefined;
  };

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className="rounded-full"
        onClick={() => setOpen(true)}
      >
        <Plus aria-hidden="true" />
        {t("team.setup.article.trigger")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogPopup>
          <DialogHeader>
            <DialogTitle>{t("team.setup.article.title")}</DialogTitle>
            <DialogDescription>
              {t("team.setup.article.description")}
            </DialogDescription>
          </DialogHeader>
          <PortalForm
            schema={schema}
            defaultValues={{ title: "", content: "" }}
            submitKey="team.setup.article.publish"
            className="max-w-none gap-3"
            onSubmit={submitArticle}
          >
            {(form) => {
              const titleError = form.formState.errors.title?.message;
              const contentError = form.formState.errors.content?.message;
              return (
                <>
                  <Field invalid={Boolean(titleError)}>
                    <FieldLabel htmlFor={`${id}-title`}>
                      {t("team.setup.article.articleTitle")}
                    </FieldLabel>
                    <Input
                      id={`${id}-title`}
                      autoComplete="off"
                      placeholder={t("team.setup.article.titlePlaceholder")}
                      aria-invalid={Boolean(titleError)}
                      {...form.register("title")}
                    />
                    {titleError ? <FieldError>{titleError}</FieldError> : null}
                  </Field>
                  <Field invalid={Boolean(contentError)}>
                    <FieldLabel htmlFor={`${id}-content`}>
                      {t("team.setup.article.content")}
                    </FieldLabel>
                    <Textarea
                      id={`${id}-content`}
                      rows={5}
                      placeholder={t("team.setup.article.contentPlaceholder")}
                      aria-invalid={Boolean(contentError)}
                      {...form.register("content")}
                    />
                    {contentError ? (
                      <FieldError>{contentError}</FieldError>
                    ) : null}
                  </Field>
                </>
              );
            }}
          </PortalForm>
        </DialogPopup>
      </Dialog>
    </>
  );
}
