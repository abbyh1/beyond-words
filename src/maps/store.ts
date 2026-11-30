import { useCallback, useEffect, useMemo, useReducer } from 'react';
import type { Journey } from '../types';
import { toEpisode } from './adapter';
import type {
  Episode, EpisodeConnection, Helpful, RecordedKey, ReflectionEntry, SavedReflection, Strategy,
} from './model';

export const STORAGE_KEYS = {
  episodes: 'bw_episodes_v1',
  connections: 'bw_connections_v1',
  dismissed: 'bw_ai_dismissed_v1',
} as const;

export interface MapsState {
  episodes: Record<string, Episode>;
  connections: EpisodeConnection[];
  /** AI questions and ideas the user turned down. Normalised text; never shown again. */
  dismissed: { questions: string[]; ideas: string[] };
}

export const emptyState = (): MapsState => ({ episodes: {}, connections: [], dismissed: { questions: [], ideas: [] } });

export type MapsAction =
  | { type: 'sync'; journeys: Journey[] }
  | { type: 'editRecorded'; episodeId: string; key: RecordedKey; text: string; at: string }
  | { type: 'addDetail'; episodeId: string; key: RecordedKey; text: string; at: string }
  | { type: 'addStrategy'; episodeId: string; strategy: Strategy }
  | { type: 'editStrategy'; episodeId: string; strategyId: string; text: string }
  | { type: 'removeStrategy'; episodeId: string; strategyId: string }
  | { type: 'restoreStrategy'; episodeId: string; strategy: Strategy; index: number }
  | { type: 'setHelpful'; episodeId: string; strategyId: string; value: Helpful }
  | { type: 'saveAiIdea'; episodeId: string; strategy: Strategy }
  | { type: 'dismissIdea'; text: string }
  | { type: 'dismissQuestion'; text: string }
  | { type: 'saveReflection'; episodeId: string; reflection: SavedReflection }
  | { type: 'updateReflection'; episodeId: string; reflectionId: string; entries?: ReflectionEntry[]; showAsStar?: boolean }
  | { type: 'removeReflection'; episodeId: string; reflectionId: string }
  | { type: 'suggestConnection'; connection: EpisodeConnection }
  | { type: 'setConnectionStatus'; connectionId: string; status: EpisodeConnection['status'] }
  | { type: 'setConnectionInterpretation'; connectionId: string; text: string };

export const normalise = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

function updateEpisode(state: MapsState, id: string, fn: (e: Episode) => Episode): MapsState {
  const episode = state.episodes[id];
  if (!episode) return state;
  return { ...state, episodes: { ...state.episodes, [id]: fn(episode) } };
}

function updateStrategies(state: MapsState, id: string, fn: (s: Strategy[]) => Strategy[]): MapsState {
  return updateEpisode(state, id, (e) => ({ ...e, strategies: fn(e.strategies) }));
}

function pairKey(ids: [string, string]) {
  return [...ids].sort().join('|');
}

