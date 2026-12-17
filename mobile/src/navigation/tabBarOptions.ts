import type { BottomTabNavigationOptions } from '@react-navigation/bottom-tabs';
import { colors, fontFamily, shadow } from '@/constants/theme';

// Shared by CustomerTabs, ProviderTabs and EquipmentOwnerTabs.
// No fixed height: React Navigation adds the bottom safe-area inset itself.
export const tabBarScreenOptions: BottomTabNavigationOptions = {
  headerShown: false,
  tabBarStyle: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingTop: 4,
    paddingHorizontal: 3,
    ...shadow.sm,
  },
  tabBarLabelStyle: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    letterSpacing: -0.2,
  },
  tabBarItemStyle: {
    minHeight: 52,
    borderRadius: 9,
    marginHorizontal: 2,
  },
  tabBarActiveBackgroundColor: '#EAF2FF',
  tabBarActiveTintColor: '#003F9E',
  tabBarInactiveTintColor: colors.textMuted,
};
