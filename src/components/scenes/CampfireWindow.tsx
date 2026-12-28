import { StyleSheet } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import {
  Circle,
  Defs,
  Ellipse,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Owl } from './Owl';
import { Sprite, StillLayer, type WindowProps } from './SceneLayer';
import { type SceneFit, createRandom } from './sceneMath';
import { useLoop } from './useLoop';

const FLICKER_MS = 9000;
const EMBER_MS = 14_000;

const random = createRandom(11);
const STARS = Array.from({ length: 34 }, () => ({
  x: 350 + random() * 340,
  y: 24 + random() * 190,
  r: 0.7 + random() * 1.1,
  opacity: 0.35 + random() * 0.55,
}));
const EMBERS = [
  { x: 622, delay: 0, sway: 9 },
  { x: 640, delay: 0.37, sway: -7 },
  { x: 631, delay: 0.7, sway: 6 },
];

/** Campfire: the mouth of a tent, pines, stars and a fire burning low. */
export function CampfireWindow({ progress, fit, moving }: WindowProps) {
  const flicker = useLoop(FLICKER_MS, moving);
  const rise = useLoop(EMBER_MS, moving);
  // The fire sinks to embers but is never quite out.
  const size = 1 - progress * 0.68;

  // Whole numbers of waves per lap, so the loop has no visible start.
  const outer = useAnimatedStyle(() => {
    const a = flicker.get() * Math.PI * 2;
    return {
      transform: [
        { scaleX: size * (1 + 0.03 * Math.sin(a * 5)) },
        { scaleY: size * (1 + 0.05 * Math.sin(a * 4) + 0.03 * Math.sin(a * 7)) },
      ],
    };
  });
  const inner = useAnimatedStyle(() => {
    const a = flicker.get() * Math.PI * 2;
    return {
      transform: [
        { scaleX: size * (1 + 0.05 * Math.sin(a * 6 + 1)) },
        { scaleY: size * (1 + 0.08 * Math.sin(a * 5 + 2)) },
      ],
    };
  });

  return (
    <>
      <StillLayer>
        <Defs>
          <RadialGradient id="fireglow">
            <Stop offset="0" stopColor="#e8843f" stopOpacity={0.6} />
            <Stop offset="1" stopColor="#e8843f" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={300} width={440} height={460} fill="#13211f" />
        <Rect x={300} y={200} width={440} height={130} fill="#192b28" />
        {STARS.map((star) => (
          <Circle
            key={star.x}
            cx={star.x}
            cy={star.y}
            r={star.r}
            fill="#ece8df"
            opacity={star.opacity}
          />
        ))}
        <Path
          d="M300 330l24-92 22 80 22-104 26 108 20-84 24 90 22-116 26 112 22-86 24 92 22-108 24 104 24-90 22 88 24-114 26 110 22-84 24 90v60H300z"
          fill="#0f1c1a"
        />
        <Path
          d="M300 400l40-190 44 190zM372 400l22-104 24 104zM574 400l24-110 24 110zM640 400l44-206 46 206z"
          fill="#0a1413"
        />
        <Rect x={300} y={372} width={440} height={90} fill="#1b2a24" />
        <Ellipse
          cx={632}
          cy={350}
          rx={230}
          ry={200}
          fill="url(#fireglow)"
          opacity={1 - progress * 0.72}
        />
        <Ellipse cx={632} cy={403} rx={50} ry={9} fill="#0a1413" />
      </StillLayer>

      {EMBERS.map((ember) => (
        <Ember
          key={ember.x}
          {...ember}
          phase={rise}
          fit={fit}
          strength={1 - progress}
        />
      ))}
      <Sprite
        box={{ x: 588, y: 280, width: 88, height: 120 }}
        fit={fit}
        style={[styles.flame, outer]}
      >
        <Path
          d="M632 284c10 30 42 48 40 82-1 22-18 34-40 34s-39-12-40-34c-1-20 12-28 16-46 6 6 9 11 10 18 10-14 15-34 14-54z"
          fill="#e8843f"
        />
      </Sprite>
      <Sprite
        box={{ x: 604, y: 322, width: 56, height: 78 }}
        fit={fit}
        style={[styles.flame, inner]}
      >
        <Path
          d="M633 324c5 20 23 30 22 52-1 15-10 24-23 24s-23-9-23-23c0-14 9-19 12-31 4 4 5 7 6 11 5-9 7-20 6-33z"
          fill="#f8cf8a"
        />
      </Sprite>

      <StillLayer>
        {/* Firewood, coals and stones */}
        <Path
          d="M596 404l70-16M598 388l70 16"
          stroke="#59483a"
          strokeWidth={11}
          strokeLinecap="round"
        />
        <Path
          d="M612 399l12-3M634 397l14 3M625 402h10"
          stroke="#f2b36b"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <Path
          d="M584 412q2-13 14-12t12 12zM612 414q2-10 13-10t13 10zM640 414q1-12 13-12t13 12zM664 411q2-11 11-11t9 11z"
          fill="#3d4a48"
        />
        {/* The log the owl sits on */}
        <Rect x={404} y={398} width={176} height={34} rx={17} fill="#59483a" />
        <Path
          d="M424 408h70M448 418h84M520 408h34"
          stroke="#47392d"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <Ellipse cx={564} cy={415} rx={12} ry={17} fill="#a58d76" />
        <Ellipse cx={564} cy={415} rx={6} ry={9} fill="#8a7361" />
        <Path
          d="M394 424l4-16 5 16M676 436l4-14 5 14M586 442l3-11 4 11"
          fill="none"
          stroke="#2c4238"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <EnamelMug />
        <Owl progress={progress} />
        <TentFlaps />
      </StillLayer>
    </>
  );
}

function EnamelMug() {
  return (
    <G>
      <Path d="M372 398h34v26a5 5 0 0 1-5 5h-24a5 5 0 0 1-5-5z" fill="#93a9dd" />
      <Path d="M370 395h38v5h-38z" fill="#ece8df" />
      <Path
        d="M372 405h-4a7 7 0 0 0 0 15h4"
        fill="none"
        stroke="#93a9dd"
        strokeWidth={4}
      />
    </G>
  );
}

function TentFlaps() {
  return (
    <G>
      <Path d="M300 0h230C470 60 380 210 352 460h-52z" fill="#2b3a4a" />
      <Path d="M740 0H530c60 60 138 190 160 460h50z" fill="#2b3a4a" />
      <Path
        d="M530 0C470 60 380 210 352 460M530 0c60 60 138 190 160 460"
        fill="none"
        stroke="#41566b"
        strokeWidth={5}
      />
    </G>
  );
}

interface EmberProps {
  x: number;
  delay: number;
  sway: number;
  phase: SharedValue<number>;
  fit: SceneFit;
  strength: number;
}

function Ember({ x, delay, sway, phase, fit, strength }: EmberProps) {
  const { scale, left, top } = fit;
  const style = useAnimatedStyle(() => {
    const t = (phase.get() + delay) % 1;
    return {
      opacity: strength * 0.9 * Math.sin(Math.PI * t),
      transform: [
        { translateX: scale * sway * Math.sin(t * Math.PI * 3) },
        { translateY: -scale * 150 * t },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.ember,
        {
          left: left + x * scale,
          top: top + 320 * scale,
          width: 3 * scale,
          height: 3 * scale,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  flame: { transformOrigin: '50% 100%' },
  ember: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: '#f8cf8a',
  },
});
