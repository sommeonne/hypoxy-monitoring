import { useCallback, useState } from 'react';

interface StepsState {
  current: number;
  completed: ReadonlySet<number>;
}

const range = (count: number): Set<number> => new Set(Array.from({ length: count }, (_, i) => i));

/** Which step of a wizard is open and which steps are finished. */
export function useSteps(count: number) {
  const [state, setState] = useState<StepsState>({ current: 0, completed: new Set() });
  const clamp = useCallback((index: number) => Math.min(Math.max(index, 0), count - 1), [count]);

  /** Back to the start. Edit forms start with every step finished, so any step opens. */
  const reset = useCallback(
    ({ start = 0, allCompleted = false }: { start?: number; allCompleted?: boolean } = {}) => {
      setState({ current: clamp(start), completed: allCompleted ? range(count) : new Set() });
    },
    [clamp, count],
  );
  const goTo = useCallback(
    (index: number) => {
      setState((prev) => ({ ...prev, current: clamp(index) }));
    },
    [clamp],
  );
  /** Marks the open step finished and opens the next one. */
  const completeCurrent = useCallback(() => {
    setState((prev) => ({
      current: clamp(prev.current + 1),
      completed: new Set([...prev.completed, prev.current]),
    }));
  }, [clamp]);
  const back = useCallback(() => {
    setState((prev) => ({ ...prev, current: clamp(prev.current - 1) }));
  }, [clamp]);

  return {
    current: state.current,
    completed: state.completed,
    isFirst: state.current === 0,
    isLast: state.current === count - 1,
    reset,
    goTo,
    completeCurrent,
    back,
  };
}
