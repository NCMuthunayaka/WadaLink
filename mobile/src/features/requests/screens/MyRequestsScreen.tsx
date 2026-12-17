import React, { useMemo, useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ErrorState from '@/components/common/ErrorState';
import LoadingState from '@/components/common/LoadingState';
import StateArtwork from '@/components/common/StateArtwork';
import { BrandWordmark } from '@/components/ui/BrandSymbol';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import type { CustomerTabScreenProps, RootStackParamList } from '@/navigation/types';
import { useGetCategoriesQuery, useGetMyRequestsQuery } from '@/services/api/requests';
import { formatCurrency, formatShortDate } from '@/utils/format';
import RequestCard from '../components/RequestCard';

type BookingSegment = 'Service bookings' | 'Requests' | 'Equipment' | 'Previous';
const SEGMENTS: BookingSegment[] = ['Service bookings', 'Requests', 'Equipment', 'Previous'];

interface CustomerRental {
  id: number;
  equipment_name: string;
  start_date: string;
  end_date: string;
  total_price: number;
  hold_amount: number;
  status: string;
  overdue?: boolean;
}

const rentalStatusLabel: Record<string, string> = {
  pending: 'Awaiting approval',
  reserved: 'Ready for pickup',
  in_rent: 'Rental active',
  return_pending: 'Return in progress',
  returned: 'Completed',
  cancelled: 'Cancelled',
};

export default function MyRequestsScreen({ navigation }: CustomerTabScreenProps<'Jobs'>) {
  const rootNavigation = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const unread = useUnreadNotifications();
  const categories = useGetCategoriesQuery();
  const { data, isLoading, isError, isFetching, refetch } = useGetMyRequestsQuery();
  const rentals = useRemote<CustomerRental[]>('/reservations/my');
  const [segment, setSegment] = useState<BookingSegment>('Requests');

  const categoryName = (id?: string) => categories.data?.find((c) => c.id === id)?.name;

  const filteredRequests = useMemo(() => {
    const list = data ?? [];
    if (segment === 'Service bookings') {
      return list.filter((r) => r.status === 'assigned' || r.status === 'in_progress');
    }
    if (segment === 'Requests') {
      return list.filter(
        (r) => !['assigned', 'in_progress', 'completed', 'cancelled'].includes(r.status),
      );
    }
    if (segment === 'Previous') {
      return list.filter((r) => r.status === 'completed' || r.status === 'cancelled');
    }
    return [];
  }, [data, segment]);

  const rentalList = rentals.data ?? [];

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: insets.top + 6 }]}>
        <View style={styles.brand}>
          <BrandWordmark height={30} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
          onPress={() => rootNavigation.navigate('Notifications')}
          style={styles.topIconButton}
        >
          <Icon name="notification" size={20} color={colors.primary} />
          {unread > 0 ? <View style={styles.unreadDot} /> : null}
        </Pressable>
      </View>

      <View style={styles.headerBlock}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text variant="headlineMd">Bookings</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Manage your service requests, active jobs, and equipment rentals.
            </Text>
          </View>
          <Button label="New" size="sm" icon="add" onPress={() => navigation.navigate('CreateRequest')} />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.segments}>
          {SEGMENTS.map((item) => (
            <Chip key={item} label={item} selected={segment === item} onPress={() => setSegment(item)} />
          ))}
        </ScrollView>
      </View>

      {segment === 'Equipment' ? (
        rentals.loading && !rentals.data ? (
          <LoadingState label="Loading your rentals…" />
        ) : rentals.error ? (
          <ErrorState onRetry={() => void rentals.reload()} />
        ) : (
          <FlatList
            data={rentalList}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            refreshing={rentals.loading}
            onRefresh={() => void rentals.reload()}
            ListHeaderComponent={
              <Button
                label="Manage all reservations"
                icon="event"
                variant="outline"
                onPress={() => rootNavigation.navigate('Reservations')}
              />
            }
            renderItem={({ item }) => (
              <Card style={styles.rentalCard} onPress={() => rootNavigation.navigate('Reservations')}>
                <View style={styles.rentalTop}>
                  <View
                    style={[
                      styles.statusPill,
                      item.status === 'returned'
                        ? styles.statusGood
                        : item.status === 'pending' || item.overdue
                          ? styles.statusWarn
                          : item.status === 'cancelled'
                            ? styles.statusBad
                            : undefined,
                    ]}
                  >
                    <Text
                      variant="labelSm"
                      color={
                        item.status === 'returned'
                          ? '#00604F'
                          : item.status === 'pending' || item.overdue
                            ? '#774705'
                            : item.status === 'cancelled'
                              ? '#9B2424'
                              : '#16478E'
                      }
                    >
                      {item.overdue ? 'Return overdue' : (rentalStatusLabel[item.status] ?? item.status)}
                    </Text>
                  </View>
                  <Text variant="bodySm" color={colors.textMuted}>#{item.id}</Text>
                </View>
                <Text variant="headlineSm">{item.equipment_name}</Text>
                <Text variant="bodySm" color={colors.textSecondary}>
                  {formatShortDate(item.start_date)} → {formatShortDate(item.end_date)}
                </Text>
                <View style={styles.rentalFooter}>
                  <Text variant="labelLg" color={colors.primary}>{formatCurrency(item.total_price)}</Text>
                  <Text variant="bodySm" color={colors.textMuted}>Deposit {formatCurrency(item.hold_amount)}</Text>
                </View>
              </Card>
            )}
            ListEmptyComponent={
              <View style={styles.empty}>
                <StateArtwork kind="bookings" size={108} />
                <Text variant="headlineSm">No equipment rentals yet</Text>
                <Text variant="bodyMd" color={colors.textMuted} style={styles.emptyText}>
                  Browse tools and equipment to send your first rental request.
                </Text>
                <Button label="Browse equipment" onPress={() => rootNavigation.navigate('EquipmentCatalog')} />
              </View>
            }
          />
        )
      ) : isLoading ? (
        <LoadingState label="Loading your requests…" />
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <FlatList
          data={filteredRequests}
          keyExtractor={(request) => request.id}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          refreshing={isFetching && !isLoading}
          onRefresh={() => void refetch()}
          renderItem={({ item }) => (
            <RequestCard
              request={item}
              categoryName={categoryName(item.categoryId)}
              onPress={() => rootNavigation.navigate('JobDetail', { requestId: item.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <StateArtwork kind="bookings" size={108} />
              <Text variant="headlineSm">Nothing in {segment.toLowerCase()}</Text>
              <Text variant="bodyMd" color={colors.textMuted} style={styles.emptyText}>
                {segment === 'Requests'
                  ? 'Describe a problem and we will match you with verified providers.'
                  : 'Updates will appear here when a request status changes.'}
              </Text>
              {segment === 'Requests' ? (
                <Button
                  label="Create service request"
                  variant="ai"
                  onPress={() => navigation.navigate('CreateRequest')}
                />
              ) : null}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  topBar: {
    minHeight: 54,
    paddingHorizontal: spacing.base,
    paddingBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  topIconButton: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.sm,
  },
  unreadDot: {
    position: 'absolute',
    right: 8,
    top: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  headerBlock: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  headerText: { flex: 1, gap: 2 },
  segments: { gap: spacing.sm, paddingVertical: 2 },
  list: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm,
    flexGrow: 1,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  separator: { height: spacing.md },
  rentalCard: { gap: spacing.xs },
  rentalTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rentalFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: '#E8F0FF',
  },
  statusGood: { backgroundColor: '#E0F7ED' },
  statusWarn: { backgroundColor: '#FFF3DA' },
  statusBad: { backgroundColor: '#FFE8E8' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
  emptyText: { textAlign: 'center', marginBottom: spacing.sm },
});
