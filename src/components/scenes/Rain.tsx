import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { createRandom } from './sceneMath';

const FALL_MS = 2600;
/** The wind carries a drop this far sideways per tile fallen. */
const DRIFT_X = 30;
const DROPS_PER_TILE = 44;

/**
 * One tile of drops plus the same tile above it. Moving the sheet down by
 * exactly one tile lands on an identical picture, so the loop has no seam.
 * Only a native view moves; the drawing itself is never repainted.
 */
export function Rain({ height, moving }: { height: number; moving: boolean }) {
  const fall = useSharedValue(0);

  useEffect(() => {
    if (moving) {
      fall.set(0);
      fall.set(
        withRepeat(
          withTiming(1, { duration: FALL_MS, easing: Easing.linear }),
          -1
        )
      );
    } else {
      cancelAnimation(fall);
    }
    return () => cancelAnimation(fall);
  }, [fall, moving]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: (fall.get() - 1) * height },
      { translateX: -fall.get() * DRIFT_X },
    ],
  }));

  // Wide enough for any phone; the parent clips the rest.
  const width = 900;
  const random = createRandom(7);
  let path = '';
  for (let i = 0; i < DROPS_PER_TILE * 2; i++) {
    const x = random() * width;
    const y = random() * height;
    const length = 16 + random() * 14;
    const slant = (length * DRIFT_X) / height;
    for (const [dx, dy] of [
      [0, height],
      [DRIFT_X, 0],
      [2 * DRIFT_X, -height],
    ]) {
      path += `M${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}l${(-slant).toFixed(1)} ${length.toFixed(1)}`;
    }
  }

  return (
    <View pointerEvents="none" style={styles.clip}>
      <Animated.View style={[styles.sheet, { width, height: height * 2 }, sheetStyle]}>
        <Svg width={width} height={height * 2}>
          <Path
            d={path}
            stroke="#a9bbe6"
            strokeWidth={1.6}
            strokeLinecap="round"
            opacity={0.5}
          />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  sheet: { position: 'absolute', top: 0, left: -DRIFT_X },
});
