import { SegmentRefresh, type SegmentRefreshProps } from "./segment-refresh";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import type { PortalProblem } from "../../../core/types";
import { PortalForm } from "../../../ui/portal-form";
import { Checkbox, Label } from "../../../ui/upstream";

export interface BoardSegmentsProps {
  board: { name: string; visibleSegmentIds: string[] | null };
  segments: SegmentRefreshProps["segment"][];
  /** Absent for a teammate without manage_settings: the choice shows, the save does not. */
  onSubmit?: (segmentIds: string[]) => Promise<PortalProblem | void>;
}

// RFC 0003 D11: the segments that may see one board. No segment means every customer that the
// board's access tier admits. The API checks the permission and the segment IDs.
export function BoardSegments({
  board,
  segments,
  onSubmit,
}: BoardSegmentsProps) {
  const { t } = useTranslation("quills");
  const legend = useId();
  /** The choice that the API saved last; a change clears it. */
  const [saved, setSaved] = useState(false);
  const schema = z.object({ segmentIds: z.array(z.string()).max(50) });
  /** The checkboxes; without `change` they only show the stored choice. */
  const fields = (
    chosen: string[],
    change?: (segmentIds: string[]) => void,
  ) => (
    <div role="group" aria-labelledby={legend} className="grid gap-2">
      <p id={legend} className="text-sm font-medium">
        {t("boards.segments.legend", { board: board.name })}
      </p>
      <p className="text-sm text-muted-foreground">
        {chosen.length ? t("boards.segments.some") : t("boards.segments.all")}
      </p>
      {segments.map((segment) => (
        <div key={segment.id} className="grid gap-1">
          <Label>
            <Checkbox
              checked={chosen.includes(segment.id)}
              disabled={!change}
              onCheckedChange={(checked) =>
                change?.(
                  checked
                    ? [...chosen, segment.id]
                    : chosen.filter((id) => id !== segment.id),
                )
              }
            />
            {segment.name}
          </Label>
          {segment.evaluationInterval && (
            <SegmentRefresh editable={Boolean(change)} segment={segment} />
          )}
        </div>
      ))}
    </div>
  );
  if (!segments.length)
    return (
      <p className="text-sm text-muted-foreground">
        {t("boards.segments.none")}
      </p>
    );
  if (!onSubmit) return fields(board.visibleSegmentIds ?? []);
  return (
    <PortalForm<{ segmentIds: string[] }>
      schema={schema}
      defaultValues={{ segmentIds: board.visibleSegmentIds ?? [] }}
      submitKey="boards.segments.save"
      onSubmit={async (values) => {
        const problem = await onSubmit(values.segmentIds);
        setSaved(!problem);
        return problem;
      }}
    >
      {(form) => (
        <>
          {fields(form.watch("segmentIds"), (segmentIds) => {
            setSaved(false);
            form.setValue("segmentIds", segmentIds);
          })}
          <p role="status" className="text-sm text-muted-foreground">
            {saved ? t("boards.segments.saved") : null}
          </p>
        </>
      )}
    </PortalForm>
  );
}
