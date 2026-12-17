import StateArtwork from '@/components/common/StateArtwork';
import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { setFilter } from '@/store/equipmentSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import { useUpdateEquipmentStatusMutation } from '@/services/api/equipment';
import { useEquipmentFleet } from '@/features/equipment/hooks/useEquipmentFleet';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import { colors, spacing } from '@/constants/theme';
import StatsRow from '../components/StatsRow';
import FilterTabs from '../components/FilterTabs';
import EquipmentCard from '../components/EquipmentCard';
import type { RootStackParamList } from '@/navigation/types';

export default function EquipmentManagementScreen() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const user = useAppSelector(selectUser);
  const [feedback, setFeedback] = useState('');
  const dispatch = useAppDispatch();
  const { items, stats, filterCounts, activeFilter, status, isRefreshing, refetch } = useEquipmentFleet();
  const [updateStatus] = useUpdateEquipmentStatusMutation();
  async function pause(id: string) {
    try { await updateStatus({ id, status: 'maintenance' }).unwrap(); setFeedback('Listing paused.'); }
    catch { setFeedback('Could not pause this listing. Please try again.'); }
  }
  if (status === 'loading') return <LoadingState label="Loading your equipment…" />;
  if (status === 'error') return <ErrorState onRetry={refetch} />;
  return <SafeAreaView style={styles.root} edges={['left', 'right']}>
    <ScreenHeader title="Your equipment" right={<Button label="Alerts" variant="ghost" icon="notifications-none" onPress={() => navigation.navigate('Notifications')} />} />
    <FlatList data={items} keyExtractor={item => item.id} refreshing={isRefreshing} onRefresh={refetch} contentContainerStyle={styles.list}
      ListHeaderComponent={<>
        <View style={styles.intro}><Text variant="headlineLg">Hello, {user?.name.split(' ')[0] ?? 'there'}</Text><Text color={colors.textSecondary}>Keep your equipment ready for the next rental.</Text>{!!feedback && <Text accessibilityLiveRegion="polite" color={colors.primary}>{feedback}</Text>}{items.some((item) => item.approvalStatus === 'pending' || item.approvalStatus === 'rejected') ? <Text color="#92400E">{items.filter((item) => item.approvalStatus === 'pending').length} pending admin approval · {items.filter((item) => item.approvalStatus === 'rejected').length} rejected</Text> : null}</View>
        <StatsRow stats={stats} />
        <View style={styles.actions}><Button label="Add equipment" icon="add" onPress={() => navigation.navigate('EquipmentForm')} /><Button label="Manage reservations" variant="outline" icon="event" onPress={() => navigation.navigate('Reservations')} /></View>
        <FilterTabs tabs={filterCounts} active={activeFilter} onSelect={filter => dispatch(setFilter(filter))} />
      </>}
      renderItem={({ item }) => <EquipmentCard item={item} onManageRental={() => navigation.navigate('Reservations')} onViewContract={id => navigation.navigate('EquipmentDetail', { equipmentId: id })} onEditListing={id => navigation.navigate('EquipmentForm', { equipmentId: id })} onPauseListing={id => void pause(id)} onBookings={() => navigation.navigate('Reservations')} onCheckIn={() => navigation.navigate('Reservations')} />}
      ListEmptyComponent={<View style={styles.empty}><StateArtwork kind="results" /><Text variant="headlineSm">No equipment here yet</Text><Text color={colors.textSecondary}>Add a listing or choose another filter.</Text></View>}
    />
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { paddingBottom: spacing.xxl },
  intro: { padding: spacing.base, gap: spacing.sm },
  actions: { paddingHorizontal: spacing.base, paddingBottom: spacing.base, gap: spacing.sm },
  empty: { padding: spacing.xxl, alignItems: 'center', gap: spacing.md },
});
