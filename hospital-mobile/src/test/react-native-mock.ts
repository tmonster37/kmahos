import React from 'react';

function createHostComponent(name: string) {
  const Component = React.forwardRef<unknown, Record<string, unknown>>((props, ref) =>
    React.createElement(name, { ...props, ref }, props.children as React.ReactNode)
  );
  Component.displayName = name;
  return Component;
}

export const View = createHostComponent('View');
export const Text = createHostComponent('Text');
export const TextInput = createHostComponent('TextInput');
export const Pressable = createHostComponent('Pressable');
export const ActivityIndicator = createHostComponent('ActivityIndicator');
export const ScrollView = createHostComponent('ScrollView');
export const TouchableOpacity = createHostComponent('TouchableOpacity');
export const Image = createHostComponent('Image');
export const KeyboardAvoidingView = createHostComponent('KeyboardAvoidingView');
export const Modal = createHostComponent('Modal');
export const FlatList = createHostComponent('FlatList');
export const SafeAreaView = createHostComponent('SafeAreaView');
export const Switch = createHostComponent('Switch');

export const Alert = {
  alert: jest.fn(),
};

export const Animated = {
  View: createHostComponent('Animated.View'),
  Text: createHostComponent('Animated.Text'),
  Image: createHostComponent('Animated.Image'),
  ScrollView: createHostComponent('Animated.ScrollView'),
  createAnimatedComponent: (c: unknown) => c,
  timing: () => ({ start: (cb?: () => void) => cb?.() }),
  spring: () => ({ start: (cb?: () => void) => cb?.() }),
  Value: jest.fn(() => ({
    interpolate: jest.fn(),
    setValue: jest.fn(),
  })),
};

export const StyleSheet = {
  create: <T extends Record<string, unknown>>(styles: T): T => styles,
  flatten: (style: unknown) => style,
};

export const Platform = {
  OS: 'android',
  select: <T>(specifics: { android?: T; ios?: T; default?: T }): T | undefined =>
    specifics.android ?? specifics.default,
};

export const Dimensions = {
  get: jest.fn((_dim?: 'window' | 'screen') => ({
    width: 375,
    height: 812,
    scale: 2,
    fontScale: 1,
  })),
  addEventListener: jest.fn(() => ({ remove: jest.fn() })),
};

export function useWindowDimensions() {
  return {
    width: 375,
    height: 812,
    scale: 2,
    fontScale: 1,
  };
}

export function useColorScheme() {
  return 'light';
}
