import { useTranslation } from "react-i18next";
import { EmptyState } from "../../../ui/empty-state";
import { RequestsArt } from "../../../ui/illustrations/requests-art";
import type { TriagePost } from "../../../api/team/triage-post.type";
import type { PortalProblem } from "../../../core/types";
import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";
import {
  FactorScoreForm,
  type Factor,
  type FactorValues,
} from "./factor-score-form";
import { ScoreForm, type ScoreValues } from "./score-form";

export type TriageEditing = { postId: string; mode: "rice" | "factors" };
export interface TriageTableProps {
  posts: TriagePost[];
  money: (cents: number) => string;
  canScore: boolean;
  revenue: boolean;
  factors: Factor[];
  editing: TriageEditing | null;
  onEdit: (editing: TriageEditing | null) => void;
  onScore: (id: string, values: ScoreValues) => Promise<PortalProblem | void>;
  onScoreFactors: (
    id: string,
    values: FactorValues,
  ) => Promise<PortalProblem | void>;
}
const cell = "px-3 py-2 text-right tabular-nums";
const head = "h-auto px-3 py-2 text-right font-medium whitespace-nowrap";
const DEMAND_KEYS = [
  "team-triage.votes",
  "team-triage.nice",
  "team-triage.important",
  "team-triage.critical",
  "team-triage.companies",
] as const;
function renderScoreCell(p: {
  canEdit: boolean;
  expanded: boolean;
  label: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <TableCell className={cell}>
      {p.canEdit ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={p.expanded}
          aria-label={p.label}
          onClick={p.onClick}
        >
          {p.text}
        </Button>
      ) : (
        p.text
      )}
    </TableCell>
  );
}

/** Requests with their demand, RICE and team score, and inline score editors. */
export function TriageTable(props: TriageTableProps) {
  const { t, i18n } = useTranslation("quills");
  const number = new Intl.NumberFormat(i18n.language, {
    maximumFractionDigits: 1,
  });
  if (!props.posts.length)
    return (
      <EmptyState
        art={<RequestsArt />}
        title={t("empty.triage.title")}
        description={t("empty.triage.body")}
      />
    );
  const cols = [
    ...DEMAND_KEYS,
    ...(props.revenue ? (["team-triage.mrr"] as const) : []),
    "team-triage.rice",
    "team-triage.score",
  ] as const;
  return (
    <Table>
      <TableHeader className="text-xs text-muted-foreground">
        <TableRow>
          <TableHead scope="col" className="h-auto py-2 ps-4 pe-3 text-left">
            {t("team-triage.post")}
          </TableHead>
          {cols.map((key) => (
            <TableHead key={key} scope="col" className={head}>
              {t(key)}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {props.posts.flatMap((post) => {
          const mode =
            props.editing?.postId === post.id ? props.editing.mode : null;
          const edit = (next: TriageEditing["mode"]) =>
            props.onEdit(
              mode === next ? null : { postId: post.id, mode: next },
            );
          const fmt = (v: number | null) =>
            v === null ? t("team-triage.unset") : number.format(v);
          const { rice, ...score } = post.score;
          // The visible value starts the button's name (WCAG 2.5.3).
          const [riceText, scoreText] = [fmt(rice), fmt(post.teamScore)];
          const { importance, companies } = post.demand;
          const row = (
            <TableRow
              key={post.id}
              className="border-0 transition-colors duration-150 hover:bg-accent"
            >
              <TableHead
                scope="row"
                className="h-auto whitespace-normal py-2 ps-4 pe-3 text-left font-medium leading-normal text-foreground"
              >
                {post.title}
              </TableHead>
              {[
                post.voteCount,
                importance.nice,
                importance.important,
                importance.critical,
                companies,
              ].map((value, index) => (
                <TableCell key={DEMAND_KEYS[index]} className={cell}>
                  {value}
                </TableCell>
              ))}
              {props.revenue ? (
                <TableCell className={cell}>
                  {props.money(post.demand.mrrCents ?? 0)}
                </TableCell>
              ) : null}
              {renderScoreCell({
                canEdit: props.canScore,
                expanded: mode === "rice",
                label: t("team-triage.editScore", {
                  value: riceText,
                  title: post.title,
                }),
                text: riceText,
                onClick: () => edit("rice"),
              })}
              {renderScoreCell({
                canEdit: props.canScore && props.factors.length > 0,
                expanded: mode === "factors",
                label: t("team-triage.editFactors", {
                  value: scoreText,
                  title: post.title,
                }),
                text: scoreText,
                onClick: () => edit("factors"),
              })}
            </TableRow>
          );
          if (!mode) return [row];
          return [
            row,
            <TableRow
              key={`${post.id}-${mode}`}
              className="border-0 hover:bg-transparent"
            >
              <TableCell
                colSpan={props.revenue ? 9 : 8}
                className="whitespace-normal bg-muted/30 px-3 py-0 leading-normal"
              >
                {mode === "rice" ? (
                  <ScoreForm
                    score={score as ScoreValues}
                    onSubmit={(values) => props.onScore(post.id, values)}
                  />
                ) : (
                  <FactorScoreForm
                    factors={props.factors}
                    values={post.factorValues}
                    onSubmit={(values) => props.onScoreFactors(post.id, values)}
                  />
                )}
              </TableCell>
            </TableRow>,
          ];
        })}
      </TableBody>
    </Table>
  );
}
