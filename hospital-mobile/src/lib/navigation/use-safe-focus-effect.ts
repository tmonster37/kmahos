import { useCallback, useEffect, useRef } from 'react';
import * as ExpoRouter from 'expo-router';

type FocusHook = (effect: () => void | (() => void)) => void;
type NavigationLike = {
  addListener?: (event: string, listener: () => void) => (() => void) | { remove?: () => void };
};
type NavigationHook = () => NavigationLike | null | undefined;

const rawExpoFocusEffect = (ExpoRouter as Record<string, unknown>).useFocusEffect;
const expoFocusHook =
  typeof rawExpoFocusEffect === 'function' ? (rawExpoFocusEffect as FocusHook) : null;

const rawExpoNavigation = (ExpoRouter as Record<string, unknown>).useNavigation;
const useResolvedNavigation: NavigationHook =
  typeof rawExpoNavigation === 'function' ? (rawExpoNavigation as NavigationHook) : () => null;

const useResolvedFocusEffect: FocusHook =
  expoFocusHook ??
  ((effect: () => void | (() => void)) => {
    useEffect(effect, [effect]);
  });

function useExpoFocusEffect(callback: () => void | Promise<void>): void {
  const callbackRef = useRef(callback);
  const hasRunForCurrentFocusRef = useRef(false);
  const navigation = useResolvedNavigation();

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // Chỉ reset cờ khi màn hình thực sự blur hoặc unmount, tránh chạy lại do navigation/effect thay tham chiếu khi state đổi
  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') {
      return;
    }
    const unsub = navigation.addListener('blur', () => {
      hasRunForCurrentFocusRef.current = false;
    });
    return () => {
      hasRunForCurrentFocusRef.current = false;
      if (typeof unsub === 'function') {
        unsub();
      } else if (unsub && typeof unsub.remove === 'function') {
        unsub.remove();
      }
    };
  }, [navigation]);

  const focusEffect = useCallback(() => {
    if (hasRunForCurrentFocusRef.current) {
      return;
    }
    hasRunForCurrentFocusRef.current = true;
    void callbackRef.current();
  }, []);

  useResolvedFocusEffect(focusEffect);
}

function useMountEffectFallback(callback: () => void | Promise<void>): void {
  const focusEffect = useCallback(() => {
    void callback();
  }, [callback]);

  useEffect(focusEffect, [focusEffect]);
}

export const useSafeFocusEffect = expoFocusHook
  ? useExpoFocusEffect
  : useMountEffectFallback;
