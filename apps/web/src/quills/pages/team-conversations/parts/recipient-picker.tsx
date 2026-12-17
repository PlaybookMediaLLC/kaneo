import { X } from "lucide-react";
import type { useMessageRecipient } from "../use-message-recipient";
import { useTranslation } from "react-i18next";
import type { ListUsersResponse } from "../../../api/team/list-users";
import { PersonAvatar } from "../../../ui/person-avatar";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "../../../ui/upstream";

type Customer = ListUsersResponse["items"][number];

export interface RecipientPickerProps {
  recipient: ReturnType<typeof useMessageRecipient>;
  autoFocus: boolean;
}
export function RecipientPicker({
  recipient,
  autoFocus,
}: RecipientPickerProps) {
  const { t } = useTranslation("quills");
  const { to, setTo, query, setQuery, found, search, users } = recipient;
  return (
    <Combobox<Customer>
      inline
      open
      items={search ? found : []}
      filter={null}
      inputValue={query}
      onInputValueChange={setQuery}
      itemToStringLabel={(customer) => customer.name ?? ""}
      value={to}
      onValueChange={setTo}
    >
      <div className="grid gap-2">
        <div className="flex min-h-9 items-center gap-2 text-sm">
          <span className="text-muted-foreground">
            {t("team-conversations.newMessage.to")}
          </span>
          {to ? (
            <span className="flex min-w-0 items-center gap-1.5 rounded-full bg-muted py-0.5 ps-1 pe-0.5">
              <PersonAvatar colored name={to.name} avatarUrl={to.image} />
              <span className="truncate">
                {t("team-conversations.newMessage.recipient", {
                  name: to.name,
                  address: to.contactEmail ?? to.email,
                })}
              </span>
              <IconButton
                size="icon-xs"
                className="rounded-full"
                label={t("team-conversations.newMessage.remove", {
                  name: to.name,
                })}
                onClick={() => {
                  setQuery("");
                  setTo(null);
                }}
              >
                <X aria-hidden="true" />
              </IconButton>
            </span>
          ) : (
            <ComboboxInput
              showTrigger={false}
              autoFocus={autoFocus}
              aria-label={t("team-conversations.newMessage.to")}
              placeholder={t("team-conversations.newMessage.toHint")}
            />
          )}
        </div>
        {to || !search ? null : (
          <div className="rounded-2xl border border-border p-1">
            <ComboboxEmpty className="text-start">
              {users.isSuccess ? t("team-conversations.newMessage.none") : null}
            </ComboboxEmpty>
            <ComboboxList
              aria-label={t("team-conversations.newMessage.results")}
            >
              {(customer: Customer) => (
                <ComboboxItem key={customer.principalId} value={customer}>
                  <span className="flex min-w-0 items-center gap-2">
                    <PersonAvatar
                      colored
                      name={customer.name}
                      avatarUrl={customer.image}
                    />
                    <span className="truncate">{customer.name}</span>
                    <span className="truncate text-muted-foreground">
                      {customer.contactEmail ?? customer.email}
                    </span>
                  </span>
                </ComboboxItem>
              )}
            </ComboboxList>
          </div>
        )}
      </div>
    </Combobox>
  );
}
