import { useEffect, useRef, useCallback } from 'react';
import type { PlayerInput } from '@shared/types';

export function useInput(onInput: (input: PlayerInput) => void, enabled: boolean) {
  const keysRef = useRef<Set<string>>(new Set());
  const seqRef = useRef(0);
  const enabledRef = useRef(enabled);
  const useItemFlagRef = useRef(false);
  enabledRef.current = enabled;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture game keys when typing in an input
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
        keysRef.current.add(e.key);
        if (e.key === ' ') {
          useItemFlagRef.current = true;
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Send input at ~60hz
  useEffect(() => {
    if (!enabled) return;

    const interval = setInterval(() => {
      if (!enabledRef.current) return;
      const keys = keysRef.current;
      const shouldUseItem = useItemFlagRef.current;
      useItemFlagRef.current = false;
      const input: PlayerInput = {
        accelerate: keys.has('w') || keys.has('ArrowUp'),
        brake: keys.has('s') || keys.has('ArrowDown'),
        steerLeft: keys.has('a') || keys.has('ArrowLeft'),
        steerRight: keys.has('d') || keys.has('ArrowRight'),
        useItem: shouldUseItem,
        seq: seqRef.current++,
      };
      onInput(input);
    }, 1000 / 60);

    return () => clearInterval(interval);
  }, [enabled, onInput]);

  return keysRef;
}
