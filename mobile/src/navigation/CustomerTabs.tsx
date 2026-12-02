import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
<<<<<<< HEAD
import NotificationCenterScreen from '@/features/notifications/screens/NotificationCenterScreen';
=======
import { ConversationsScreen } from '@/features/jobs/screens/JobsScreen';
>>>>>>> origin/develop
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
<<<<<<< HEAD
      <Tab.Screen name="Home" component={CustomerHomeScreen} options={{ tabBarIcon: tabIcon('home') }} />
      <Tab.Screen name="Jobs" component={MyRequestsScreen} options={{ tabBarIcon: tabIcon('work') }} />
<<<<<<< HEAD
      <Tab.Screen name="Messages" component={NotificationCenterScreen} options={{ title: 'Updates', tabBarIcon: tabIcon('notifications') }} />
=======
      <Tab.Screen name="Messages" component={ConversationsScreen} options={{ title: 'Messages', tabBarIcon: tabIcon('chat-bubble-outline') }} />
>>>>>>> origin/develop
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarIcon: tabIcon('account-circle') }} />
=======
      <Tab.Screen name="Home" component={CustomerHomeScreen} options={{ title: 'Explore', tabBarIcon: tabIcon('search') }} />
      <Tab.Screen name="Rentals" component={EquipmentCatalogScreen} options={{ title: 'Rentals', tabBarIcon: tabIcon('handyman') }} />
      <Tab.Screen name="Jobs" component={MyRequestsScreen} options={{ title: 'Bookings', tabBarIcon: tabIcon('event') }} />
      <Tab.Screen name="Messages" component={ConversationsScreen} options={{ title: 'Inbox', tabBarIcon: tabIcon('chat-bubble-outline') }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Account', tabBarIcon: tabIcon('account-circle') }} />
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
    </Tab.Navigator>
  );
}
