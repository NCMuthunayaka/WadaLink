<<<<<<< HEAD
import React from 'react';
<<<<<<< HEAD
import {
  View,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
=======
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import {
  View,
  FlatList,
  ImageBackground,
  TouchableOpacity,
  StyleSheet,
>>>>>>> origin/develop
} from 'react-native';
=======
import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { FlatList, StyleSheet, View } from 'react-native';
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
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
import Icon from '@/components/ui/Icon';
import Button from '@/components/ui/Button';
import { colors, spacing } from '@/constants/theme';
import StatsRow from '../components/StatsRow';
import FilterTabs from '../components/FilterTabs';
import EquipmentCard from '../components/EquipmentCard';
<<<<<<< HEAD
import SmartLockboxStrip from '../components/SmartLockboxStrip';
import Button from '../../../components/ui/Button';
import type { Equipment, FilterTab } from '../../../types/equipment';
<<<<<<< HEAD

export default function EquipmentManagementScreen() {
=======
import type { RootStackParamList } from '@/navigation/types';

export default function EquipmentManagementScreen() {
    const navigation = useNavigation<NavigationProp<RootStackParamList>>();
    const [feedback, setFeedback] = React.useState('');
>>>>>>> origin/develop
    const dispatch = useAppDispatch();
  const {
    items: equipment,
    stats,
    filterCounts,
    activeFilter,
    status,
    isRefreshing,
    refetch,
  } = useEquipmentFleet();
  const [updateStatus] = useUpdateEquipmentStatusMutation();

  const handleFilterSelect = (filter: FilterTab) => {
    dispatch(setFilter(filter));
  };

  const handleManageRental = (id: string) => {
<<<<<<< HEAD
    Alert.alert('Manage Rental', `Opening rental management for item ${id}`);
  };

  const handleViewContract = (id: string) => {
    Alert.alert('View Contract', `Opening contract for item ${id}`);
  };

  const handleEditListing = (id: string) => {
    Alert.alert('Edit Listing', `Editing listing for item ${id}`);
=======
    navigation.navigate('Reservations');
  };

  const handleViewContract = (id: string) => {
    navigation.navigate('EquipmentDetail', { equipmentId: id });
  };

  const handleEditListing = (id: string) => {
    navigation.navigate('EquipmentForm', { equipmentId: id });
>>>>>>> origin/develop
  };


  const handleBookings = (id: string) => {
<<<<<<< HEAD
    Alert.alert('Bookings', `Viewing bookings for item ${id}`);
=======
    navigation.navigate('Reservations');
>>>>>>> origin/develop
  };

    const changeStatus = async (
    id: string,
    next: Equipment['status'],
    successTitle: string,
    successMessage: string,
  ) => {
    try {
      await updateStatus({ id, status: next }).unwrap();
<<<<<<< HEAD
      Alert.alert(successTitle, successMessage);
    } catch {
      Alert.alert('Something went wrong', 'The change could not be saved. Please try again.');
=======
      setFeedback(`${successTitle}: ${successMessage}`);
    } catch {
      setFeedback('The change could not be saved. Please try again.');
>>>>>>> origin/develop
    }
  };

  const handlePauseListing = (id: string) =>
    changeStatus(id, 'maintenance', 'Paused', 'Listing has been paused.');

  const handleCheckIn = (id: string) =>
    changeStatus(id, 'available', 'Checked In ✅', 'Equipment marked as available.');

  const handleAddEquipment = () => {
<<<<<<< HEAD
    Alert.alert('Add Equipment', 'Opening equipment creation form…');
=======
    navigation.navigate('EquipmentForm');
>>>>>>> origin/develop
  };

  const renderItem = ({ item }: { item: Equipment }) => (
    <EquipmentCard
      item={item}
      onManageRental={handleManageRental}
      onViewContract={handleViewContract}
      onEditListing={handleEditListing}
      onPauseListing={handlePauseListing}
      onBookings={handleBookings}
      onCheckIn={handleCheckIn}
    />
  );

  const ListHeader = () => (
    <>
<<<<<<< HEAD
=======
      {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
>>>>>>> origin/develop
      {/* ── Profile Bar ─────────────────────────── */}
      <View style={styles.profileBar}>
        <View style={styles.profileLeft}>
          <View style={styles.onlineDot} />
          <Text style={styles.profileLabel}>
            FLEET HUB · <Text style={styles.profileName}>MARCUS RODRIGUEZ</Text>
          </Text>
        </View>
        <View style={styles.verifiedBadge}>
          <Text style={styles.verifiedIcon}>✓</Text>
          <Text style={styles.verifiedText}>Verified Lender</Text>
        </View>
      </View>

<<<<<<< HEAD
=======
      <ImageBackground
        source={require('../../../../assets/rental-equipment.png')}
        resizeMode="cover"
        imageStyle={styles.fleetImage}
        style={styles.fleetHero}
        accessibilityLabel="Rental equipment including a ladder, drill, pressure washer and safety helmet"
      >
        <View style={styles.fleetHeroOverlay}>
          <Text style={styles.fleetHeroTitle}>Tools for the job</Text>
          <Text style={styles.fleetHeroText}>Keep every rental ready, visible and easy to manage.</Text>
        </View>
      </ImageBackground>

>>>>>>> origin/develop
      {/* ── Stats ───────────────────────────────── */}
      <StatsRow stats={stats} />

      {/* ── Add Equipment CTA ────────────────────── */}
      <View style={styles.ctaWrapper}>
        <Button
          label="Add New Equipment"
          icon="add-circle-outline"
          onPress={handleAddEquipment}
          variant="primary"
          size="lg"
          fullWidth
        />
      </View>

      {/* ── Demand Banner ───────────────────────── */}
      <DemandBanner />

      {/* ── Filter Tabs ─────────────────────────── */}
      <FilterTabs
        tabs={filterCounts}
        active={activeFilter}
        onSelect={handleFilterSelect}
      />
    </>
  );

  const ListFooter = () => (
    <SmartLockboxStrip
      lockboxId="Smart Lockbox #04 (Downtown...)"
      batteryPct={94}
<<<<<<< HEAD
      onViewCode={() => Alert.alert('Lockbox Code', '🔒 Code: 4829\nValid until 5 PM')}
=======
      onViewCode={() => setFeedback('Lockbox code is available in the secure handover flow.')}
>>>>>>> origin/develop
    />
  );

  if (status === 'loading') return <LoadingState label="Loading your fleet…" />;
=======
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
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
  if (status === 'error') return <ErrorState onRetry={refetch} />;
  return <SafeAreaView style={styles.root} edges={['left', 'right']}>
    <ScreenHeader title="Your equipment" right={<Button label="Alerts" variant="ghost" icon="notifications-none" onPress={() => navigation.navigate('Notifications')} />} />
    <FlatList data={items} keyExtractor={item => item.id} refreshing={isRefreshing} onRefresh={refetch} contentContainerStyle={styles.list}
      ListHeaderComponent={<>
        <View style={styles.intro}><Text variant="headlineLg">Hello, {user?.name.split(' ')[0] ?? 'there'}</Text><Text color={colors.textSecondary}>Keep your equipment ready for the next rental.</Text>{!!feedback && <Text accessibilityLiveRegion="polite" color={colors.primary}>{feedback}</Text>}</View>
        <StatsRow stats={stats} />
        <View style={styles.actions}><Button label="Add equipment" icon="add" onPress={() => navigation.navigate('EquipmentForm')} /><Button label="Manage reservations" variant="outline" icon="event" onPress={() => navigation.navigate('Reservations')} /></View>
        <FilterTabs tabs={filterCounts} active={activeFilter} onSelect={filter => dispatch(setFilter(filter))} />
      </>}
      renderItem={({ item }) => <EquipmentCard item={item} onManageRental={() => navigation.navigate('Reservations')} onViewContract={id => navigation.navigate('EquipmentDetail', { equipmentId: id })} onEditListing={id => navigation.navigate('EquipmentForm', { equipmentId: id })} onPauseListing={id => void pause(id)} onBookings={() => navigation.navigate('Reservations')} onCheckIn={() => navigation.navigate('Reservations')} />}
      ListEmptyComponent={<View style={styles.empty}><Icon name="handyman" size={32} color={colors.textMuted} /><Text variant="headlineSm">No equipment here yet</Text><Text color={colors.textSecondary}>Add a listing or choose another filter.</Text></View>}
    />
  </SafeAreaView>;
}
const styles = StyleSheet.create({
<<<<<<< HEAD
<<<<<<< HEAD
=======
  feedback: {
    marginHorizontal: spacing.base,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    color: colors.primary,
  },
>>>>>>> origin/develop
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.md,
    backgroundColor: colors.bg,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  iconBtnText: {
    fontSize: 18,
  },
  notifDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    color: colors.textInverse,
  },

  // Profile Bar
  profileBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.md,
  },
<<<<<<< HEAD
=======
  fleetHero: {
    height: 164,
    marginHorizontal: spacing.base,
    marginBottom: spacing.md,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    backgroundColor: colors.dark,
  },
  fleetImage: { borderRadius: radius.xl },
  fleetHeroOverlay: { padding: spacing.lg, width: '68%', backgroundColor: 'rgba(15,23,42,0.68)', borderTopRightRadius: radius.xl },
  fleetHeroTitle: { color: colors.textInverse, fontSize: fontSize.xl, fontWeight: fontWeight.bold, marginBottom: spacing.xs },
  fleetHeroText: { color: colors.borderStrong, fontSize: fontSize.sm, lineHeight: 18 },
>>>>>>> origin/develop
  profileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  profileLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textMuted,
    letterSpacing: 0.3,
  },
  profileName: {
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  verifiedIcon: {
    fontSize: 10,
    color: colors.primary,
    fontWeight: fontWeight.bold,
  },
  verifiedText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.primary,
  },

  // CTA
  ctaWrapper: {
    paddingHorizontal: spacing.base,
    marginBottom: spacing.md,
  },

  // List
  listContent: {
    paddingBottom: spacing.xxl,
  },

  // Empty State
  empty: {
    alignItems: 'center',
    paddingVertical: spacing.xxxl,
    paddingHorizontal: spacing.xxl,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: spacing.base,
  },
  emptyTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    fontSize: fontSize.base,
    color: colors.textMuted,
    textAlign: 'center',
  },
=======
  root: { flex: 1, backgroundColor: colors.bg },
  list: { paddingBottom: spacing.xxl },
  intro: { padding: spacing.base, gap: spacing.sm },
  actions: { paddingHorizontal: spacing.base, paddingBottom: spacing.base, gap: spacing.sm },
  empty: { padding: spacing.xxl, alignItems: 'center', gap: spacing.md },
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
});
