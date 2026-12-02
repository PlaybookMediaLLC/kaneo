import { standardSchemaResolver } from "@hookform/resolvers/standard-schema";
import { useQueryClient } from "@tanstack/react-query";
import { SendIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { z } from "zod/v4";
import useInviteWorkspaceUser from "@/hooks/mutations/workspace-user/use-invite-workspace-user";
import useGetProjects from "@/hooks/queries/project/use-get-projects";
import useGetMyProjectAccess from "@/hooks/queries/workspace-users/use-get-my-project-access";
import useActiveWorkspace from "@/hooks/queries/workspace/use-active-workspace";
import useWorkspaceRoles from "@/hooks/queries/workspace/use-workspace-roles";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { toast } from "@/lib/toast";
import { Button } from "../ui/button";
import {
  Dialog,
  DialogClose,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
} from "../ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "../ui/form";
import { Input } from "../ui/input";
import InvitationLinkField from "./invitation-link-field";
import { InviteRoleField } from "./invite-role-field";
import {
  ALL_PROJECTS_ACCESS,
  type ProjectAccessValue,
  SELECTED_PROJECTS_ACCESS,
} from "./project-access/project-access-value";
import { isProjectAccessComplete } from "./project-access/is-project-access-complete";
import { toProjectAccessRequest } from "./project-access/to-project-access-request";
import ProjectAccessFields from "./project-access-fields";

type Props = {
  open: boolean;
  onClose: () => void;
};

const teamMemberSchema = z.object({
  email: z.string(),
});

type TeamMemberFormValues = z.infer<typeof teamMemberSchema>;

function resolveInviteAccess(
  isLimitedRole: boolean,
  projectAccess: ProjectAccessValue,
  projects: Array<{ id: string }> | undefined,
) {
  if (isLimitedRole) {
    return {
      ok: true as const,
      access: {
        projectAccess: "selected" as const,
        projectIds: [] as string[],
      },
    };
  }
  const access = toProjectAccessRequest(
    projectAccess,
    (projects ?? []).map((project) => project.id),
  );
  return { ok: isProjectAccessComplete(access), access };
}

function getInviteErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function isInviteSubmitDisabled(
  workspaceId: string | undefined,
  canInvite: boolean,
  isLimitedRole: boolean,
  isMyAccessPending: boolean,
): boolean {
  return !workspaceId || !canInvite || (!isLimitedRole && isMyAccessPending);
}

function InviteTeamMemberModal({ open, onClose }: Props) {
  const { t } = useTranslation();
  const { mutateAsync } = useInviteWorkspaceUser();
  const queryClient = useQueryClient();
  const { data: workspace } = useActiveWorkspace();
  const workspaceId = workspace?.id;
  const { canInviteUsers } = useWorkspacePermission();
  const canInvite = canInviteUsers();
  const [role, setRole] = useState("member");
  const { data: workspaceRoles = [] } = useWorkspaceRoles(
    open ? (workspaceId ?? "") : "",
  );
  const [createdInvitation, setCreatedInvitation] = useState<{
    id: string;
    email: string;
  } | null>(null);
  const myAccess = useGetMyProjectAccess(workspaceId ?? "", open);
  const isMyAccessPending = myAccess.isPending;
  const inviterLimited =
    myAccess.isError || myAccess.data?.projectAccess === "selected";
  const [chosenAccess, setProjectAccess] = useState<ProjectAccessValue | null>(
    null,
  );
  const projectAccess =
    chosenAccess ??
    (inviterLimited ? SELECTED_PROJECTS_ACCESS : ALL_PROJECTS_ACCESS);
  const [showProjectAccessError, setShowProjectAccessError] = useState(false);
  const { data: projects, isLoading: isLoadingProjects } = useGetProjects({
    workspaceId: workspaceId ?? "",
    includeArchived: true,
    enabled: open,
  });

  const form = useForm<TeamMemberFormValues>({
    resolver: standardSchemaResolver(teamMemberSchema),
    defaultValues: { email: "" },
  });

  const isLimitedRole = role === "limited_collaborator";

  const onSubmit = async ({ email }: TeamMemberFormValues) => {
    if (!workspaceId || !canInvite) {
      toast.error(t("team:inviteModal.error"));
      return;
    }
    const resolved = resolveInviteAccess(
      isLimitedRole,
      projectAccess,
      projects,
    );
    if (!resolved.ok) {
      setShowProjectAccessError(true);
      return;
    }
    const access = resolved.access;
    try {
      const invitation = await mutateAsync({
        email,
        workspaceId,
        role,
        ...access,
      });
      await queryClient.refetchQueries({
        queryKey: ["workspace-users", workspaceId],
      });

      toast.success(t("team:inviteModal.success"), { icon: SendIcon });

      // The link is the only delivery channel when SMTP is unconfigured, so the
      // modal stays open on it instead of closing. If the API ever stops
      // returning an id, fall back to the previous close-on-success behaviour.
      if (invitation?.id) {
        setCreatedInvitation({ id: invitation.id, email });
        form.reset();
        setRole("member");
        setProjectAccess(null);
        return;
      }

      closeModal();
    } catch (error) {
      toast.error(getInviteErrorMessage(error, t("team:inviteModal.error")));
    }
  };

  const closeModal = () => {
    if (workspaceId) {
      void queryClient.invalidateQueries({
        queryKey: ["workspace-users", workspaceId],
      });
    }
    onClose();
  };

  const resetAfterClose = (isOpen: boolean) => {
    if (isOpen) return;
    setCreatedInvitation(null);
    form.reset();
    setRole("member");
    setProjectAccess(null);
    setShowProjectAccessError(false);
  };

  const submitDisabled = isInviteSubmitDisabled(
    workspaceId,
    canInvite,
    isLimitedRole,
    isMyAccessPending,
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) closeModal();
      }}
      onOpenChangeComplete={resetAfterClose}
    >
      <DialogPopup className="w-full max-w-md">
        <DialogHeader>
          <DialogTitle>
            {createdInvitation
              ? t("team:inviteModal.createdTitle")
              : t("team:inviteModal.title")}
          </DialogTitle>
        </DialogHeader>
        {createdInvitation ? (
          <InviteCreatedPanel
            invitation={createdInvitation}
            onDone={closeModal}
          />
        ) : (
          <InviteFormBody
            form={form}
            onSubmit={onSubmit}
            role={role}
            onRoleChange={setRole}
            workspaceRoles={workspaceRoles}
            isLimitedRole={isLimitedRole}
            inviterLimited={inviterLimited}
            projectAccess={projectAccess}
            onProjectAccessChange={(next) => {
              setProjectAccess(next);
              setShowProjectAccessError(false);
            }}
            projects={projects}
            isLoadingProjects={isLoadingProjects}
            isMyAccessPending={isMyAccessPending}
            showProjectAccessError={showProjectAccessError}
            submitDisabled={submitDisabled}
          />
        )}
      </DialogPopup>
    </Dialog>
  );
}

