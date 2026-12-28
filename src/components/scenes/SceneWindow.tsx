import { type ComponentType, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import type { SceneId } from '../../audio/types';
import { useMotionAllowed } from '../../hooks/useMotionAllowed';
import { CampfireWindow } from './CampfireWindow';
import { CityWindow } from './CityWindow';
import { RainWindow } from './RainWindow';
import type { WindowProps } from './SceneLayer';
import { TrainWindow } from './TrainWindow';
import { fitScene, sceneDarkness } from './sceneMath';

const WINDOWS: Readonly<
  Record<SceneId, ComponentType<WindowProps>>
> = {
  'rain-window': RainWindow,
  'last-train': TrainWindow,
  campfire: CampfireWindow,
  'city-2am': CityWindow,
};

interface SceneWindowProps {
  sceneId: SceneId;
  progress?: number;
  /** Ask for motion; it still stops off screen or with reduced motion. */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Decorative: whoever renders it must name the scene for screen readers. */
export function SceneWindow({
  sceneId,
  progress = 0,
  animated = true,
  style,
  testID,
}: SceneWindowProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const motionAllowed = useMotionAllowed();
  const moving = animated && motionAllowed;
  const Art = WINDOWS[sceneId];
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize({ width: Math.round(width), height: Math.round(height) });
      }}
      style={[styles.window, style]}
    >
      {size.height === 0 ? null : (
        <Art
          progress={progress}
          fit={fitScene(size.width, size.height)}
          moving={moving}
        />
      )}
      <View style={[styles.dark, { opacity: sceneDarkness(progress) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden', backgroundColor: '#1c2644' },
  dark: { ...StyleSheet.absoluteFill, backgroundColor: '#070a14' },
});
