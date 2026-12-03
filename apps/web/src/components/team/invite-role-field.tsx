import { DEFAULT_ROLE_NAMES } from "@kaneo/permissions";
import { useTranslation } from "react-i18next";
import type { WorkspaceRole } from "@/hooks/queries/workspace/use-workspace-roles";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const RESERVED_ROLE_NAMES = new Set<string>([
  ...DEFAULT_ROLE_NAMES,
  "owner",
  "limited_collaborator",
]);

function capitalize(value: string): string {
  return value ? value.charAt(0).toUpperCase() + value.slice(1) : value;
}

type InviteRoleFieldProps = {
  value: string;
  onChange: (role: string) => void;
  workspaceRoles: Pick<WorkspaceRole, "id" | "role">[];
  disabled?: boolean;
};

export function InviteRoleField({
  value,
  onChange,
  workspaceRoles,
  disabled,
}: InviteRoleFieldProps) {
  const { t } = useTranslation();
  const customRoles = workspaceRoles.filter(
    (role) => !RESERVED_ROLE_NAMES.has(role.role),
  );

  return (
    <div className="space-y-2">
      <Label htmlFor="invite-role-select">
        {t("team:inviteModal.roleLabel", { defaultValue: "Role" })}
      </Label>
      <Select
        value={value}
        onValueChange={(next) => {
          if (typeof next === "string" && next) onChange(next);
        }}
        disabled={disabled}
      >
        <SelectTrigger id="invite-role-select" className="w-full">
          <SelectValue>
            {t(`team:roles.${value}`, { defaultValue: capitalize(value) })}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="viewer">
            {t("team:roles.viewer", { defaultValue: "Viewer" })}
          </SelectItem>
          <SelectItem value="collaborator">
            {t("team:roles.collaborator", { defaultValue: "Collaborator" })}
          </SelectItem>
          <SelectItem value="limited_collaborator">
            {t("team:roles.limited_collaborator", {
              defaultValue: "Limited collaborator (free)",
            })}
          </SelectItem>
          <SelectItem value="member">
            {t("team:roles.member", { defaultValue: "Member" })}
          </SelectItem>
          <SelectItem value="admin">
            {t("team:roles.admin", { defaultValue: "Admin" })}
          </SelectItem>
          {customRoles.map((role) => (
            <SelectItem key={role.id} value={role.role}>
              {capitalize(role.role)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value === "limited_collaborator" ? (
        <p className="text-xs text-muted-foreground">
          {t("team:inviteModal.limitedCollaboratorHint", {
            defaultValue:
              "Free seat. Can only view and comment on items explicitly shared with them.",
          })}
        </p>
      ) : null}
    </div>
  );
}
