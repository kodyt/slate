import { View } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors as c } from './theme';

// A basketball inside a clock, over full-court markings.
export function WelcomeArt() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: '100%',
        aspectRatio: 350 / 300,
        maxWidth: 420,
        alignSelf: 'center',
        overflow: 'hidden',
        borderRadius: 32,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 350 300">
        <Defs>
          <RadialGradient id="glow" cx="50%" cy="50%" rx="65%" ry="70%">
            <Stop offset="0" stopColor="#435329" />
            <Stop offset="1" stopColor="#131912" />
          </RadialGradient>
        </Defs>
        <Rect width={350} height={300} fill="url(#glow)" />
        <G rotation={-25} origin="175,150" stroke="#52613B" fill="none" strokeWidth={1.4}>
          <Rect x={-44} y={33} width={438} height={234} />
          <Path d="M175 33V267M-44 45H-5A105 105 0 0 1 -5 255H-44M394 45H355A105 105 0 0 0 355 255H394M-44 115H45V185H-44M394 115H305V185H394" />
          <Circle cx={45} cy={150} r={27} />
          <Circle cx={305} cy={150} r={27} />
        </G>
        <Circle cx={175} cy={150} r={108} fill="#11170E" stroke="#7C9054" strokeWidth={1} />
        <Circle cx={175} cy={150} r={101} stroke="#495439" fill="none" strokeWidth={5} />
        <Path
          d="M175 49A101 101 0 1 1 74 150"
          stroke={c.accent}
          strokeWidth={5}
          fill="none"
          strokeLinecap="round"
        />
        <Circle cx={74} cy={150} r={7} fill={c.accent} stroke="#11170E" strokeWidth={2} />
        {Array.from({ length: 60 }, (_, i) => (
          <Path
            key={i}
            d={i % 5 === 0 ? 'M175 61V70' : 'M175 61V64'}
            rotation={i * 6}
            origin="175,150"
            stroke={i % 5 === 0 ? c.accent : '#667852'}
            strokeWidth={i % 5 === 0 ? 2.5 : 1.3}
            strokeLinecap="round"
          />
        ))}
        <G rotation={-30} origin="175,150">
          <Circle cx={175} cy={150} r={66} fill={c.accent} />
          <Path
            d="M175 83V217M108 150H242M134 97C170 121 170 179 134 203M216 97C180 121 180 179 216 203"
            stroke="#11170E"
            strokeWidth={4.5}
            fill="none"
          />
        </G>
      </Svg>
    </View>
  );
}
