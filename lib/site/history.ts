export type EditorHistory<T> = {
  past: T[];
  present: T;
  future: T[];
  lastCoalesceKey?: string;
  lastPushAt?: number;
};

export const DEFAULT_HISTORY_LIMIT = 50;
export const DEFAULT_COALESCE_WINDOW_MS = 900;

export function createHistory<T>(initial: T): EditorHistory<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

export function canUndo<T>(state: EditorHistory<T>): boolean {
  return state.past.length > 0;
}

export function canRedo<T>(state: EditorHistory<T>): boolean {
  return state.future.length > 0;
}

export function pushHistory<T>(
  state: EditorHistory<T>,
  nextPresent: T,
  options?: {
    coalesceKey?: string;
    now?: number;
    limit?: number;
    coalesceMs?: number;
    equals?: (a: T, b: T) => boolean;
  },
): EditorHistory<T> {
  if (options?.equals ? options.equals(state.present, nextPresent) : Object.is(state.present, nextPresent)) {
    return state;
  }

  const now = options?.now ?? Date.now();
  const limit = Math.max(1, options?.limit ?? DEFAULT_HISTORY_LIMIT);
  const coalesceMs = options?.coalesceMs ?? DEFAULT_COALESCE_WINDOW_MS;
  const key = options?.coalesceKey;

  const shouldCoalesce =
    Boolean(key) &&
    state.past.length > 0 &&
    state.lastCoalesceKey === key &&
    typeof state.lastPushAt === "number" &&
    now - state.lastPushAt <= coalesceMs;

  if (shouldCoalesce) {
    return {
      past: state.past,
      present: nextPresent,
      future: [],
      lastCoalesceKey: key,
      lastPushAt: now,
    };
  }

  const nextPast = [...state.past, state.present];
  if (nextPast.length > limit) {
    nextPast.splice(0, nextPast.length - limit);
  }

  return {
    past: nextPast,
    present: nextPresent,
    future: [],
    lastCoalesceKey: key,
    lastPushAt: now,
  };
}

export function undoHistory<T>(state: EditorHistory<T>): EditorHistory<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1]!;
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory<T>(state: EditorHistory<T>): EditorHistory<T> {
  if (state.future.length === 0) return state;
  const next = state.future[0]!;
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  };
}

export function resetHistory<T>(present: T): EditorHistory<T> {
  return createHistory(present);
}