export function mapsReducer(state: MapsState, action: MapsAction): MapsState {
  switch (action.type) {
    case 'sync': {
      const missing = action.journeys.filter((j) => !state.episodes[j.id]);
      if (!missing.length) return state;
      const episodes = { ...state.episodes };
      missing.forEach((j) => { episodes[j.id] = toEpisode(j); });
      return { ...state, episodes };
    }

    case 'editRecorded':
      return updateEpisode(state, action.episodeId, (e) => {
        const current = e.recorded[action.key];
        if (current.response === action.text) return e;
        const history = current.response ? [...current.history, { text: current.response, editedAt: action.at }] : current.history;
        return { ...e, recorded: { ...e.recorded, [action.key]: { ...current, response: action.text, history } } };
      });

    case 'addDetail': {
      const text = action.text.trim();
      if (!text) return state;
      return updateEpisode(state, action.episodeId, (e) => {
        const current = e.recorded[action.key];
        // With nothing recorded yet, the first words become the response itself.
        const next = current.response
          ? { ...current, additions: [...current.additions, { text, addedAt: action.at }] }
          : { ...current, response: text, recordedAt: action.at };
        return { ...e, recorded: { ...e.recorded, [action.key]: next } };
      });
    }

    case 'addStrategy':
    case 'saveAiIdea': {
      if (!action.strategy.text.trim()) return state;
      const next = updateStrategies(state, action.episodeId, (s) =>
        s.some((x) => normalise(x.text) === normalise(action.strategy.text)) ? s : [...s, action.strategy]);
      return next;
    }

    case 'editStrategy': {
      const text = action.text.trim();
      if (!text) return state;
      return updateStrategies(state, action.episodeId, (s) => s.map((x) => (x.id === action.strategyId ? { ...x, text } : x)));
    }

    case 'removeStrategy':
      return updateStrategies(state, action.episodeId, (s) => s.filter((x) => x.id !== action.strategyId));

    case 'restoreStrategy':
      return updateStrategies(state, action.episodeId, (s) => {
        if (s.some((x) => x.id === action.strategy.id)) return s;
        const next = [...s];
        next.splice(Math.min(action.index, next.length), 0, action.strategy);
        return next;
      });

    case 'setHelpful':
      return updateStrategies(state, action.episodeId, (s) => s.map((x) =>
        x.id === action.strategyId ? { ...x, helpful: x.helpful === action.value ? null : action.value } : x));

    case 'dismissIdea': {
      const t = normalise(action.text);
      if (state.dismissed.ideas.includes(t)) return state;
      return { ...state, dismissed: { ...state.dismissed, ideas: [...state.dismissed.ideas, t] } };
    }

    case 'dismissQuestion': {
      const t = normalise(action.text);
      if (state.dismissed.questions.includes(t)) return state;
      return { ...state, dismissed: { ...state.dismissed, questions: [...state.dismissed.questions, t] } };
    }

    case 'saveReflection':
      return updateEpisode(state, action.episodeId, (e) => ({ ...e, savedReflections: [...e.savedReflections, action.reflection] }));

    case 'updateReflection':
      return updateEpisode(state, action.episodeId, (e) => ({
        ...e,
        savedReflections: e.savedReflections.map((r) => (r.id === action.reflectionId
          ? { ...r, entries: action.entries ?? r.entries, showAsStar: action.showAsStar ?? r.showAsStar }
          : r)),
      }));

    case 'removeReflection':
      return updateEpisode(state, action.episodeId, (e) => ({
        ...e, savedReflections: e.savedReflections.filter((r) => r.id !== action.reflectionId),
      }));

    case 'suggestConnection': {
      // A pair that was already suggested, confirmed or dismissed is never suggested again.
      const key = pairKey(action.connection.episodeIds);
      if (state.connections.some((c) => pairKey(c.episodeIds) === key)) return state;
      return { ...state, connections: [...state.connections, action.connection] };
    }

    case 'setConnectionStatus':
      return { ...state, connections: state.connections.map((c) => (c.id === action.connectionId ? { ...c, status: action.status } : c)) };

    case 'setConnectionInterpretation':
      return {
        ...state,
        connections: state.connections.map((c) => (c.id === action.connectionId ? { ...c, userInterpretation: action.text.trim() || undefined } : c)),
      };

    default:
      return state;
  }
}

/** True when an AI idea or question has been turned down before. */
export function isDismissed(state: MapsState, kind: 'ideas' | 'questions', text: string) {
  return state.dismissed[kind].includes(normalise(text));
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function loadState(): MapsState {
  const base = emptyState();
  return {
    episodes: readJson(STORAGE_KEYS.episodes, base.episodes),
    connections: readJson(STORAGE_KEYS.connections, base.connections),
    dismissed: { ...base.dismissed, ...readJson(STORAGE_KEYS.dismissed, base.dismissed) },
  };
}

let idCounter = 0;
export function newId(prefix: string) {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${idCounter.toString(36)}`;
}

export const nowIso = () => new Date().toISOString();

/**
 * Shared store for List and Constellation. Episodes are built from saved journeys on first
 * sight and kept in their own storage key; `bw_past` is never written here.
 */
export function useEpisodeStore(journeys: Journey[]) {
  const [state, dispatch] = useReducer(mapsReducer, undefined, loadState);

  useEffect(() => { dispatch({ type: 'sync', journeys }); }, [journeys]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.episodes, JSON.stringify(state.episodes));
      localStorage.setItem(STORAGE_KEYS.connections, JSON.stringify(state.connections));
      localStorage.setItem(STORAGE_KEYS.dismissed, JSON.stringify(state.dismissed));
    } catch (error) {
      console.warn('Could not persist episode maps', error);
    }
  }, [state]);

  /** Episodes in the same order as the saved journeys (newest first). Deleted journeys are hidden. */
  const episodes = useMemo(
    () => journeys.map((j) => state.episodes[j.id] ?? toEpisode(j)),
    [journeys, state.episodes],
  );

  const addStrategy = useCallback((episodeId: string, text: string) => {
    dispatch({ type: 'addStrategy', episodeId, strategy: { id: newId('s'), text: text.trim(), source: 'user', helpful: null, createdAt: nowIso() } });
  }, []);

  const saveAiIdea = useCallback((episodeId: string, text: string) => {
    dispatch({ type: 'saveAiIdea', episodeId, strategy: { id: newId('s'), text: text.trim(), source: 'ai', helpful: null, createdAt: nowIso() } });
  }, []);

  return { state, episodes, dispatch, addStrategy, saveAiIdea };
}

export type EpisodeStore = ReturnType<typeof useEpisodeStore>;
