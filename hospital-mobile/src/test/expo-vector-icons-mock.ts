import React from 'react';
import { View, Text } from 'react-native';

export const Ionicons: any = (props: any) =>
  React.createElement(
    View,
    { testID: `ionicons-${props.name}` },
    React.createElement(Text, null, props.name)
  );

Ionicons.glyphMap = {} as Record<string, number>;

export default { Ionicons };
