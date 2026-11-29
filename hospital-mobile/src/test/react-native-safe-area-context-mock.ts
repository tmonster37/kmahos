import React from 'react';

export const useSafeAreaInsets = () => ({
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
});

export const SafeAreaProvider = ({ children }: { children: React.ReactNode }) => children;
export const SafeAreaView = ({
  children,
}: {
  children: React.ReactNode;
  style?: unknown;
  edges?: unknown;
}) => children;
export const useSafeAreaFrame = () => ({ x: 0, y: 0, width: 375, height: 812 });
