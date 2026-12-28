import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, AppState } from 'react-native';

export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) =>
      setActive(next === 'active')
    );
    return () => sub.remove();
  }, []);
  return active;
}

export function useScreenReader(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setEnabled);
    const sub = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setEnabled
    );
    return () => sub.remove();
  }, []);
  return enabled;
}

/** False when nobody can see the motion, or the phone asks for less of it. */
export function useMotionAllowed(): boolean {
  const focused = useIsFocused();
  const appActive = useAppActive();
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduced
    );
    return () => sub.remove();
  }, []);
  return focused && appActive && !reduced;
}
