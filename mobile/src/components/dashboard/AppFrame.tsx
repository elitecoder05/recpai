import type { PropsWithChildren } from 'react';
import { View } from 'react-native';
import { usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NutriColors } from '@/constants/nutri';

// Scan routes take no top inset here, so the camera fills the screen behind the
// status bar. scan-options and scan-recipe pad their own content; they are listed
// so the camera does not shift while one of them is pushed on top of it.
const EDGE_TO_EDGE_ROUTES = ['/scan', '/scan-options', '/scan-recipe'];

export function AppFrame({ children }: PropsWithChildren) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const topInset = EDGE_TO_EDGE_ROUTES.includes(pathname) ? 0 : insets.top;

  return <View style={{ flex: 1, backgroundColor: NutriColors.bg, paddingTop: topInset }}>{children}</View>;
}