function InviteCreatedPanel({
  invitation,
  onDone,
}: {
  invitation: { id: string; email: string };
  onDone: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <DialogPanel className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {t("team:inviteModal.shareLinkDescription", {
            email: invitation.email,
          })}
        </p>
        <InvitationLinkField invitationId={invitation.id} />
      </DialogPanel>
      <DialogFooter>
        <Button size="sm" onClick={onDone}>
          {t("team:inviteModal.done")}
        </Button>
      </DialogFooter>
    </>
  );
}

function InviteFormBody({
  form,
  onSubmit,
  role,
  onRoleChange,
  workspaceRoles,
  isLimitedRole,
  inviterLimited,
  projectAccess,
  onProjectAccessChange,
  projects,
  isLoadingProjects,
  isMyAccessPending,
  showProjectAccessError,
  submitDisabled,
}: {
  form: ReturnType<typeof useForm<TeamMemberFormValues>>;
  onSubmit: (values: TeamMemberFormValues) => Promise<void>;
  role: string;
  onRoleChange: (role: string) => void;
  workspaceRoles: Array<{ id: string; role: string }>;
  isLimitedRole: boolean;
  inviterLimited: boolean;
  projectAccess: ProjectAccessValue;
  onProjectAccessChange: (next: ProjectAccessValue) => void;
  projects:
    | Array<{
        id: string;
        name: string;
        icon?: string | null;
        archivedAt?: string | null;
      }>
    | undefined;
  isLoadingProjects: boolean;
  isMyAccessPending: boolean;
  showProjectAccessError: boolean;
  submitDisabled: boolean;
}) {
  const { t } = useTranslation();
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="contents">
        <DialogPanel className="space-y-5">
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("team:inviteModal.emailLabel")}</FormLabel>
                <FormControl>
                  <Input
                    {...field}
                    placeholder={t("team:inviteModal.emailPlaceholder")}
                    autoFocus
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <InviteRoleField
            value={role}
            onChange={onRoleChange}
            workspaceRoles={workspaceRoles}
            disabled={form.formState.isSubmitting}
          />
          {!isLimitedRole ? (
            <ProjectAccessFields
              allowAll={!inviterLimited}
              value={projectAccess}
              onChange={onProjectAccessChange}
              projects={projects}
              isLoadingProjects={isLoadingProjects}
              disabled={form.formState.isSubmitting || isMyAccessPending}
              error={
                showProjectAccessError
                  ? t("team:projectAccess.selectAtLeastOne")
                  : undefined
              }
            />
          ) : null}
        </DialogPanel>

        <DialogFooter>
          <DialogClose
            render={<Button variant="outline" size="sm" type="button" />}
          >
            {t("common:actions.cancel")}
          </DialogClose>
          <Button
            type="submit"
            size="sm"
            disabled={submitDisabled || form.formState.isSubmitting}
          >
            {t("team:inviteModal.sendInvitation")}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}

export default InviteTeamMemberModal;
