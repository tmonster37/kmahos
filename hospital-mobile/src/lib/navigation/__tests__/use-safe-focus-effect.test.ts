import React from 'react';
import { act, render } from '@testing-library/react-native';
import { useSafeFocusEffect } from '../use-safe-focus-effect';

const listeners: Record<string, (() => void)[]> = {};
let focusCallback: (() => void) | null = null;

const mockNavigation = {
  addListener: jest.fn((event: string, listener: () => void) => {
    listeners[event] = listeners[event] ?? [];
    listeners[event].push(listener);
    return () => {
      listeners[event] = (listeners[event] ?? []).filter((fn) => fn !== listener);
    };
  }),
};

jest.mock('expo-router', () => ({
  useFocusEffect: jest.fn((effect: () => void) => {
    focusCallback = effect;
    React.useEffect(() => {
      effect();
    });
  }),
  useNavigation: jest.fn(() => mockNavigation),
}));

function TestScreen({ onFocus }: { onFocus: () => void }) {
  const [, setTick] = React.useState(0);
  const stable = React.useCallback(() => {
    onFocus();
  }, [onFocus]);

  useSafeFocusEffect(stable);

  return React.createElement('View', {
    testID: 'trigger-rerender',
    onPress: () => setTick((n) => n + 1),
  });
}

describe('useSafeFocusEffect', () => {
  beforeEach(() => {
    Object.keys(listeners).forEach((k) => delete listeners[k]);
    focusCallback = null;
    jest.clearAllMocks();
  });

  it('does not re-run callback on re-renders while still focused, and runs again after blur', () => {
    const onFocus = jest.fn();
    const { rerender } = render(React.createElement(TestScreen, { onFocus }));

    expect(onFocus).toHaveBeenCalledTimes(1);

    // Re-render khi vẫn đang focus (không qua blur) -> không chạy lại callback
    rerender(React.createElement(TestScreen, { onFocus }));
    expect(onFocus).toHaveBeenCalledTimes(1);

    // Rời màn hình (blur) rồi focus lại -> chạy lại callback
    act(() => {
      (listeners.blur ?? []).forEach((fn) => fn());
    });
    act(() => {
      focusCallback?.();
    });
    expect(onFocus).toHaveBeenCalledTimes(2);
  });
});
