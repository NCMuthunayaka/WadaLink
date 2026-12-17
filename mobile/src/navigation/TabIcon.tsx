import React from 'react';
import { StyleSheet, View } from 'react-native';
import V2SvgIcon from '@/components/ui/V2SvgIcon';
import { V2_NAV_ICONS } from '@/components/ui/v2Icons';
import { radius } from '@/constants/theme';

export type NavTabKey =
  | 'explore'
  | 'rentals'
  | 'bookings'
  | 'inbox'
  | 'account'
  | 'home'
  | 'jobs'
  | 'equipment'
  | 'messages'
  | 'profile';

interface TabIconProps {
  tab: NavTabKey;
  focused: boolean;
  badgeCount?: number;
}

export default function TabIcon({ tab, focused, badgeCount = 0 }: TabIconProps) {
  const iconKey = `${tab}-${focused ? 'active' : 'inactive'}` as keyof typeof V2_NAV_ICONS;
  return (
    <View style={styles.wrap}>
      <V2SvgIcon spec={V2_NAV_ICONS[iconKey]} size={22} />
      {badgeCount > 0 ? <View style={styles.dot} /> : null}
    </View>
  );
}

/** Use as `options={{ tabBarIcon: tabIcon('explore') }}`. */
export const tabIcon =
  (tab: NavTabKey) =>
  function NamedTabIcon({ focused }: { focused: boolean; color: string }) {
    return <TabIcon tab={tab} focused={focused} />;
  };

const styles = StyleSheet.create({
  wrap: {
    width: 32,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  dot: {
    position: 'absolute',
    right: 2,
    top: 1,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#004AC6',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});
