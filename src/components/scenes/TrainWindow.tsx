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
  StillLayer,
  TILE_WIDTH,
  type WindowProps,
} from './SceneLayer';
import { lightOpacity } from './sceneMath';

const STARS = [
  [378, 60, 1.4],
  [412, 112, 1],
  [446, 48, 1.2],
  [488, 92, 1],
  [530, 54, 1.4],
  [560, 128, 1],
  [668, 150, 1.2],
  [392, 168, 1],
] as const;

/** x, y inside the tile, and the moment of the Drift when the light goes out. */
const FARM_LIGHTS = [
  [58, 306, 0.35],
  [66, 306, 0.5],
  [206, 312, 0.7],
  [318, 309, 0.25],
  [326, 309, 0.85],
] as const;

/** Last Train: an empty carriage at night, seen from the seat. */
export function TrainWindow({ progress, fit, moving }: WindowProps) {
  return (
    <>
      <StillLayer>
        <Rect x={300} width={440} height={460} fill="#1d2840" />
        <Rect x={300} y={190} width={440} height={130} fill="#26324d" />
        {STARS.map(([x, y, r]) => (
          <Circle key={x} cx={x} cy={y} r={r} fill="#ece8df" opacity={0.7} />
        ))}
        <Circle cx={622} cy={92} r={34} fill="#ece8df" opacity={0.08} />
        <Circle cx={622} cy={92} r={22} fill="#e4dfd0" />
        <Circle cx={615} cy={87} r={4} fill="#cfc9b8" />
        <Circle cx={629} cy={98} r={3} fill="#cfc9b8" />
      </StillLayer>

      <ScrollingLayer
        y={190}
        height={150}
        durationMs={180_000}
        fit={fit}
        moving={moving}
        renderTile={(x) => (
          <Path
            key={x}
            d={`M${x} 262c40-8 62-52 104-46s52 40 92 30 58-44 100-36 62 54 104 52v90h-400z`}
            fill="#182238"
          />
        )}
      />
      <ScrollingLayer
        y={250}
        height={152}
        durationMs={60_000}
        fit={fit}
        moving={moving}
        renderTile={(x) => (
          <G key={x}>
            <Path
              d={`M${x} 318c50-12 90-16 140-8s80 14 130 4 90-10 130 4v84h-400z`}
              fill="#111a2c"
            />
            <Path
              d={`M${x + 46} 314v-14l16-12 16 12v14zM${x + 192} 318v-14l16-12 16 12v14zM${x + 306} 316v-13l16-11 16 11v13z`}
              fill="#0c1424"
            />
            <Path
              d={`M${x + 120} 314l12-36 12 36zM${x + 138} 314l10-28 10 28zM${x + 232} 316l13-42 13 42zM${x + 372} 318l11-34 11 34z`}
              fill="#0c1424"
            />
            {FARM_LIGHTS.map(([lx, ly, offAt]) => (
              <Rect
                key={lx}
                x={x + lx}
                y={ly - 6}
                width={4}
                height={5}
                fill="#f2b36b"
                opacity={lightOpacity(progress, offAt, 0.85)}
              />
            ))}
            {[0, TILE_WIDTH / 2].map((offset) => (
              <Path
                key={offset}
                d={`M${x + offset + 98} 400V262h4v138zM${x + offset + 86} 270h28v3h-28z`}
                fill="#0a101d"
              />
            ))}
            <Rect x={x} y={372} width={TILE_WIDTH} height={30} fill="#0a101d" />
          </G>
        )}
      />

      <StillLayer>
        <Defs>
          <RadialGradient id="carriage">
            <Stop offset="0" stopColor="#f2b36b" stopOpacity={0.42} />
            <Stop offset="1" stopColor="#f2b36b" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        {/* Carriage wall with a rounded window cut out of it. */}
        <Path
          fillRule="evenodd"
          d="M300 0h440v460H300zM380 20q-24 0-24 24v332q0 24 24 24h280q24 0 24-24V44q0-24-24-24z"
          fill="#3b3440"
        />
        <Path
          d="M380 20q-24 0-24 24v332q0 24 24 24h280q24 0 24-24V44q0-24-24-24z"
          fill="none"
          stroke="#55495a"
          strokeWidth={4}
        />
        {/* Folding table */}
        <Rect x={300} y={400} width={440} height={60} fill="#6d4247" />
        <Rect x={300} y={400} width={440} height={6} fill="#8a585c" />
        <Ellipse
          cx={640}
          cy={300}
          rx={210}
          ry={190}
          fill="url(#carriage)"
          opacity={1 - progress * 0.9}
        />
        <Guitar />
        {/* Paper cup and a ticket */}
        <Path d="M380 362h34l-5 39h-24z" fill="#d9d2c4" />
        <Path d="M377 356h40v7h-40z" fill="#93a9dd" />
        <Path d="M382 374h30l-2 14h-26z" fill="#93a9dd" />
        <Path d="M592 414h52v22h-52z" fill="#d9c4a5" transform="rotate(-5 618 425)" />
        <Path
          d="M600 421h24M600 428h16"
          stroke="#8a7361"
          strokeWidth={2.5}
          transform="rotate(-5 618 425)"
        />
        <Owl progress={progress} />
      </StillLayer>
    </>
  );
}

/** Leans in the corner of the window, body on the table. */
function Guitar() {
  return (
    <G transform="rotate(7 632 400)">
      <Path d="M627 214h10v104h-10z" fill="#59402f" />
      <Path d="M624 188h16l-2 28h-12z" fill="#45311f" />
      <Path
        d="M621 194h-5M621 204h-5M643 194h5M643 204h5"
        stroke="#d9c4a5"
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M632 300c20 0 27 12 24 27-2 10 2 15 8 25 11 21-2 49-32 49s-43-28-32-49c6-10 10-15 8-25-3-15 4-27 24-27z"
        fill="#c07c43"
      />
      <Circle cx={632} cy={342} r={11} fill="#45311f" />
      <Path d="M620 376h24v5h-24z" fill="#45311f" />
      <Path
        d="M629.500 200v176M632 200v176M634.500 200v176"
        stroke="#ece8df"
        strokeWidth={0.8}
        opacity={0.6}
      />
    </G>
  );
}
