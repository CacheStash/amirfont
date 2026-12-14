import { useEffect, useMemo } from 'react';

// One channel per independent operation. Identity also guards non-abortable SDK calls.
export function useOperation() {
  const channel = useMemo(() => {
    let active: AbortController | undefined;
    let mounted = true;
    const cancel = () => {
      const previous = active;
      active = undefined;
      previous?.abort();
    };
    return {
      mount() { mounted = true; return () => { mounted = false; cancel(); }; },
      cancel,
      busy: () => !!active,
      start(replace = false) {
        if (!mounted || (active && !replace)) return;
        cancel();
        const controller = new AbortController();
        active = controller;
        const { signal } = controller;
        const current = () => active === controller;
        return {
          signal, current,
          finish() { if (current()) cancel(); },
          async wait<T>(task: PromiseLike<T>, ms = 15000): Promise<T> {
            signal.throwIfAborted();
            let timer: ReturnType<typeof setTimeout> | undefined;
            let abort!: () => void;
            try {
              const stopped = new Promise<never>((_, reject) => {
                abort = () => reject(signal.reason);
                signal.addEventListener('abort', abort, { once: true });
                timer = setTimeout(() => controller.abort(new Error('Request timed out. Check status before retrying.')), ms);
              });
              const result = await Promise.race([task, stopped]);
              signal.throwIfAborted();
              return result;
            } finally {
              clearTimeout(timer);
              signal.removeEventListener('abort', abort);
            }
          }
        };
      }
    };
  }, []);
  useEffect(() => channel.mount(), [channel]);
  return channel;
}
