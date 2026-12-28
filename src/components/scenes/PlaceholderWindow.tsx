import { StyleSheet } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { SceneId } from '../../audio/types';

/** Simple stand-ins from the web demo. Sprint 5 replaces them with full art. */
export function PlaceholderWindow({
  sceneId,
}: {
  sceneId: Exclude<SceneId, 'rain-window'>;
}) {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      viewBox="0 0 240 280"
      preserveAspectRatio="xMidYMax slice"
    >
      {sceneId === 'last-train' ? <Train /> : null}
      {sceneId === 'campfire' ? <Fire /> : null}
      {sceneId === 'city-2am' ? <City /> : null}
    </Svg>
  );
}

function Train() {
  return (
    <G>
      <Rect width={240} height={280} fill="#202a3d" />
      <Circle cx={176} cy={70} r={22} fill="#ece8df" />
      <Path d="M0 176l54-46 44 36 52-62 90 72v104H0z" fill="#16202f" />
      <Path
        d="M0 206h240"
        stroke="#93a9dd"
        strokeWidth={2}
        strokeDasharray="34 22"
        opacity={0.7}
      />
      <Path
        d="M0 190h240"
        stroke="#f2b36b"
        strokeWidth={3}
        strokeDasharray="6 62"
      />
      <Path
        d="M0 0h240v18H0zM0 236h240v44H0zM0 0h18v280H0zM222 0h18v280h-18z"
        fill="#3b3440"
      />
      <Path
        d="M34 280v-26q0-10 10-10h62q10 0 10 10v26zM126 280v-26q0-10 10-10h62q10 0 10 10v26z"
        fill="#6d4247"
      />
    </G>
  );
}

function Fire() {
  return (
    <G>
      <Rect width={240} height={280} fill="#13211f" />
      <G fill="#ece8df">
        <Circle cx={50} cy={40} r={2} />
        <Circle cx={120} cy={26} r={2} />
        <Circle cx={188} cy={52} r={2} />
        <Circle cx={154} cy={84} r={1.5} />
        <Circle cx={84} cy={78} r={1.5} />
      </G>
      <Path
        d="M0 210l30-110 30 110zM44 214l26-84 26 84zM150 214l28-96 28 96zM192 210l26-120 26 120z"
        fill="#0c1716"
      />
      <Path d="M0 206h240v74H0z" fill="#1b2a24" />
      <Path
        d="M120 146c26 30 34 46 28 66-4 14-16 20-28 20s-24-6-28-20c-6-20 14-28 28-66z"
        fill="#e8843f"
      />
      <Path
        d="M120 184c12 16 16 24 12 34-3 7-7 10-12 10s-10-3-12-10c-3-10 6-16 12-34z"
        fill="#f8cf8a"
      />
      <Path
        d="M82 238l76-14M82 224l76 14"
        stroke="#59483a"
        strokeWidth={9}
        strokeLinecap="round"
      />
    </G>
  );
}

function City() {
  return (
    <G>
      <Rect width={240} height={280} fill="#2a2140" />
      <Path d="M0 280V120h44V70h52v80h30V44h56v90h58v146z" fill="#171228" />
      <Path
        d="M56 86h8v10h-8zM76 110h8v10h-8zM138 62h8v10h-8zM160 62h8v10h-8zM138 96h8v10h-8zM12 140h8v10h-8zM202 156h8v10h-8zM160 130h8v10h-8z"
        fill="#f2b36b"
      />
      <Path d="M0 250h240v30H0z" fill="#0f0c1c" />
      <Path
        d="M190 250v-74q0-14-16-14"
        fill="none"
        stroke="#5b5070"
        strokeWidth={5}
      />
      <Circle cx={170} cy={166} r={8} fill="#f8cf8a" />
      <Path d="M170 172l-34 78h70z" fill="#f2b36b" opacity={0.22} />
    </G>
  );
}
