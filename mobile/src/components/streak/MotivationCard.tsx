import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, Text, View, type TextStyle, type ViewStyle } from 'react-native';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';
import { CheckIcon, ChevronRightIcon, ScanNavIcon, StarIcon, TrophyIcon } from '@/components/icons';
import { EmberMascot } from '@/components/streak/EmberMascot';
import type { StreakSuggestion, SuggestionKind } from '@/lib/streak-motivation';

export type StreakAction = {
  label: string;
  onPress: () => void;
  /** Shows the green "done" look and stops further taps. */
  done?: boolean;
};

type MotivationCardProps = {
  message: string;
  suggestions: StreakSuggestion[];
  action: StreakAction;
};

/** Ember's speech bubble, the streak suggestions and the call to action. */
export function MotivationCard({ message, suggestions, action }: MotivationCardProps) {
  const { scale } = useAppFrame();

  return (
    <View style={card(scale)}>
      <View style={bubble(scale)}>
        <Text style={bubbleText(scale)}>{message}</Text>
        <View style={bubbleTail(scale)} />
      </View>

      <View style={mascotWrap(scale)}>
        <EmberMascot size={144 * scale} />
      </View>

      <View style={suggestionList(scale)}>
        {suggestions.map((suggestion) => (
          <SuggestionRow key={suggestion.key} suggestion={suggestion} scale={scale} />
        ))}
      </View>

      <Pressable onPress={action.onPress} disabled={action.done}>
        <LinearGradient
          colors={action.done ? ['#788B68', '#5E7350'] : ['#D6B28C', '#986B49']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={actionButton(scale)}>
          <Text style={actionText(scale)}>{action.label}</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

function SuggestionRow({ suggestion, scale }: { suggestion: StreakSuggestion; scale: number }) {
  const href = suggestion.href;
  const content = (
    <>
      <View style={suggestionIcon(scale)}>
        <SuggestionGlyph kind={suggestion.kind} size={20 * scale} />
      </View>
      <View style={styles.grow}>
        <Text style={suggestionTitle(scale)}>{suggestion.title}</Text>
        <Text style={suggestionDetail(scale)}>{suggestion.detail}</Text>
      </View>
      {href ? <ChevronRightIcon size={18 * scale} color={NutriColors.textFaint} /> : null}
    </>
  );

  if (!href) {
    return <View style={suggestionRow(scale)}>{content}</View>;
  }
  return (
    <Pressable onPress={() => router.push(href)} style={suggestionRow(scale)}>
      {content}
    </Pressable>
  );
}

function SuggestionGlyph({ kind, size }: { kind: SuggestionKind; size: number }) {
  switch (kind) {
    case 'scan':
      return <ScanNavIcon size={size} color={NutriColors.primaryDeep} />;
    case 'check':
      return <CheckIcon size={size} color={NutriColors.green} />;
    case 'trophy':
      return <TrophyIcon size={size} color={NutriColors.amber} />;
    default:
      return <StarIcon size={size} color={NutriColors.amber} />;
  }
}

const styles = {
  grow: { flex: 1 } as ViewStyle,
};

const card = (scale: number): ViewStyle => ({
  marginHorizontal: 26 * scale,
  marginTop: 16 * scale,
  padding: 20 * scale,
  borderRadius: 24 * scale,
  backgroundColor: NutriColors.card,
  borderWidth: 1,
  borderColor: NutriColors.borderMuted,
});

const bubble = (scale: number): ViewStyle => ({
  backgroundColor: '#FFFFFF',
  borderRadius: 18 * scale,
  paddingHorizontal: 18 * scale,
  paddingVertical: 14 * scale,
  marginBottom: 14 * scale,
});

const bubbleText = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 16 * scale,
  fontWeight: '700',
  lineHeight: 22 * scale,
  textAlign: 'center',
});

/** Small diamond under the bubble that points at Ember. */
const bubbleTail = (scale: number): ViewStyle => ({
  position: 'absolute',
  bottom: -7 * scale,
  left: '50%',
  marginLeft: -7 * scale,
  width: 14 * scale,
  height: 14 * scale,
  backgroundColor: '#FFFFFF',
  transform: [{ rotate: '45deg' }],
});

const mascotWrap = (scale: number): ViewStyle => ({
  alignItems: 'center',
  marginBottom: 4 * scale,
});

const suggestionList = (scale: number): ViewStyle => ({
  gap: 10 * scale,
  marginTop: 18 * scale,
});

const suggestionRow = (scale: number): ViewStyle => ({
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12 * scale,
  padding: 12 * scale,
  borderRadius: 16 * scale,
  backgroundColor: 'rgba(220, 195, 168, 0.35)',
});

const suggestionIcon = (scale: number): ViewStyle => ({
  width: 40 * scale,
  height: 40 * scale,
  borderRadius: 12 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: 'rgba(201, 155, 112, 0.18)',
});

const suggestionTitle = (scale: number): TextStyle => ({
  color: '#27221E',
  fontSize: 14.5 * scale,
  fontWeight: '700',
});

const suggestionDetail = (scale: number): TextStyle => ({
  color: NutriColors.textDim,
  fontSize: 12.5 * scale,
  lineHeight: 17 * scale,
  marginTop: 2 * scale,
});

const actionButton = (scale: number): ViewStyle => ({
  height: 54 * scale,
  borderRadius: 16 * scale,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: 20 * scale,
});

const actionText = (scale: number): TextStyle => ({
  color: '#FFFFFF',
  fontSize: 15 * scale,
  fontWeight: '800',
  letterSpacing: 0.6,
});
