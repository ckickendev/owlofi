import { StyleSheet } from 'react-native';
import Svg, {
  Defs,
  Ellipse,
  G,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { Owl } from './Owl';
import { Rain } from './Rain';
import { createRandom } from './sceneMath';

/** The middle pane of the web demo, which is already a portrait window. */
const VIEW_BOX = '340 0 360 460';

const random = createRandom(7);
const LIGHTS = Array.from({ length: 70 }, () => ({
  x: 20 + Math.floor(random() * 62) * 16,
  y: 206 + Math.floor(random() * 7) * 17,
  fill: random() > 0.3 ? '#f2b36b' : '#cfd6ee',
  offAt: 0.08 + random() * 0.95,
  opacity: 0.35 + random() * 0.5,
})).filter((light) => light.x > 346 && light.x < 694);

interface Props {
  progress: number;
  height: number;
  moving: boolean;
}

export function RainWindow({ progress, height, moving }: Props) {
  const shade =
    progress > 0.75 ? '#6a5238' : progress > 0.4 ? '#b98850' : '#f2b36b';
  return (
    <>
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox={VIEW_BOX}
        preserveAspectRatio="xMidYMax slice"
      >
        <Rect width={1040} height={460} fill="#1c2644" />
        <Path
          d="M0 250h70v-60h84v40h60v-90h70v120h66v-50h92v30h70v-110h64v90h78v-50h80v70h64v-96h84v66h70v-40h88v230H0z"
          fill="#141c36"
        />
        {LIGHTS.map((light) => (
          <Rect
            key={`${light.x}-${light.y}-${light.offAt}`}
            x={light.x}
            y={light.y}
            width={6}
            height={8}
            fill={light.fill}
            opacity={progress > light.offAt ? 0.04 : light.opacity}
          />
        ))}
        <Path
          d="M0 330h120v-40h90v60h130v-50h80v30h190v-46h90v60h110v-40h110v30h120v100H0z"
          fill="#0f162b"
        />
      </Svg>
      <Rain height={height} moving={moving} />
      <Svg
        style={StyleSheet.absoluteFill}
        viewBox={VIEW_BOX}
        preserveAspectRatio="xMidYMax slice"
      >
        <Defs>
          <RadialGradient id="glow">
            <Stop offset="0" stopColor="#f2b36b" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#f2b36b" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path
          d="M340 0h360v16H340zM340 0h12v404h-12zM688 0h12v404h-12z"
          fill="#2a3352"
        />
        <Rect y={400} width={1040} height={60} fill="#262f4d" />
        <Rect y={400} width={1040} height={5} fill="#3a4569" />
        <Ellipse
          cx={640}
          cy={318}
          rx={250}
          ry={190}
          fill="url(#glow)"
          opacity={1 - progress * 0.9}
        />
        <Path d="M637 330h6v66h-6zM616 394h48v7h-48z" fill="#59483a" />
        <Path d="M618 282h44l16 52h-76z" fill={shade} />
        <G>
          <Path
            d="M376 366h42v24a11 11 0 0 1-11 11h-20a11 11 0 0 1-11-11z"
            fill="#93a9dd"
          />
          <Path
            d="M418 372h6a8 8 0 0 1 0 18h-6"
            fill="none"
            stroke="#93a9dd"
            strokeWidth={5}
          />
        </G>
        <Owl progress={progress} />
      </Svg>
    </>
  );
}
