import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ConversationsScreen } from '@/features/jobs/screens/JobsScreen';
import CustomerHomeScreen from '@/features/requests/screens/CustomerHomeScreen';
import MyRequestsScreen from '@/features/requests/screens/MyRequestsScreen';
import ProfileScreen from '@/features/profile/screens/ProfileScreen';
import { EquipmentCatalogScreen } from '@/features/equipment/screens/EquipmentFlowScreens';
import { tabIcon } from '@/navigation/TabIcon';
import { tabBarScreenOptions } from '@/navigation/tabBarOptions';
import type { CustomerTabParamList } from '@/navigation/types';

const Tab = createBottomTabNavigator<CustomerTabParamList>();

export default function CustomerTabs() {
  return (
    <Tab.Navigator screenOptions={tabBarScreenOptions}>
      <Tab.Screen name="Home" component={CustomerHomeScreen} options={{ title: 'Explore', tabBarIcon: tabIcon('explore') }} />
      <Tab.Screen name="Rentals" component={EquipmentCatalogScreen} options={{ title: 'Rentals', tabBarIcon: tabIcon('rentals') }} />
      <Tab.Screen name="Jobs" component={MyRequestsScreen} options={{ title: 'Bookings', tabBarIcon: tabIcon('bookings') }} />
      <Tab.Screen name="Messages" component={ConversationsScreen} options={{ title: 'Inbox', tabBarIcon: tabIcon('inbox') }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Account', tabBarIcon: tabIcon('account') }} />
    </Tab.Navigator>
  );
}
