import { useTranslation } from "react-i18next";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";
import {
  CHANNEL_FILTER_KEYS,
  channelFilters,
  isChannelFilter,
  type ChannelFilter,
} from "../channel-options";

const ALL_CHANNELS = "__all__";

export interface ChannelFilterProps {
  value?: ChannelFilter;
  onChange: (channel: ChannelFilter | undefined) => void;
}

/** Channel filter dropdown for the omni-channel teammate inbox list pane. */
export function ChannelFilter({ value, onChange }: ChannelFilterProps) {
  const { t } = useTranslation("quills");
  const current = value ?? ALL_CHANNELS;
  const label = value
    ? t(CHANNEL_FILTER_KEYS[value])
    : t("team-conversations.channels.all");

  return (
    <Select
      value={current}
      onValueChange={(next) => {
        if (!next || next === ALL_CHANNELS) {
          onChange(undefined);
          return;
        }
        if (isChannelFilter(next)) onChange(next);
      }}
    >
      <SelectTrigger
        size="sm"
        aria-label={t("team-conversations.channels.label")}
        className="w-full"
      >
        <SelectValue>{label}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_CHANNELS}>
          {t("team-conversations.channels.all")}
        </SelectItem>
        {channelFilters.map((channel) => (
          <SelectItem key={channel} value={channel}>
            {t(CHANNEL_FILTER_KEYS[channel])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
