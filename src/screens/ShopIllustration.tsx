import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../design/theme';

export function ShopIllustration() {
  return (
    <Svg width={240} height={176} viewBox="0 0 240 176" accessible={false}>
      <Circle cx={120} cy={87} r={82} fill={colors.tint} />
      <Ellipse cx={120} cy={149} rx={90} ry={7} fill={colors.line} />
      <G stroke={colors.primary} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round">
        <Path d="M24 148H216M36 69h12m-6-6v12m154 26h12m-6-6v12" />
        <Rect x={60} y={70} width={120} height={78} rx={3} fill={colors.surface} />
        <Rect x={74} y={99} width={48} height={34} rx={2} fill={colors.tint} />
        <Path d="M83 118l11-11m-4 16 12-12" />
        <Rect x={134} y={99} width={32} height={49} rx={2} fill={colors.primary} />
        <Path d="M141 121v6" stroke={colors.accent} />
        <Rect x={65} y={43} width={110} height={12} rx={5} fill={colors.primary} />
        {Array.from({ length: 6 }, (_, i) => (
          <Path key={i} d={`M${66 + i * 18} 54h18L${72 + i * 24} 77a12 12 0 0 1-24 0Z`}
            fill={i % 2 ? colors.surface : colors.accent} />
        ))}
        <Path d="M173 61s-20-19-20-32a20 20 0 1 1 40 0c0 13-20 32-20 32Z" fill={colors.accent} />
        <Circle cx={173} cy={29} r={7} fill={colors.primary} />
        <Path d="M44 131q-21-23-12-26 9-3 13 19 3-25 12-20 7 6-13 27Z" fill={colors.accent} />
        <Path d="M33 129h23l-4 19H37Z" fill={colors.surface} />
      </G>
    </Svg>
  );
}
