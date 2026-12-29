import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, fontSize, radius, spacing, touchTargetMin } from '../theme';

const ICONS = {
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  close: 'M6.4 5L12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4z',
  stop: 'M7 7h10v10H7z',
  back: 'M15.4 5.4L14 4l-8 8 8 8 1.4-1.4L8.8 12z',
  settings:
    'M4 7h9v2H4zM17 7h3v2h-3zM15 5a3 3 0 1 1 0 6a3 3 0 0 1 0-6zM4 15h3v2H4zM11 15h9v2h-9zM9 13a3 3 0 1 1 0 6a3 3 0 0 1 0-6z',
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, color }: { name: IconName; color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d={ICONS[name]} fill={color} />
    </Svg>
  );
}

interface ButtonProps {
  label: string;
  onPress: () => void;
  kind?: 'lamp' | 'moon' | 'outline';
  icon?: IconName;
  disabled?: boolean;
}

export function Button({
  label,
  onPress,
  kind = 'lamp',
  icon,
  disabled = false,
}: ButtonProps) {
  const color = kind === 'outline' ? colors.text : colors.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[kind],
        (pressed || disabled) && styles.pressed,
      ]}
    >
      {icon ? <Icon name={icon} color={color} /> : null}
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  large?: boolean;
}

/** The backing keeps the icon readable on top of any scene. */
export function IconButton({
  icon,
  label,
  onPress,
  color = colors.text,
  large = false,
}: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        large && [styles.iconButtonLarge, { borderColor: color }],
        pressed && styles.pressed,
      ]}
    >
      <Icon name={icon} color={color} />
    </Pressable>
  );
}

interface ChoiceProps<T extends number> {
  title: string;
  options: readonly T[];
  value: T;
  format: (option: T) => string;
  onChange: (option: T) => void;
  footer?: ReactNode;
}

export function Choice<T extends number>({
  title,
  options,
  value,
  format,
  onChange,
  footer,
}: ChoiceProps<T>) {
  return (
    <View style={styles.choice}>
      <Text style={styles.choiceTitle}>{title}</Text>
      <View accessibilityRole="radiogroup" style={styles.options}>
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityLabel={`${title} ${format(option)}`}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option)}
              style={[styles.option, selected && styles.optionSelected]}
            >
              <Text
                style={[styles.optionText, selected && styles.optionTextSelected]}
              >
                {format(option)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {footer}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 56,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  lamp: { backgroundColor: colors.lamp },
  moon: { backgroundColor: colors.moon },
  outline: { borderWidth: 1, borderColor: colors.line },
  pressed: { opacity: 0.65 },
  label: {
    fontSize: fontSize.subtitle,
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  iconButton: {
    width: touchTargetMin,
    height: touchTargetMin,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(13, 18, 34, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonLarge: { width: 60, height: 60, borderWidth: 1 },
  choice: { gap: spacing.sm },
  choiceTitle: { color: colors.soft, fontSize: fontSize.body },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: touchTargetMin,
    minWidth: touchTargetMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionSelected: { borderColor: colors.moon, backgroundColor: colors.line },
  optionText: { color: colors.soft, fontSize: fontSize.body },
  optionTextSelected: { color: colors.text, fontWeight: '600' },
});
