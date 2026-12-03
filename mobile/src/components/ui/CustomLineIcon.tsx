import React from 'react';
import Svg, { Path } from 'react-native-svg';
import type { StyleProp, TextStyle } from 'react-native';
import { suppliedIconPaths } from './suppliedIconPaths';

// Original 24-unit drawings: transparent canvas, rounded joins, 2-unit strokes.
// Keep these semantic names shared by category tiles, forms, and request cards.
const originalPaths = {
  window: ['M4 3h16v18H4Z', 'M12 3v18M4 12h16', 'm7 6 2 2m6 7 2 2'],
  'local-laundry-service': ['M5 3h14v18H5Z', 'M5 7h14M8 5h.01M11 5h.01', 'M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M8 14c2-2 3 2 8 0'],
  carpenter: ['m3 15 12-9 4 5-12 9Z', 'm15 6 2-3 4 2v6l-2 1', 'm7 17 1 2m2-4 1 2m2-4 1 2'],
  videocam: ['m4 7 11-3 5 6-11 3Z', 'm9 13 3 4m-6 4h6v-4h5', 'm3 7-1 4 5 4', 'm18 14 3 1'],
  'cleaning-services': ['M12 3v10', 'M9 13h6l3 8H6Z', 'M10 17v4m4-4v4'],
  foundation: ['M3 10h18v11H3Z', 'M3 15h18M9 10v5m6 0v6', 'M5 6h14M8 6V3h8v3'],
  'format-paint': ['M4 3h13v6H4Z', 'M17 5h3v7h-8v3', 'M10 15h4v6h-4Z'],
  lock: ['M5 10h14v11H5Z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 14v3'],
  bolt: ['m13 2-8 12h6l-1 8 9-13h-7Z'],
  plumbing: ['M3 5h7v6h4V5h7', 'M3 9h3v6h12V9h3', 'M2 3v8m20-8v8', 'M11 17s-2 2-2 3a2 2 0 0 0 4 0c0-1-2-3-2-3Z'],
  'ac-unit': ['M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7', 'm9 4 3 3 3-3m-6 16 3-3 3 3', 'm4 10 4-1-1-4m10 14-1-4 4-1', 'm4 14 4 1-1 4m10-14-1 4 4 1'],
  'laptop-mac': ['M5 4h14v12H5Z', 'm5 16-3 4h20l-3-4', 'M10 18h4'],
  'directions-car': ['m5 9 2-5h10l2 5', 'M3 10h18v8H3Z', 'M5 18v3m14-3v3M6 13h2m8 0h2'],
  yard: ['M12 21V11', 'M12 14C4 14 3 8 4 4c5 0 8 3 8 10Z', 'M12 17c0-7 3-10 8-10 0 6-3 10-8 10Z'],
  roofing: ['m2 11 10-8 10 8', 'M5 10v11h14V10', 'M9 21v-7h6v7'],
  'pest-control': ['M8 9h8v7a4 4 0 0 1-8 0Z', 'M9 9V7a3 3 0 0 1 6 0v2M12 10v10', 'm5 8 3 3m8 0 3-3M4 14h4m8 0h4m-15 6 3-3m8 0 3 3'],
  'home-repair-service': ['M3 8h18v13H3Z', 'M8 8V4h8v4M3 13h18', 'M10 12h4v3h-4Z'],
  'more-horiz': ['M5 12h.01M12 12h.01M19 12h.01'],
  'info-outline': ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'M12 11v6M12 7h.01'],
  'location-on': ['M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z', 'M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z'],
} as const;

const paths = { ...originalPaths, ...suppliedIconPaths };
export type CustomLineIconName = keyof typeof paths;
export function isCustomLineIcon(name: string): name is CustomLineIconName {
  return Object.prototype.hasOwnProperty.call(paths, name);
}

export default function CustomLineIcon({ name, size, color, style }: { name: CustomLineIconName; size: number; color: string; style?: StyleProp<TextStyle> }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" accessible={false} style={style}>
    {paths[name].map((d, index) => <Path key={index} d={d} />)}
  </Svg>;
}
