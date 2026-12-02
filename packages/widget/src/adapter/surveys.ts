import { useEffect, useState } from "react";
import { ApiError, type Api } from "./api.js";
import type { SurveyAnswer, WidgetSurvey } from "../ui/types.js";

const KEY = "qb-survey-dismissed";
/** Survey IDs that the visitor dismissed in this browser session. */
function dismissedIds(): string[] {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? "[]");
    return Array.isArray(stored) ? stored.map(String) : [];
  } catch {
    return [];
  }
}

/** Remembers the dismissals; without storage the survey stays hidden until the widget reloads. */
function storeDismissed(ids: readonly string[]) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Storage is optional: the in-memory list still hides the survey.
  }
}

/** Forgets the dismissals, for a logout or a new identity. */
function clearDismissed() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore storage errors
  }
}

/** Sends the visitor's answer; an earlier answer (409) counts as answered. */
async function sendAnswer(api: Api, surveyId: string, answer: SurveyAnswer) {
  await api
    .request(
      "POST",
      `/widget/surveys/${encodeURIComponent(surveyId)}/responses`,
      answer,
    )
    .catch((error) => {
      if (!(error instanceof ApiError && error.status === 409)) throw error;
    });
}

/**
 * The survey that waits for the visitor, read once for each session after the panel opens. The
 * API gives one only to an identified visitor. A failed read shows no survey.
 */
export function useWidgetSurvey(
  api: Api,
  session: number | null,
  active: boolean,
) {
  const [found, setFound] = useState<{
    session: number;
    survey: WidgetSurvey | null;
  } | null>(null);
  const [dismissed, setDismissed] = useState(dismissedIds);
  // Answered in this session: the home tab thanks the visitor instead of asking again.
  const [answered, setAnswered] = useState<readonly string[]>([]);
  useEffect(() => {
    if (session === null) {
      setFound(null);
      setAnswered([]);
      return;
    }
    if (!active) return;
    const controller = new AbortController();
    api
      .request<{ survey: WidgetSurvey | null }>(
        "GET",
        "/widget/surveys/active",
        undefined,
        controller.signal,
      )
      .then((result) => setFound({ session, survey: result.survey }))
      .catch(() => {});
    return () => controller.abort();
  }, [api, session, active]);
  const survey = found?.session === session ? found.survey : null;
  return {
    survey:
      survey && !dismissed.includes(survey.id)
        ? { ...survey, answered: answered.includes(survey.id) }
        : null,
    reset: () => {
      setFound(null);
      setAnswered([]);
      setDismissed([]);
      clearDismissed();
    },
    /** An earlier answer (409) counts as answered. */
    onAnswerSurvey: async (surveyId: string, answer: SurveyAnswer) => {
      await sendAnswer(api, surveyId, answer);
      setAnswered((list) => [...list, surveyId]);
    },
    onDismissSurvey: (surveyId: string) => {
      const next = [...dismissed, surveyId];
      setDismissed(next);
      storeDismissed(next);
    },
  };
}
