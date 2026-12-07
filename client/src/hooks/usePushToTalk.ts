import { useCallback, useEffect, useRef, useState } from 'react';
import { soundCues } from '../lib/soundCues';

interface UsePushToTalkOptions {
  enabled: boolean;
  onTransmitChange: (transmitting: boolean) => void;
}

/**
 * Push-to-Talk (PTT) controller supporting Spacebar hold on desktop
 * and pointer/touch hold on mobile devices.
 */
export function usePushToTalk({ enabled, onTransmitChange }: UsePushToTalkOptions) {
  const [isTransmitting, setIsTransmitting] = useState(false);
  const transmittingRef = useRef(false);
  const onChangeRef = useRef(onTransmitChange);
  onChangeRef.current = onTransmitChange;

  const startTransmit = useCallback(() => {
    if (!enabled || transmittingRef.current) return;
    transmittingRef.current = true;
    setIsTransmitting(true);
    soundCues.playPttOn();
    onChangeRef.current(true);
  }, [enabled]);

  const stopTransmit = useCallback(() => {
    if (!transmittingRef.current) return;
    transmittingRef.current = false;
    setIsTransmitting(false);
    soundCues.playPttOff();
    onChangeRef.current(false);
  }, []);

  // Reset transmitting state when PTT mode is turned off
  useEffect(() => {
    if (!enabled && transmittingRef.current) {
      transmittingRef.current = false;
      setIsTransmitting(false);
      onChangeRef.current(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;

    const isEditableElement = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      if (isEditableElement(e.target)) return;
      e.preventDefault();
      startTransmit();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (isEditableElement(e.target)) return;
      e.preventDefault();
      stopTransmit();
    };

    const handleBlur = () => {
      stopTransmit();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [enabled, startTransmit, stopTransmit]);

  return {
    isTransmitting,
    startTransmit,
    stopTransmit,
  };
}
