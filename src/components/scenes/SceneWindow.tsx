import { useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import type { SceneId } from '../../audio/types';
import { useMotionAllowed } from '../../hooks/useMotionAllowed';
import { PlaceholderWindow } from './PlaceholderWindow';
import { RainWindow } from './RainWindow';
import { sceneDarkness } from './sceneMath';

interface SceneWindowProps {
  sceneId: SceneId;
  progress?: number;
  /** Ask for motion; it still stops off screen or with reduced motion. */
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Decorative: whoever renders it must name the scene for screen readers. */
export function SceneWindow({
  sceneId,
  progress = 0,
  animated = true,
  style,
}: SceneWindowProps) {
  const [height, setHeight] = useState(0);
  const motionAllowed = useMotionAllowed();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      onLayout={(event) => setHeight(Math.round(event.nativeEvent.layout.height))}
      style={[styles.window, style]}
    >
      {height === 0 ? null : sceneId === 'rain-window' ? (
        <RainWindow
          progress={progress}
          height={height}
          moving={animated && motionAllowed}
        />
      ) : (
        <PlaceholderWindow sceneId={sceneId} />
      )}
      <View style={[styles.dark, { opacity: sceneDarkness(progress) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  window: { overflow: 'hidden', backgroundColor: '#1c2644' },
  dark: { ...StyleSheet.absoluteFill, backgroundColor: '#070a14' },
});
