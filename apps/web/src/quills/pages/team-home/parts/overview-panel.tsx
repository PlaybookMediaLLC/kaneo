import { AnnouncementSheet } from "./announcement-sheet";
import { RequestPreview } from "./request-preview";
import type { Overview } from "../use-overview";
export function OverviewPanel({
  panel,
  source,
  close,
}: {
  panel: string | null;
  source: Overview;
  close: () => void;
}) {
  if (!source.data || !panel || !source.feedback) return null;
  if (panel === "announce")
    return source.canAnnounce ? <AnnouncementSheet close={close} /> : null;
  return <RequestPreview id={panel} close={close} />;
}
