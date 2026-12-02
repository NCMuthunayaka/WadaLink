<<<<<<< HEAD
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import PlaceholderScreen from '@/components/common/PlaceholderScreen';
import EquipmentManagementScreen from '@/features/equipment/screens/EquipmentManagementScreen';
=======
import JobsScreen, { ProviderHomeScreen, ConversationsScreen } from '@/features/jobs/screens/JobsScreen';
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import { FleetScreen as EquipmentManagementScreen } from '@/features/equipment/screens/EquipmentFlowScreens';
>>>>>>> origin/develop
import ProfileScreen from '@/features/profile/screens/ProfileScreen';
import { tabIcon } from '@/navigation/TabIcon';
import { tabBarScreenOptions } from '@/navigation/tabBarOptions';

const Tab = createBottomTabNavigator();

export default function ProviderTabs() {
  return (
    <Tab.Navigator screenOptions={tabBarScreenOptions}>
      <Tab.Screen name="Home" options={{ tabBarIcon: tabIcon('home') }}>
<<<<<<< HEAD
        {() => <PlaceholderScreen title="Home" icon="home" />}
      </Tab.Screen>

      <Tab.Screen name="Jobs" options={{ tabBarIcon: tabIcon('work') }}>
        {() => <PlaceholderScreen title="Jobs" icon="work" />}
=======
        {() => <ProviderHomeScreen/>}
      </Tab.Screen>

      <Tab.Screen name="Jobs" options={{ tabBarIcon: tabIcon('work') }}>
        {() => <JobsScreen/>}
>>>>>>> origin/develop
      </Tab.Screen>

      <Tab.Screen
        name="Equipment"
        component={EquipmentManagementScreen}
        options={{ tabBarIcon: tabIcon('handyman') }}
      />

      <Tab.Screen name="Messages" options={{ tabBarIcon: tabIcon('chat-bubble-outline') }}>
<<<<<<< HEAD
        {() => <PlaceholderScreen title="Messages" icon="chat-bubble-outline" />}
=======
        {() => <ConversationsScreen/>}
>>>>>>> origin/develop
      </Tab.Screen>

      <Tab.Screen name="Profile" component={ProfileScreen} options={{ tabBarIcon: tabIcon('account-circle') }} />
    </Tab.Navigator>
  );
<<<<<<< HEAD
}
=======
}
>>>>>>> origin/develop
