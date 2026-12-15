import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useStoredState } from "../../ui/upstream";

export type AiDraftMap = Record<string, string>;

const EMPTY_PENDING: Record<string, string | null> = {};

/** Marks a locale's draft as AI-generated for a specific `updatedAt` snapshot. */
export function markAiDraft(
  map: AiDraftMap,
  locale: string,
  updatedAt: string,
): AiDraftMap {
  return { ...map, [locale]: updatedAt };
}

/** Clears the AI-generated marker when a teammate manually saves edits. */
export function clearAiDraft(map: AiDraftMap, locale: string): AiDraftMap {
  if (!(locale in map)) return map;
  const next = { ...map };
  delete next[locale];
  return next;
}

/** True when the stored translation matches the AI-generated draft snapshot and is still a draft. */
export function isAiGeneratedDraft(
  map: AiDraftMap,
  locale: string,
  translation: { status: string; updatedAt: string } | undefined,
): boolean {
  if (!translation || translation.status !== "draft") return false;
  return map[locale] === translation.updatedAt;
}

function parseAiDraftMap(raw: unknown): AiDraftMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const result: AiDraftMap = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}

function findArrivedAiDrafts(
  pending: Record<string, string | null>,
  translations: readonly { locale: string; updatedAt: string }[],
) {
  const arrived: { locale: string; updatedAt: string }[] = [];
  for (const [locale, baseline] of Object.entries(pending)) {
    const row = translations.find((item) => item.locale === locale);
    if (row && row.updatedAt !== baseline) {
      arrived.push({ locale, updatedAt: row.updatedAt });
    }
  }
  return arrived;
}

function usePendingRefetch(
  pendingCount: number,
  onRefetch: () => void,
  onExpire: () => void,
) {
  const callbacks = useRef({ onRefetch, onExpire });
  useLayoutEffect(() => {
    callbacks.current = { onRefetch, onExpire };
  });

  useEffect(() => {
    if (pendingCount === 0) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      callbacks.current.onRefetch();
      if (ticks >= 20) {
        window.clearInterval(timer);
        callbacks.current.onExpire();
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [pendingCount]);
}

function useScopedPendingMap(scopeKey: string) {
  const [state, setState] = useState<{
    scopeKey: string;
    map: Record<string, string | null>;
  }>({ scopeKey, map: EMPTY_PENDING });
  const pending = state.scopeKey === scopeKey ? state.map : EMPTY_PENDING;

  const start = useCallback(
    (locale: string, currentUpdatedAt: string | null) => {
      setState((cur) => ({
        scopeKey,
        map: {
          ...(cur.scopeKey === scopeKey ? cur.map : EMPTY_PENDING),
          [locale]: currentUpdatedAt,
        },
      }));
    },
    [scopeKey],
  );
  const clearAll = useCallback(
    () => setState({ scopeKey, map: EMPTY_PENDING }),
    [scopeKey],
  );
  const removeLocales = useCallback(
    (locales: readonly string[]) => {
      setState((cur) => {
        if (cur.scopeKey !== scopeKey) return cur;
        const next = { ...cur.map };
        for (const locale of locales) delete next[locale];
        return { scopeKey, map: next };
      });
    },
    [scopeKey],
  );

  return { pending, start, clearAll, removeLocales };
}

/**
 * Tracks in-flight AI auto-translation requests (bounded 3s refetch up to 60s, since the
 * background worker writes without a follow-up QUILLS_CHANGED event) and persists the
 * AI-generated draft badge until a teammate manually edits and saves that locale.
 */
export function useAiDraftTracker(input: {
  workspaceId: string;
  articleId: string;
  translations: readonly {
    locale: string;
    status: string;
    updatedAt: string;
  }[];
  onRefetch: () => void;
}) {
  const scopeKey = `${input.workspaceId}:${input.articleId}`;
  const [aiDrafts, setAiDrafts] = useStoredState<AiDraftMap>(
    `quills:hc-ai-drafts:${scopeKey}`,
    parseAiDraftMap,
    {},
  );
  const { pending, start, clearAll, removeLocales } =
    useScopedPendingMap(scopeKey);
  const clearAiMarker = useCallback(
    (locale: string) => setAiDrafts((cur) => clearAiDraft(cur, locale)),
    [setAiDrafts],
  );

  useEffect(() => {
    const arrived = findArrivedAiDrafts(pending, input.translations);
    if (!arrived.length) return;
    removeLocales(arrived.map((item) => item.locale));
    setAiDrafts((cur) =>
      arrived.reduce(
        (acc, item) => markAiDraft(acc, item.locale, item.updatedAt),
        cur,
      ),
    );
  }, [input.translations, pending, removeLocales, setAiDrafts]);

  usePendingRefetch(Object.keys(pending).length, input.onRefetch, clearAll);

  return {
    aiDrafts,
    pendingLocales: new Set(Object.keys(pending)),
    startAiRequest: start,
    clearAiMarker,
  };
}
