import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NutriColors } from '@/constants/nutri';

export function AppFrame({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();

  return <View style={{ flex: 1, backgroundColor: NutriColors.bg, paddingTop: insets.top }}>{children}</View>;
}
