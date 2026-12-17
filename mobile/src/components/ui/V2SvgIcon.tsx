import React from 'react';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import type { StyleProp, ViewStyle } from 'react-native';
import type { SvgNode, SvgSpec } from './v2Icons';

interface V2SvgIconProps {
  spec: SvgSpec;
  size?: number;
  width?: number;
  height?: number;
  /** When set (e.g. white on a primary blue button), recolors strokes and tints fills for contrast. */
  monochromeColor?: string;
  style?: StyleProp<ViewStyle>;
}

const LIGHT_FILLS = new Set([
  '#DBE1FF',
  '#BFCFFF',
  '#E7EFF5',
  '#EEF4FF',
  '#CCFBF1',
  '#99EFE5',
  '#DCFCE7',
  '#FEF3C7',
  '#FEE2E2',
  '#CFFAFE',
  '#FFFFFF',
]);

function resolvePaint(
  raw: string | undefined,
  kind: 'fill' | 'stroke',
  monochromeColor?: string,
): { color: string | undefined; opacityOverride?: number } {
  if (!raw || raw === 'none') return { color: raw };
  if (!monochromeColor) return { color: raw };
  if (kind === 'fill' && LIGHT_FILLS.has(raw.toUpperCase())) {
    return { color: monochromeColor, opacityOverride: 0.22 };
  }
  return { color: monochromeColor };
}

function renderNode(node: SvgNode, key: string, monochromeColor?: string): React.ReactNode {
  if (node.tag === 'g') {
    return (
      <G key={key} transform={node.transform}>
        {node.children.map((child, idx) => renderNode(child, `${key}-${idx}`, monochromeColor))}
      </G>
    );
  }

  const fill = resolvePaint(node.fill, 'fill', monochromeColor);
  const stroke = resolvePaint(node.stroke, 'stroke', monochromeColor);
  const baseOpacity = node.opacity !== undefined ? Number(node.opacity) : undefined;
  const opacity = fill.opacityOverride ?? baseOpacity;
  const strokeWidth = node['stroke-width'] !== undefined ? Number(node['stroke-width']) : undefined;
  const strokeLinecap = (node['stroke-linecap'] as 'butt' | 'round' | 'square' | undefined) ?? 'round';
  const strokeLinejoin = (node['stroke-linejoin'] as 'miter' | 'round' | 'bevel' | undefined) ?? 'round';

  if (node.tag === 'path') {
    return (
      <Path
        key={key}
        d={node.d}
        fill={fill.color ?? 'none'}
        stroke={stroke.color}
        strokeWidth={strokeWidth}
        strokeLinecap={strokeLinecap}
        strokeLinejoin={strokeLinejoin}
        opacity={opacity}
      />
    );
  }

  if (node.tag === 'rect') {
    return (
      <Rect
        key={key}
        x={node.x !== undefined ? Number(node.x) : 0}
        y={node.y !== undefined ? Number(node.y) : 0}
        width={Number(node.width)}
        height={Number(node.height)}
        rx={node.rx !== undefined ? Number(node.rx) : undefined}
        fill={fill.color ?? 'none'}
        stroke={stroke.color}
        strokeWidth={strokeWidth}
        strokeLinecap={strokeLinecap}
        strokeLinejoin={strokeLinejoin}
        opacity={opacity}
      />
    );
  }

  return (
    <Circle
      key={key}
      cx={Number(node.cx)}
      cy={Number(node.cy)}
      r={Number(node.r)}
      fill={fill.color ?? 'none'}
      stroke={stroke.color}
      strokeWidth={strokeWidth}
      strokeLinecap={strokeLinecap}
      strokeLinejoin={strokeLinejoin}
      opacity={opacity}
    />
  );
}

export default function V2SvgIcon({
  spec,
  size = 22,
  width,
  height,
  monochromeColor,
  style,
}: V2SvgIconProps) {
  const w = width ?? size;
  const h = height ?? (width ? (width * spec.height) / spec.width : size);
  return (
    <Svg
      width={w}
      height={h}
      viewBox={spec.viewBox}
      fill="none"
      accessible={false}
      style={style}
    >
      {spec.nodes.map((node, index) => renderNode(node, String(index), monochromeColor))}
    </Svg>
  );
}
