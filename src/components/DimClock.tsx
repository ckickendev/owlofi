import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatClock } from '../formatClock';
import type { DimStage } from '../hooks/useIdleDim';
import { strings } from '../strings';
import { colors, fontSize, radius, spacing } from '../theme';

interface DimClockProps {
  stage: Exclude<DimStage, 'off'>;
  canStop: boolean;
  /** With a screen reader every action is deliberate, so skip the first touch. */
  actImmediately: boolean;
  onBrighten: () => void;
  onLeave: () => void;
  onStop: () => void;
}

/** Only the time and Stop. The first touch brightens it and does nothing else. */
export function DimClock({
  stage,
  canStop,
  actImmediately,
  onBrighten,
  onLeave,
  onStop,
}: DimClockProps) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const awake = stage === 'bright' || actImmediately;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      (awake ? onLeave : onBrighten)();
      return true;
    });
    return () => sub.remove();
  }, [awake, onBrighten, onLeave]);

  const opacity = stage === 'bright' ? 0.75 : 0.22;
  return (
    <View style={styles.screen}>
      <StatusBar hidden />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${formatClock(now)}. ${strings.player.dimHint}`}
        onPress={awake ? onLeave : onBrighten}
        style={styles.fill}
      >
        <Text maxFontSizeMultiplier={1.3} style={[styles.clock, { opacity }]}>
          {formatClock(now)}
        </Text>
      </Pressable>
      {canStop ? (
        <Pressable
          accessibilityRole="button"
          onPress={awake ? onStop : onBrighten}
          style={[styles.stop, { opacity }]}
        >
          <Text style={styles.stopText}>{strings.player.stop}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000',
    paddingBottom: 72,
    alignItems: 'center',
  },
  fill: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center' },
  clock: {
    color: colors.moon,
    fontSize: 72,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
  },
  stop: {
    minHeight: 56,
    minWidth: 144,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.moon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: { color: colors.moon, fontSize: fontSize.subtitle },
});
