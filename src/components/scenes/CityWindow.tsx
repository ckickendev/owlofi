import { useAnimatedStyle } from 'react-native-reanimated';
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
import {
  ScrollingLayer,
  Sprite,
  StillLayer,
  type WindowProps,
} from './SceneLayer';
import { createRandom, lightOpacity } from './sceneMath';
import { useLoop } from './useLoop';

const random = createRandom(23);

/** Left edge, top and columns of each front building, in scene units. */
const BUILDINGS = [
  { x: 352, top: 214, columns: 4 },
  { x: 424, top: 128, columns: 4 },
  { x: 500, top: 196, columns: 4 },
  { x: 574, top: 92, columns: 3 },
  { x: 632, top: 176, columns: 4 },
];
const COLUMN = 15;
const ROW = 21;

const WINDOWS = BUILDINGS.flatMap(({ x, top, columns }) =>
  Array.from({ length: columns * Math.floor((388 - top) / ROW) }, (_, i) => ({
    x: x + 9 + (i % columns) * COLUMN,
    y: top + 14 + Math.floor(i / columns) * ROW,
    lit: random() < 0.34,
    fill: random() > 0.25 ? '#f2b36b' : '#cfd6ee',
    offAt: 0.06 + random() * 0.9,
    opacity: 0.45 + random() * 0.45,
  }))
).filter((w) => w.lit);

/** City at 2 AM: a high window, slow clouds and a record on the sill. */
export function CityWindow({ progress, fit, moving }: WindowProps) {
  const pulse = useLoop(8000, moving);
  const beacon = useAnimatedStyle(() => ({
    opacity: 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(pulse.get() * Math.PI * 4)),
  }));

  return (
    <>
      <StillLayer>
        <Rect x={300} width={440} height={460} fill="#2a2140" />
        <Rect x={300} y={170} width={440} height={230} fill="#35284d" />
        <Circle cx={404} cy={84} r={30} fill="#ece8df" opacity={0.07} />
        <Path d="M412 64a21 21 0 1 0 12 30a17 17 0 0 1-12-30z" fill="#e4dfd0" />
      </StillLayer>
      <ScrollingLayer
        y={60}
        height={100}
        durationMs={240_000}
        fit={fit}
        moving={moving}
        opacity={0.55}
        renderTile={(x) => (
          <G key={x} fill="#453a62">
            <Path
              d={`M${x + 30} 112q4-18 24-15 10-18 32-8 22-8 28 11 20 0 18 12z`}
            />
            <Path
              d={`M${x + 236} 144q4-15 20-12 10-16 30-7 20-5 25 9 17 0 15 10z`}
            />
          </G>
        )}
      />
      <StillLayer>
        <Path
          d="M300 400V232h34v-32h44v54h28V176h40v44h36V150h34v76h30v-42h46v30h34v-70h36v52h44v204z"
          fill="#211a36"
        />
        {BUILDINGS.map(({ x, top, columns }) => (
          <Rect
            key={x}
            x={x}
            y={top}
            width={columns * COLUMN + 10}
            height={400 - top}
            fill="#171228"
          />
        ))}
        <Path d="M599 92V62h3v30zM446 128v-14h24v14z" fill="#171228" />
        {WINDOWS.map((w) => (
          <Rect
            key={`${w.x}-${w.y}`}
            x={w.x}
            y={w.y}
            width={7}
            height={10}
            fill={w.fill}
            opacity={lightOpacity(progress, w.offAt, w.opacity)}
          />
        ))}
        <NeonNote on={1 - progress} />
      </StillLayer>
      <Sprite
        box={{ x: 590, y: 50, width: 21, height: 21 }}
        fit={fit}
        style={beacon}
      >
        <Circle cx={600.5} cy={60.5} r={9} fill="#d9606a" opacity={0.25} />
        <Circle cx={600.5} cy={60.5} r={3} fill="#e8747c" />
      </Sprite>

      <StillLayer>
        <Defs>
          <RadialGradient id="room">
            <Stop offset="0" stopColor="#f2b36b" stopOpacity={0.4} />
            <Stop offset="1" stopColor="#f2b36b" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path
          d="M300 0h440v16H300zM300 0h52v404h-52zM688 0h52v404h-52z"
          fill="#3a2f55"
        />
        <Rect x={300} y={400} width={440} height={60} fill="#443660" />
        <Rect x={300} y={400} width={440} height={5} fill="#5b4a7c" />
        <Ellipse
          cx={630}
          cy={350}
          rx={210}
          ry={170}
          fill="url(#room)"
          opacity={1 - progress * 0.9}
        />
        <RecordPlayer on={1 - progress} />
        {/* Tumbler */}
        <Path d="M374 364h38l-4 37h-30z" fill="#cfd6ee" opacity={0.35} />
        <Path d="M376 380h34l-2 19h-30z" fill="#d98f4a" opacity={0.85} />
        <Path d="M382 376h11v10h-11z" fill="#ece8df" opacity={0.6} />
        <Owl progress={progress} />
      </StillLayer>
    </>
  );
}

/** A quaver on the wall across the street, the last bar still open. */
function NeonNote({ on }: { on: number }) {
  const note = 'M642 250v-32l20-6v32';
  return (
    <G opacity={0.12 + 0.88 * on}>
      <G fill="none" stroke="#c58f8a" strokeLinecap="round" strokeLinejoin="round">
        <Path d={note} strokeWidth={11} opacity={0.22} />
        <Path d={note} strokeWidth={3} />
      </G>
      <Ellipse cx={637} cy={251} rx={6} ry={4.5} fill="#c58f8a" />
      <Ellipse cx={657} cy={245} rx={6} ry={4.5} fill="#c58f8a" />
    </G>
  );
}

/** Seen from the front: the lid is up and shows the sleeve inside. */
function RecordPlayer({ on }: { on: number }) {
  return (
    <G>
      <Path d="M592 300h84v72h-84z" fill="#59483a" />
      <Path d="M598 306h72v62h-72z" fill="#45372c" />
      <Circle cx={634} cy={338} r={27} fill="#17130f" />
      <Circle cx={634} cy={338} r={20} fill="none" stroke="#332b26" strokeWidth={1.5} />
      <Circle cx={634} cy={338} r={15} fill="none" stroke="#332b26" strokeWidth={1.5} />
      <Circle cx={634} cy={338} r={9} fill="#c58f8a" />
      <Circle cx={634} cy={338} r={1.8} fill="#17130f" />
      <Path
        d="M664 312v18l-14 16"
        fill="none"
        stroke="#cfd6ee"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M588 372h92v29h-92z" fill="#8a5f42" />
      <Path d="M588 372h92v5h-92z" fill="#a87650" />
      <Circle cx={602} cy={389} r={5} fill="#d9c4a5" />
      <Circle cx={618} cy={389} r={5} fill="#d9c4a5" />
      <Circle cx={667} cy={389} r={3.5} fill="#f8cf8a" opacity={0.2 + 0.8 * on} />
    </G>
  );
}
