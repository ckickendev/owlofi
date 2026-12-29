import { useState } from 'react';
import {
  type GestureResponderEvent,
  type LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSize, radius, spacing, touchTargetMin } from '../theme';

interface LevelSliderProps {
  label: string;
  value: number;
  hint?: string;
  onChange: (nextValue: number) => void;
}

export function LevelSlider({ label, value, hint, onChange }: LevelSliderProps) {
  const [trackWidth, setTrackWidth] = useState(1);

  const handleTouch = (event: GestureResponderEvent) => {
    const ratio = Math.max(
      0,
      Math.min(1, event.nativeEvent.locationX / Math.max(1, trackWidth))
    );
    onChange(ratio);
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    setTrackWidth(Math.max(1, event.nativeEvent.layout.width));
  };

  const clamped = Math.max(0, Math.min(1, value));
  const percent = Math.round(clamped * 100);
  const thumbLeft = Math.max(
    0,
    Math.min(trackWidth - 20, clamped * trackWidth - 10)
  );

  return (
    <View style={styles.container}>
      {/* The slider itself says all of this, so a screen reader reads it once. */}
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.texts}
      >
        <View style={styles.header}>
          <Text style={styles.label}>{label}</Text>
          <Text style={styles.percent}>{percent}%</Text>
        </View>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const step = event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1;
          onChange(Math.max(0, Math.min(1, clamped + step)));
        }}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={styles.touchArea}
        onLayout={handleLayout}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={handleTouch}
        onResponderMove={handleTouch}
      >
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <View pointerEvents="none" style={[styles.thumb, { left: thumbLeft }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: spacing.xs,
  },
  texts: { gap: spacing.xs },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
    alignItems: 'center',
  },
  label: {
    color: colors.text,
    fontSize: fontSize.body,
  },
  hint: { color: colors.soft, fontSize: fontSize.body },
  percent: {
    color: colors.soft,
    fontSize: fontSize.body,
    fontVariant: ['tabular-nums'],
  },
  touchArea: {
    minHeight: touchTargetMin,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: colors.lamp,
  },
  thumb: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
    borderWidth: 2,
    borderColor: colors.lamp,
  },
});
