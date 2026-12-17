import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SectionHeader from '@/components/common/SectionHeader';
import { Notice } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { BrandWordmark, DescribeTaskSymbol } from '@/components/ui/BrandSymbol';
import StatusBadge from '@/components/ui/StatusBadge';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import type { CustomerTabScreenProps, RootStackParamList } from '@/navigation/types';
import { useGetCategoriesQuery, useGetMyRequestsQuery } from '@/services/api/requests';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import { useRemote } from '@/hooks/useRemote';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import EquipmentPhoto from '@/features/equipment/components/EquipmentPhoto';
import RentalCategories from '@/features/equipment/components/RentalCategories';
import type { Equipment } from '@/features/equipment/screens/EquipmentFlowScreens';
import type { EquipmentStatus } from '@/types/equipment';
import { formatCurrency } from '@/utils/format';
import AllServicesModal from '../components/AllServicesModal';
import CategoryTile from '../components/CategoryTile';
import RequestCard from '../components/RequestCard';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function CustomerHomeScreen({ navigation }: CustomerTabScreenProps<'Home'>) {
  const root = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const user = useAppSelector(selectUser);
  const unread = useUnreadNotifications();
  const [search, setSearch] = useState('');
  const [allServicesOpen, setAllServicesOpen] = useState(false);
  const categories = useGetCategoriesQuery();
  const requests = useGetMyRequestsQuery();
  const equipment = useRemote<Equipment[]>('/equipment/');
  const recent = (requests.data ?? []).slice(0, 2);
  const rentals = (equipment.data ?? []).filter(item => item.status === 'available').slice(0, 4);
  const browse = (query = search) => root.navigate('EquipmentCatalog', { query: query.trim() });
  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <View style={styles.root}>
      <View style={[styles.prototypeTopBar, { paddingTop: insets.top + 6 }]}>
        <View style={styles.brand}>
          <BrandWordmark height={30} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread > 0 ? `Open notifications, ${unread} unread` : 'Open notifications'}
          style={styles.topIconButton}
          onPress={() => root.navigate('Notifications')}
        >
          <Icon name="notification" size={20} color={colors.primary} />
          {unread > 0 ? <View style={styles.unreadDot} /> : null}
        </Pressable>
      </View>

      <ScrollView
        style={styles.root}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={equipment.loading && !!equipment.data}
            onRefresh={() => {
              void equipment.reload();
              void requests.refetch();
              void categories.refetch();
            }}
          />
        }
      >
        <View style={styles.introRow}>
          <View style={styles.flex}>
            <View style={styles.kickerRow}>
              <View style={styles.kickerLine} />
              <Text variant="labelSm" color={colors.primary} style={styles.kickerText}>
                YOUR LOCAL MARKETPLACE
              </Text>
            </View>
            <Text variant="headlineLg">
              {getGreeting()}, {firstName}.
            </Text>
            <Text variant="bodyMd" color={colors.textMuted}>
              Find trusted help and the right tools for any job.
            </Text>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchInputWrap}>
            <Input
              accessibilityLabel="Search equipment"
              placeholder="Search services or equipment…"
              leftIcon="search"
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
              onSubmitEditing={() => browse()}
              rightIcon={search ? 'forward' : undefined}
              onRightIconPress={() => browse()}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter equipment"
            style={styles.filterButton}
            onPress={() => browse()}
          >
            <Icon name="filters" size={22} />
          </Pressable>
        </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Describe your task with WadaLink AI"
        onPress={() => navigation.navigate('CreateRequest', { mode: 'ai' })}
        style={({ pressed }) => [styles.hero, pressed && styles.heroPressed]}
      >
        <Image
          source={require('../../../../assets/generated-service-connection.jpg')}
          style={styles.heroPhoto}
          resizeMode="cover"
          accessible={false}
        />
        <LinearGradient
          colors={['#091E41', '#092249', 'rgba(9,34,73,0.85)', 'rgba(9,34,73,0.28)']}
          locations={[0, 0.35, 0.62, 1]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroContent}>
          <View style={styles.aiTag}>
            <DescribeTaskSymbol size={16} strokeColor="#ACF4EF" />
            <BrandWordmark height={22} />
            <Text variant="labelSm" color="#ACF4EF" style={styles.aiTagText}>
              AI
            </Text>
          </View>
          <Text variant="headlineMd" color={colors.onPrimary} style={styles.heroTitle}>
            {'A job to do?\nLet’s find the right help.'}
          </Text>
          <Text variant="bodyMd" color="#E3EDF9" style={styles.heroCopy}>
            Tell us what you need and we’ll match you with the right local professional.
          </Text>
          <View style={styles.heroCta}>
            <Text variant="labelLg" color="#103A43">
              Describe your task
            </Text>
            <Icon name="forward" size={16} color="#103A43" monochrome />
          </View>
        </View>
      </Pressable>

      <View style={styles.section}>
        <SectionHeader
          title="Popular services"
          actionLabel="All services"
          onActionPress={() => setAllServicesOpen(true)}
        />
        {categories.isLoading ? (
          <LoadingState label="Loading services…" />
        ) : categories.isError ? (
          <Notice text="Services could not be loaded." retry={() => void categories.refetch()} />
        ) : categories.data?.length ? (
          <View style={styles.serviceGrid}>
            {categories.data.slice(0, 6).map((category, index) => (
              <CategoryTile
                key={category.id}
                index={index}
                category={category}
                onPress={() => navigation.navigate('CreateRequest', { categoryId: category.id, mode: 'exact' })}
              />
            ))}
          </View>
        ) : (
          <Button
            label="Describe a service you need"
            variant="outline"
            onPress={() => navigation.navigate('CreateRequest', { mode: 'ai' })}
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Equipment near you"
          actionLabel="Browse rentals"
          onActionPress={() => navigation.navigate('Rentals')}
        />
        {equipment.loading && !equipment.data ? (
          <LoadingState label="Finding equipment…" />
        ) : equipment.error ? (
          <Notice text="Equipment could not be loaded." retry={() => void equipment.reload()} />
        ) : rentals.length ? (
          <View style={styles.grid}>
            {rentals.map(item => (
              <Card
                key={item.id}
                onPress={() => root.navigate('EquipmentDetail', { equipmentId: String(item.id) })}
                style={styles.listing}
              >
                <View>
                  <EquipmentPhoto url={item.image_url} name={item.name} style={styles.photo} />
                  <View style={styles.photoBadge}>
                    <StatusBadge status={(item.status as EquipmentStatus) || 'available'} size="sm" />
                  </View>
                </View>
                <View style={styles.listingCopy}>
                  <Text variant="labelLg" numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                    {item.pickup_location || item.category}
                  </Text>
                  <Text variant="labelLg" color={colors.primary}>
                    {formatCurrency(item.price_per_day)}
                    <Text variant="bodySm" color={colors.textMuted}> / day</Text>
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        ) : (
          <Notice text="No equipment is available right now. Browse the catalog or request a service." />
        )}
      </View>

      <View style={styles.section}>
        <SectionHeader title="Rental categories" actionLabel="View all" onActionPress={() => navigation.navigate('Rentals')} />
        <RentalCategories onSelect={browse} />
      </View>

      <View style={styles.section}>
        <SectionHeader
          title="Recent activity"
          actionLabel="View bookings"
          onActionPress={() => navigation.navigate('Jobs')}
        />
        {requests.isError ? (
          <Notice text="Your requests could not be loaded." retry={() => void requests.refetch()} />
        ) : requests.isLoading ? (
          <LoadingState label="Loading requests…" />
        ) : recent.length ? (
          recent.map(request => (
            <RequestCard
              key={request.id}
              request={request}
              categoryName={categories.data?.find(category => category.id === request.categoryId)?.name}
              onPress={() => root.navigate('JobDetail', { requestId: request.id })}
            />
          ))
        ) : (
          <Text variant="bodyMd" color={colors.textMuted}>
            Your requests and updates will appear here.
          </Text>
        )}
      </View>
      </ScrollView>
      <AllServicesModal
        visible={allServicesOpen}
        categories={categories.data ?? []}
        onClose={() => setAllServicesOpen(false)}
        onSelectCategory={(categoryId) => {
          setAllServicesOpen(false);
          navigation.navigate('CreateRequest', { categoryId, mode: 'exact' });
        }}
        onUnlisted={() => {
          setAllServicesOpen(false);
          navigation.navigate('CreateRequest', { mode: 'ai' });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.base, paddingTop: spacing.base, paddingBottom: spacing.xxl, gap: spacing.lg, maxWidth: 760, width: '100%', alignSelf: 'center' },
  prototypeTopBar: {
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
  introRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  kickerLine: { width: 16, height: 2, backgroundColor: colors.primary, borderRadius: 2 },
  kickerText: { letterSpacing: 1.2 },
  flex: { flex: 1, gap: 4 },
  topIconButton: {
    width: 44,
    height: 44,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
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
  filterButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    ...shadow.sm,
  },
  searchRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  searchInputWrap: { flex: 1 },
  hero: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#091E41',
    minHeight: 238,
    justifyContent: 'center',
    ...shadow.md,
  },
  heroPressed: { opacity: 0.94 },
  heroPhoto: { position: 'absolute', right: 0, top: 0, width: '70%', height: '100%' },
  heroContent: { padding: 15, gap: spacing.sm, maxWidth: '80%' },
  aiTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#123D56',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  aiTagText: { letterSpacing: 0.9 },
  heroTitle: { lineHeight: 28 },
  heroCopy: { maxWidth: 260 },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    backgroundColor: '#AAF5EB',
    paddingHorizontal: spacing.base,
    paddingVertical: 11,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },
  section: { gap: spacing.md },
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'flex-start' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  listing: { width: '48.5%', padding: 0, overflow: 'hidden' },
  photo: { height: 112, borderRadius: 0 },
  photoBadge: { position: 'absolute', left: 8, top: 8 },
  listingCopy: { padding: spacing.md, gap: 4 },
});
