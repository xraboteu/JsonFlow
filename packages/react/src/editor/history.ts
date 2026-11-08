export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  initialized: boolean;
}

export function createHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [], initialized: false };
}

export function initHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [], initialized: true };
}

export function pushHistory<T>(
  history: HistoryState<T>,
  next: T,
  equals: (a: T, b: T) => boolean,
  limit = 100,
): HistoryState<T> {
  if (history.initialized && equals(history.present, next)) return history;
  const past = [...history.past, history.present];
  const trimmed = past.length > limit ? past.slice(past.length - limit) : past;
  return { past: trimmed, present: next, future: [], initialized: true };
}

export function undoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (!history.past.length) return history;
  const present = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present,
    future: [history.present, ...history.future],
    initialized: true,
  };
}

export function redoHistory<T>(history: HistoryState<T>): HistoryState<T> {
  if (!history.future.length) return history;
  const [present, ...future] = history.future;
  return {
    past: [...history.past, history.present],
    present,
    future,
    initialized: true,
  };
}
