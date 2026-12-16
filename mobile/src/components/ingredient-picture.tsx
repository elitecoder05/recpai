import { Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { getIngredientEmoji } from '@/lib/ingredient-emoji';

interface IngredientPictureProps {
  /** Ingredient or grocery name as returned by the recipe. */
  name: string;
  /** Diameter in px (already scaled by the caller). */
  size: number;
  /** Shown when no picture matches the name. */
  fallback: string;
}

/** Round picture shown at the start of an ingredient or grocery row. */
export function IngredientPicture({ name, size, fallback }: IngredientPictureProps) {
  const emoji = getIngredientEmoji(name) ?? fallback;

  return (
    <View
      accessible={false}
      style={[badge, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[glyph, { fontSize: size * 0.56 }]}>{emoji}</Text>
    </View>
  );
}

const badge: ViewStyle = {
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(201, 155, 112, 0.16)',
  borderWidth: 1,
  borderColor: 'rgba(201, 155, 112, 0.3)',
};

const glyph: TextStyle = {
  textAlign: 'center',
  includeFontPadding: false,
};
