import { ActivityIndicator, Pressable, Text, View, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import type { Recipe } from '@/lib/api';
import { recipeId } from '@/lib/recipe-search';

import { ChevronRightIcon, UtensilsIcon } from '@/components/icons';

type SearchResultsProps = {
  query: string;
  loading: boolean;
  recipes: Recipe[];
  totalSaved: number;
  voiceError: string | null;
  onOpenRecipe: (id: string) => void;
};

export function SearchResults({ query, loading, recipes, totalSaved, voiceError, onOpenRecipe }: SearchResultsProps) {
  const { scale } = useAppFrame();
  const trimmed = query.trim();

  return (
    <View style={content(scale)}>
      <View style={header(scale)}>
        <Text style={title(scale)}>{trimmed ? `Results for “${trimmed}”` : 'Your saved recipes'}</Text>
        {!loading ? (
          <Text style={subtitle(scale)}>
            {recipes.length} of {totalSaved} {totalSaved === 1 ? 'recipe' : 'recipes'}
          </Text>
        ) : null}
      </View>

      {voiceError ? <Text style={errorText(scale)}>{voiceError}</Text> : null}

      {loading && totalSaved === 0 ? (
        <View style={centered(scale)}>
          <ActivityIndicator size="large" color={NutriColors.primaryDeep} />
        </View>
      ) : recipes.length === 0 ? (
        <View style={emptyCard(scale)}>
          <Text style={emptyTitle(scale)}>
            {totalSaved === 0 ? 'No saved recipes yet' : 'No recipe matches'}
          </Text>
          <Text style={emptyBody(scale)}>
            {totalSaved === 0
              ? 'Scan food to create a recipe. It will show up here so you can search it later.'
              : 'Try a different word, like a cuisine, ingredient or dish name.'}
          </Text>
        </View>
      ) : (
        recipes.map((recipe) => {
          const id = recipeId(recipe);
          return (
            <Pressable
              key={id || recipe.title}
              onPress={() => id && onOpenRecipe(id)}
              style={({ pressed }) => [resultCard(scale), pressed && styles.pressed]}>
              {recipe.imageUrl ? (
                <Image source={{ uri: recipe.imageUrl }} style={thumb(scale)} contentFit="cover" />
              ) : (
                <View style={[thumb(scale), thumbPlaceholder]}>
                  <UtensilsIcon size={22 * scale} color={NutriColors.primaryDeep} />
                </View>
              )}
              <View style={styles.body}>
                <Text style={resultTitle(scale)} numberOfLines={1}>
                  {recipe.title}
                </Text>
                <Text style={resultMeta(scale)} numberOfLines={1}>
                  {[recipe.cuisine, `${recipe.nutrition?.calories ?? 0} kcal`, `${recipe.nutrition?.protein ?? 0}g protein`]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
              </View>
              <ChevronRightIcon size={18 * scale} color={NutriColors.textFaint} />
            </Pressable>
          );
        })
      )}
    </View>
  );
}

const styles = {
  pressed: { opacity: 0.85 } as ViewStyle,
  body: { flex: 1 } as ViewStyle,
};

const thumbPlaceholder: ViewStyle = {
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(201, 155, 112, 0.12)',
};

function content(scale: number): ViewStyle {
  return {
    paddingHorizontal: 26 * scale,
    gap: 12 * scale,
  };
}

function header(scale: number): ViewStyle {
  return { marginTop: 18 * scale, marginBottom: 4 * scale };
}

function title(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 20 * scale, fontWeight: '700' };
}

function subtitle(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 13 * scale, marginTop: 2 * scale };
}

function errorText(scale: number): TextStyle {
  return { color: NutriColors.error, fontSize: 13 * scale, fontWeight: '600' };
}

function centered(scale: number): ViewStyle {
  return { paddingVertical: 40 * scale, alignItems: 'center' };
}

function emptyCard(scale: number): ViewStyle {
  return {
    padding: 18 * scale,
    borderRadius: 18 * scale,
    backgroundColor: NutriColors.card,
    borderWidth: 1,
    borderColor: NutriColors.borderMuted,
  };
}

function emptyTitle(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 15.5 * scale, fontWeight: '700' };
}

function emptyBody(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12.5 * scale, lineHeight: 18 * scale, marginTop: 4 * scale };
}

function resultCard(scale: number): ViewStyle {
  return {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12 * scale,
    padding: 10 * scale,
    borderRadius: 18 * scale,
    backgroundColor: NutriColors.card,
    borderWidth: 1,
    borderColor: NutriColors.borderMuted,
  };
}

function thumb(scale: number): ImageStyle {
  return {
    width: 56 * scale,
    height: 56 * scale,
    borderRadius: 14 * scale,
    backgroundColor: '#E4D2B8',
  };
}

function resultTitle(scale: number): TextStyle {
  return { color: '#27221E', fontSize: 15 * scale, fontWeight: '700' };
}

function resultMeta(scale: number): TextStyle {
  return { color: NutriColors.textDim, fontSize: 12.5 * scale, marginTop: 4 * scale };
}
