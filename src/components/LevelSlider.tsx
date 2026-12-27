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
  onChange: (nextValue: number) => void;
}

export function LevelSlider({ label, value, onChange }: LevelSliderProps) {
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
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.percent}>{percent}%</Text>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max: 100, now: percent }}
        style={styles.touchArea}
        onLayout={handleLayout}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={handleTouch}
        onResponderMove={handleTouch}
      >
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${percent}%` }]} />
        </View>
        <View style={[styles.thumb, { left: thumbLeft }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: colors.text,
    fontSize: fontSize.body,
  },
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
