import React from 'react';
import { Image, View, type StyleProp, type TextStyle } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { colors } from '@/constants/theme';
import CustomLineIcon, { isCustomLineIcon } from './CustomLineIcon';

export type IconName = React.ComponentProps<typeof MaterialIcons>['name'];

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

export default function Icon({ name, size = 20, color = colors.textPrimary, style }: IconProps) {
  if (isCustomLineIcon(name)) return <CustomLineIcon name={name} size={size} color={color} style={style} />;
  if (name === 'notifications' || name === 'notifications-none' || name === 'notifications-active') {
    return <View accessible={false} style={[{ width: size, height: size, overflow: 'hidden' }, style]}>
      <Image
        source={require('../../../assets/states/urgent.png')}
        accessible={false}
        resizeMode="contain"
        style={{ position: 'absolute', width: size * 1.7, height: size * 1.7, left: -size * 0.35, top: -size * 0.35 }}
      />
    </View>;
  }
  return <MaterialIcons name={name} size={size} color={color} style={style} />;
}
