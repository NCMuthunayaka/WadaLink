import React from 'react';
import { Image, type ImageStyle, type StyleProp } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors } from '@/constants/theme';

const BRAND_ICON = require('../../../assets/brand-icon.png');
const BRAND_LOGO = require('../../../assets/brand-logo.png');

/** WadaLink rounded-square gradient app icon. */
export default function BrandSymbol({
  size = 28,
  color: _color,
  style,
}: {
  size?: number;
  color?: string;
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={BRAND_ICON}
      style={[{ width: size, height: size, borderRadius: Math.round(size * 0.22) }, style]}
      resizeMode="contain"
      accessible={false}
    />
  );
}

/** Full horizontal WadaLink brand logo (icon mark + wordmark). */
export function BrandWordmark({
  height = 28,
  style,
}: {
  height?: number;
  style?: StyleProp<ImageStyle>;
}) {
  const width = Math.round((height * 1400) / 332);
  return (
    <Image
      source={BRAND_LOGO}
      style={[{ width, height, backgroundColor: '#FFFFFF', borderRadius: 4 }, style]}
      resizeMode="contain"
      accessibilityLabel="WadaLink"
    />
  );
}

/** Original AI search icon from 12_AI_Assets/WadaLink-AI-Search.svg. */
export function AISearchSymbol({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <G stroke={colors.secondary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={9.7} cy={11.8} r={5.9} />
        <Path d="m14 16.1 4.5 4.5" />
      </G>
      <Path fill={colors.accent} d="M19 2a4 4 0 0 0 4 4 4 4 0 0 0-4 4 4 4 0 0 0-4-4 4 4 0 0 0 4-4Z" />
    </Svg>
  );
}

/** Original AI sparkle-chat badge icon from 12_AI_Assets/WadaLink-Describe-Your-Task.svg. */
export function DescribeTaskSymbol({ size = 24, strokeColor = '#ACF4EF' }: { size?: number; strokeColor?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <G stroke={strokeColor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M13 4.8H6A3 3 0 0 0 3 7.8V14a3 3 0 0 0 3 3h1.6v3l3.6-3H18a3 3 0 0 0 3-3v-1.2" />
        <Path d="M7.5 10h6M7.5 13h4" />
      </G>
      <Path fill={colors.accent} d="M19 2a4 4 0 0 0 4 4 4 4 0 0 0-4 4 4 4 0 0 0-4-4 4 4 0 0 0 4-4Z" />
    </Svg>
  );
}
