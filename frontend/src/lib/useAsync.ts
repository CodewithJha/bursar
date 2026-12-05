import { useCallback, useEffect, useState } from 'react';
import type { ApiResult } from './api';
import { errorText } from './errors';

export type AsyncState<T> =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: T; warnings: string[] };

/** Runs `load` on mount and whenever `deps` change; the returned function reloads. */
export function useAsync<T>(
  load: () => Promise<ApiResult<T>>,
  deps: readonly unknown[],
): [AsyncState<T>, () => void] {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setState({ status: 'loading' });
    load().then(
      ({ data, warnings }) => {
        if (current) setState({ status: 'ready', data, warnings });
      },
      (error: unknown) => {
        if (current) setState({ status: 'error', message: errorText(error) });
      },
    );
    return () => {
      current = false;
    };
    // `load` is rebuilt every render, so only `deps` and `attempt` decide when to run.
  }, [...deps, attempt]);

  return [
    state,
    useCallback(() => {
      setAttempt((n) => n + 1);
    }, []),
  ];
}
