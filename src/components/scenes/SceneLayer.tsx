import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated, {
  type AnimatedStyle,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { type SceneFit, VIEW_BOX } from './sceneMath';
import { useLoop } from './useLoop';

/** What every window receives from SceneWindow. */
export interface WindowProps {
  progress: number;
  fit: SceneFit;
  moving: boolean;
}

/** A still layer that fills the window. */
export function StillLayer({ children }: { children: ReactNode }) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMidYMax slice"
    >
      {children}
    </Svg>
  );
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface SpriteProps {
  /** Position in scene units. Keep it small: the box becomes one bitmap. */
  box: Box;
  fit: SceneFit;
  style?: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>;
  children: ReactNode;
}

/** A small drawing that moves as one native view, without being redrawn. */
export function Sprite({ box, fit, style, children }: SpriteProps) {
  const place = {
    position: 'absolute' as const,
    left: fit.left + box.x * fit.scale,
    top: fit.top + box.y * fit.scale,
    width: box.width * fit.scale,
    height: box.height * fit.scale,
  };
  return (
    <Animated.View style={[place, style]}>
      <Svg
        width="100%"
        height="100%"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      >
        {children}
      </Svg>
    </Animated.View>
  );
}

/** Wider than any visible part of the scene, so two tiles always cover it. */
export const TILE_WIDTH = 400;
const TILE_X = 330;

interface ScrollingLayerProps {
  y: number;
  height: number;
  durationMs: number;
  fit: SceneFit;
  moving: boolean;
  opacity?: number;
  /** Draws one tile starting at the given x; both tiles must look the same. */
  renderTile: (x: number) => ReactNode;
}

/** Slides exactly one tile to the left, then starts over on the same picture. */
export function ScrollingLayer({
  y,
  height,
  durationMs,
  fit,
  moving,
  opacity = 1,
  renderTile,
}: ScrollingLayerProps) {
  const phase = useLoop(durationMs, moving);
  const distance = TILE_WIDTH * fit.scale;
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: -phase.get() * distance }],
  }));
  return (
    <Sprite
      box={{ x: TILE_X, y, width: TILE_WIDTH * 2, height }}
      fit={fit}
      style={[{ opacity }, slide]}
    >
      {renderTile(TILE_X)}
      {renderTile(TILE_X + TILE_WIDTH)}
    </Sprite>
  );
}
