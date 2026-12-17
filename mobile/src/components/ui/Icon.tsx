import React from 'react';
import { type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import CustomLineIcon, { isCustomLineIcon } from './CustomLineIcon';
import V2SvgIcon from './V2SvgIcon';
import {
  V2_FUNCTIONAL_ICONS,
  V2_SERVICE_ICONS,
  type V2FunctionalIconName,
  type V2ServiceIconName,
} from './v2Icons';

export type MaterialIconName = React.ComponentProps<typeof MaterialIcons>['name'];
export type IconName = MaterialIconName | V2FunctionalIconName | V2ServiceIconName;

const MATERIAL_TO_V2: Partial<Record<MaterialIconName, V2FunctionalIconName>> = {
  search: 'search',
  'auto-awesome': 'ai-analysis',
  verified: 'verified',
  'verified-user': 'verified',
  'location-on': 'location',
  'my-location': 'gps',
  'request-quote': 'quotation',
  event: 'calendar',
  'calendar-today': 'calendar',
  schedule: 'arrival-time',
  'photo-camera': 'camera',
  'camera-alt': 'camera',
  'add-a-photo': 'add-photo',
  tune: 'filters',
  'filter-list': 'filters',
  notifications: 'notification',
  'notifications-none': 'notification',
  'notifications-active': 'notification',
  star: 'review',
  'rate-review': 'review',
  build: 'maintenance',
  handyman: 'equipment-reservations',
  work: 'service-request',
  'home-repair-service': 'service-request',
  insights: 'insights',
  payments: 'cost',
  'attach-money': 'cost',
  settings: 'settings',
  'info-outline': 'information',
  info: 'information',
  add: 'add',
  'add-circle-outline': 'add',
  'arrow-back': 'back',
  'arrow-forward': 'forward',
  close: 'close',
  check: 'check',
  'check-circle': 'check',
  edit: 'edit',
  delete: 'delete',
  sort: 'sort',
  refresh: 'refresh',
  'cloud-upload': 'upload',
  phone: 'phone',
  'mail-outline': 'email',
  logout: 'logout',
  visibility: 'eye',
  'visibility-off': 'eye-off',
  send: 'send',
  map: 'map',
  shield: 'safety',
  security: 'safety',
  'play-arrow': 'play',
  pause: 'pause',
  'pause-circle-outline': 'pause',
  warning: 'warning',
  'warning-amber': 'warning',
  'error-outline': 'error',
  error: 'error',
  'hourglass-empty': 'pending',
  'hourglass-top': 'pending',
  'wifi-off': 'offline',
  'lock-outline': 'lockbox',
  lock: 'lockbox',
  'attach-file': 'attachment',
  'expand-more': 'chevron-down',
  'chevron-right': 'chevron-right',
  'more-horiz': 'more',
  cancel: 'cancelled',
};

function isV2ServiceIcon(name: string): name is V2ServiceIconName {
  return Object.prototype.hasOwnProperty.call(V2_SERVICE_ICONS, name);
}

function isV2FunctionalIcon(name: string): name is V2FunctionalIconName {
  return Object.prototype.hasOwnProperty.call(V2_FUNCTIONAL_ICONS, name);
}

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  monochrome?: boolean;
  style?: StyleProp<TextStyle | ViewStyle>;
}

const LIGHT_MONOCHROME_COLORS = new Set([
  '#FFFFFF',
  '#FFF',
  'white',
  colors.onPrimary,
  colors.textInverse,
  '#ACF4EF',
  '#BDF4EA',
]);

export default function Icon({
  name,
  size = 20,
  color = colors.textPrimary,
  monochrome,
  style,
}: IconProps) {
  const forceMono =
    monochrome ?? (typeof color === 'string' && LIGHT_MONOCHROME_COLORS.has(color));

  if (isV2ServiceIcon(name)) {
    return (
      <V2SvgIcon
        spec={V2_SERVICE_ICONS[name]}
        size={size}
        monochromeColor={forceMono ? color : undefined}
        style={style as StyleProp<ViewStyle>}
      />
    );
  }

  const functionalKey = isV2FunctionalIcon(name)
    ? name
    : MATERIAL_TO_V2[name as MaterialIconName];

  if (functionalKey) {
    return (
      <V2SvgIcon
        spec={V2_FUNCTIONAL_ICONS[functionalKey]}
        size={size}
        monochromeColor={forceMono ? color : undefined}
        style={style as StyleProp<ViewStyle>}
      />
    );
  }

  if (isCustomLineIcon(name)) {
    return <CustomLineIcon name={name} size={size} color={color} style={style as StyleProp<TextStyle>} />;
  }

  return (
    <MaterialIcons
      name={name as MaterialIconName}
      size={size}
      color={color}
      style={style as StyleProp<TextStyle>}
    />
  );
}
