import { Pressable, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';

import { NutriColors } from '@/constants/nutri';
import { useAppFrame } from '@/hooks/use-app-frame';

import { CloseIcon, MicIcon, SearchIcon } from '@/components/icons';

type SearchBarProps = {
  value: string;
  active: boolean;
  listening: boolean;
  onChangeText: (text: string) => void;
  onFocus: () => void;
  onClose: () => void;
  onMicPress: () => void;
};

export function SearchBar({
  value,
  active,
  listening,
  onChangeText,
  onFocus,
  onClose,
  onMicPress,
}: SearchBarProps) {
  const { scale } = useAppFrame();

  return (
    <View style={row(scale)}>
      <View style={field(scale, active)}>
        <SearchIcon size={18 * scale} color={NutriColors.textDim} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          placeholder={listening ? 'Listening…' : 'Search recipes or meals'}
          placeholderTextColor={NutriColors.textFaint}
          returnKeyType="search"
          autoCapitalize="none"
          autoCorrect={false}
          style={input(scale)}
        />
        {active ? (
          <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close search">
            <CloseIcon size={16 * scale} color={NutriColors.textDim} />
          </Pressable>
        ) : null}
      </View>
      <Pressable
        onPress={onMicPress}
        accessibilityLabel={listening ? 'Stop voice search' : 'Start voice search'}
        style={({ pressed }) => [micButton(scale, listening), pressed && styles.pressed]}>
        <MicIcon size={20 * scale} color={listening ? '#FFFFFF' : '#986B49'} />
      </Pressable>
    </View>
  );
}

const styles = {
  pressed: { opacity: 0.85 } as ViewStyle,
};

function row(scale: number): ViewStyle {
  return {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10 * scale,
    marginTop: 16 * scale,
    marginHorizontal: 26 * scale,
  };
}

function field(scale: number, active: boolean): ViewStyle {
  return {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10 * scale,
    height: 50 * scale,
    paddingHorizontal: 16 * scale,
    borderRadius: 18 * scale,
    backgroundColor: NutriColors.card,
    borderWidth: 1.2,
    borderColor: active ? NutriColors.primary : NutriColors.borderMuted,
  };
}

function input(scale: number): TextStyle {
  return {
    flex: 1,
    color: '#27221E',
    fontSize: 15 * scale,
    paddingVertical: 0,
  };
}

function micButton(scale: number, listening: boolean): ViewStyle {
  return {
    width: 50 * scale,
    height: 50 * scale,
    borderRadius: 18 * scale,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: listening ? '#986B49' : 'rgba(201, 155, 112, 0.16)',
    borderWidth: 1,
    borderColor: listening ? '#986B49' : 'rgba(201, 155, 112, 0.5)',
  };
}
