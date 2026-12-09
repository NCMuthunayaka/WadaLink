import React from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors } from '@/constants/theme';

/** Paths from the supplied assets/vectors/WadaLink-Symbol.svg. */
export default function BrandSymbol({ size = 28, color = colors.primary }: { size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
    <G stroke={color} strokeWidth={2.7} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M2.5 8.5 6.3 16a2 2 0 0 0 3.5.1l3.6-6.8" />
      <Path d="m10.6 9.3 3.6 6.8a2 2 0 0 0 3.5-.1l3.8-7.5" />
    </G>
  </Svg>;
}

/** Paths from the supplied assets/vectors/WadaLink-AI-Search.svg. */
export function AISearchSymbol({ size = 24 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
    <G stroke={colors.secondary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={9.7} cy={11.8} r={5.9} />
      <Path d="m14 16.1 4.5 4.5" />
    </G>
    <Path fill={colors.accent} d="M19 2a4 4 0 0 0 4 4 4 4 0 0 0-4 4 4 4 0 0 0-4-4 4 4 0 0 0 4-4Z" />
  </Svg>;
}
