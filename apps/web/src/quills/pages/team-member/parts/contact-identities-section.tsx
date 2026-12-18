import { Trash2, Undo2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { Badge, Button } from "../../../ui/upstream";
import { useContactIdentities } from "../use-contact-identities";
import { AddIdentityBar } from "./add-identity-bar";
import { DuplicateContactsCard } from "./duplicate-contacts-card";

export interface ContactIdentitiesSectionProps {
  workspaceId: string;
  principalId: string;
}

/** Contact secondary identities, duplicate suggestions, and 30-day reversible merge/undo (#310). */
export function ContactIdentitiesSection({
  workspaceId,
  principalId,
}: ContactIdentitiesSectionProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const state = useContactIdentities(workspaceId, principalId);

  return (
    <section className="grid gap-3">
      <h2 className="text-sm font-medium">
        {t("team-members.identities.title")}
      </h2>
      <div className="space-y-2 rounded-xl border border-border bg-card p-3 text-xs">
        {state.items.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2"
          >
            <span className="flex min-w-0 items-center gap-1.5">
              <Badge variant="outline">{item.kind}</Badge>
              <span className="truncate font-mono">{item.value}</span>
            </span>
            {team.permissions.update ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label={t("team-members.identities.removeLabel")}
                onClick={() => void state.removeIdentity(item.id)}
              >
                <Trash2 className="size-3" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        ))}
        {team.permissions.update ? (
          <AddIdentityBar onAdd={state.addIdentity} />
        ) : null}
      </div>
      {state.lastMergeId && team.permissions.update ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void state.undoMerge(state.lastMergeId!)}
        >
          <Undo2 className="size-3.5" aria-hidden="true" />
          {t("team-members.identities.undoMerge")}
        </Button>
      ) : null}
      {team.permissions.update ? (
        <DuplicateContactsCard
          principalId={principalId}
          items={state.matchingDups}
          onMerge={(id) => void state.mergeContact(id)}
        />
      ) : null}
    </section>
  );
}
