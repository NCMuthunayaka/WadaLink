import React from 'react';
import { KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { BrandWordmark } from '@/components/ui/BrandSymbol';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { colors, shadow } from '@/constants/theme';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import type { RootStackParamList } from '@/navigation/types';
export default function FeaturePage({ title, children, refreshing = false, refresh, showBack = true }: React.PropsWithChildren<{
    title: string;
    refreshing?: boolean;
    refresh?: () => void;
    showBack?: boolean;
}>) {
    const nav = useNavigation<NavigationProp<RootStackParamList>>();
    const insets = useSafeAreaInsets();
    const unread = useUnreadNotifications();
    return <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><View style={[s.brandBar, { paddingTop: insets.top + 6 }]}><View style={s.brand}><BrandWordmark height={30}/></View>{title !== 'Notifications' ? <Pressable accessibilityRole="button" accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => nav.navigate('Notifications')} style={s.notifications}><Icon name="notification" size={20} color={colors.primary}/>{unread > 0 ? <View style={s.unreadDot} /> : null}</Pressable> : <View style={s.notificationsPlaceholder}/>}</View><ScreenHeader title={title} safeArea={false} onBack={showBack && nav.canGoBack() ? nav.goBack : undefined}/><ScrollView keyboardShouldPersistTaps="handled" refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh}/> : undefined} contentContainerStyle={s.page}>{children}</ScrollView></KeyboardAvoidingView>;
}
export function Notice({ text, retry }: {
    text: string;
    retry?: () => void;
}) { return <View style={s.noticeBox}><View style={s.noticeRow}><View style={s.noticeIcon}><Icon name="info-outline" size={18} color={colors.primary} /></View><Text style={s.noticeText}>{text}</Text></View>{retry && <Button size="lg" label="Try again" onPress={retry}/>}</View>; }
export const s = StyleSheet.create({
  brandBar: { minHeight: 54, paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  notifications: { width: 44, height: 44, borderRadius: 11, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow.sm },
  notificationsPlaceholder: { width: 44, height: 44 },
  unreadDot: { position: 'absolute', right: 8, top: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface },
  page: { padding: 16, gap: 16, paddingBottom: 48, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { gap: 12 },
  noticeBox: { gap: 10, padding: 12, borderRadius: 12, backgroundColor: '#EDF4FF', borderWidth: 1, borderColor: '#D3E3FB' },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  noticeIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DCEAFF' },
  noticeText: { flex: 1, color: '#23436B', lineHeight: 20 },
  hero: { backgroundColor: colors.dark, padding: 24, borderRadius: 16, gap: 12 },
  heroIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  sectionIntro: { gap: 4 },
  jobHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  jobIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  jobHeading: { flex: 1, gap: 2 },
  statusPill: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 999 },
  jobMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 4 },
  stepItem: { alignItems: 'center', gap: 6, minWidth: 72 },
  stepDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.borderLight },
  stepDotActive: { backgroundColor: colors.primary },
  image: { height: 220, width: '100%', borderRadius: 16, backgroundColor: colors.surfaceLow },
});
