import { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { eyelidClosed } from './sceneMath';

/** The mascot, drawn in the coordinates of docs/web-demo.html. */
export function Owl({ progress }: { progress: number }) {
  const lidY = 228 + 39 * eyelidClosed(progress);
  return (
    <G>
      <Defs>
        <ClipPath id="eyeL">
          <Circle cx={476} cy={286} r={19} />
        </ClipPath>
        <ClipPath id="eyeR">
          <Circle cx={524} cy={286} r={19} />
        </ClipPath>
      </Defs>
      <Path d="M446 246l26 12h56l26-12-4 34H450z" fill="#6f5b4c" />
      <Ellipse cx={500} cy={332} rx={62} ry={72} fill="#6f5b4c" />
      <Ellipse cx={500} cy={354} rx={38} ry={46} fill="#a58d76" />
      <Path
        d="M478 344q6 7 12 0M500 344q6 7 12 0M489 360q6 7 12 0M478 376q6 7 12 0M500 376q6 7 12 0"
        fill="none"
        stroke="#7d6756"
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M440 318q-12 42 14 70q8-34-2-74zM560 318q12 42-14 70q-8-34 2-74z"
        fill="#57463a"
      />
      <Circle cx={476} cy={286} r={27} fill="#d9c4a5" />
      <Circle cx={524} cy={286} r={27} fill="#d9c4a5" />
      <Circle cx={476} cy={286} r={19} fill="#f2b36b" />
      <Circle cx={524} cy={286} r={19} fill="#f2b36b" />
      <Circle cx={477} cy={286} r={11} fill="#17130f" />
      <Circle cx={523} cy={286} r={11} fill="#17130f" />
      <Circle cx={481} cy={281} r={3.5} fill="#fff" />
      <Circle cx={527} cy={281} r={3.5} fill="#fff" />
      <G clipPath="url(#eyeL)">
        <Rect x={456} y={lidY} width={40} height={39} fill="#8a7361" />
      </G>
      <G clipPath="url(#eyeR)">
        <Rect x={504} y={lidY} width={40} height={39} fill="#8a7361" />
      </G>
      <Path d="M493 299h14l-7 14z" fill="#e8a04e" />
      <Path
        d="M440 288C440 208 560 208 560 288"
        fill="none"
        stroke="#93a9dd"
        strokeWidth={9}
      />
      <Rect x={430} y={272} width={19} height={42} rx={9} fill="#93a9dd" />
      <Rect x={551} y={272} width={19} height={42} rx={9} fill="#93a9dd" />
      <Path
        d="M478 402v-7M486 402v-7M514 402v-7M522 402v-7"
        stroke="#e8a04e"
        strokeWidth={5}
        strokeLinecap="round"
      />
    </G>
  );
}
