import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { http } from '@/services/api/client';

const tokenKey = 'wedalink.push.token';

export async function enablePush() {
  if (Platform.OS === 'web') throw new Error('Push notifications require the mobile app.');
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('Push notifications are not configured for this build.');
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'Account updates', importance: AndroidImportance.DEFAULT });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Notification permission was not granted.');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await http.put('/notifications/devices', { token });
  await SecureStore.setItemAsync(tokenKey, token);
}

export async function disablePush() {
  if (Platform.OS === 'web') return;
  const token = await SecureStore.getItemAsync(tokenKey);
  if (token) {
    await http.delete('/notifications/devices', { data: { token } });
    await SecureStore.deleteItemAsync(tokenKey);
  }
}
