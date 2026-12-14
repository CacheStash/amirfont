import { useEffect, useRef, useState } from 'react';
import { useOperation } from './useOperation';

export function useClipboard(duration = 2000) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const channel = useOperation();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy(text: string) {
    const op = channel.start(true);
    if (!op) return;
    window.clearTimeout(timer.current);
    setCopied(false);
    try {
      await op.wait(navigator.clipboard.writeText(text));
      if (!op.current()) return;
      setCopied(true);
      timer.current = window.setTimeout(() => setCopied(false), duration);
    } catch (error) {
      if (op.current()) console.warn('Clipboard unavailable', error);
    } finally { op.finish(); }
  }
  return [copied, copy] as const;
}
