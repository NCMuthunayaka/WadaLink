import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SectionHeader from '@/components/common/SectionHeader';
import { Notice } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { AISearchSymbol } from '@/components/ui/BrandSymbol';
import { colors, radius, spacing } from '@/constants/theme';
import type { CustomerTabScreenProps, RootStackParamList } from '@/navigation/types';
import { useGetCategoriesQuery, useGetMyRequestsQuery } from '@/services/api/requests';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import { useRemote } from '@/hooks/useRemote';
import EquipmentPhoto from '@/features/equipment/components/EquipmentPhoto';
import RentalCategories from '@/features/equipment/components/RentalCategories';
import type { Equipment } from '@/features/equipment/screens/EquipmentFlowScreens';
import { formatCurrency } from '@/utils/format';
import CategoryTile from '../components/CategoryTile';
import RequestCard from '../components/RequestCard';

export default function CustomerHomeScreen({ navigation }: CustomerTabScreenProps<'Home'>) {
  const root = useNavigation<NavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const user = useAppSelector(selectUser);
  const [search, setSearch] = useState('');
  const categories = useGetCategoriesQuery();
  const requests = useGetMyRequestsQuery();
  const equipment = useRemote<Equipment[]>('/equipment/');
  const recent = (requests.data ?? []).slice(0, 2);
  const rentals = (equipment.data ?? []).filter(item => item.status === 'available').slice(0, 4);
  const browse = (query = search) => root.navigate('EquipmentCatalog', { query: query.trim() });
  return <ScrollView style={styles.root} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.base }]} refreshControl={<RefreshControl refreshing={equipment.loading && !!equipment.data} onRefresh={() => { void equipment.reload(); void requests.refetch(); void categories.refetch(); }} />}>
    <View style={styles.between}>
      <View style={styles.flex}><Text variant="bodyMd" color={colors.textSecondary}>Hello, {user?.name.split(' ')[0] ?? 'there'}</Text><Text variant="headlineLg">What do you need?</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Notifications" style={styles.iconButton} onPress={() => root.navigate('Notifications')}><Icon name="notifications-none" size={24} /></Pressable>
    </View>
    <Input accessibilityLabel="Search equipment" placeholder="Search tools and equipment" leftIcon="search" value={search} onChangeText={setSearch} returnKeyType="search" onSubmitEditing={() => browse()} rightIcon="arrow-forward" onRightIconPress={() => browse()} />
    <Card variant="ai" onPress={() => navigation.navigate('CreateRequest', { mode: 'ai' })} style={styles.aiCard}>
      <View style={styles.aiIcon}><AISearchSymbol size={26} /></View>
      <View style={styles.flex}><Text variant="headlineSm">Describe your task</Text><Text variant="bodyMd" color={colors.textSecondary}>AI helps find the right service.</Text></View>
      <Icon name="chevron-right" size={22} color={colors.accentDark} />
    </Card>
    <View style={styles.section}><SectionHeader title="Rent equipment" actionLabel="View all" onActionPress={() => navigation.navigate('Rentals')} /><RentalCategories onSelect={browse} /></View>
    <View style={styles.section}>
      <SectionHeader title="Available to rent" />
      {equipment.loading && !equipment.data ? <LoadingState label="Finding equipment…" /> : equipment.error ? <Notice text="Equipment could not be loaded." retry={() => void equipment.reload()} /> : rentals.length ? <View style={styles.grid}>
        {rentals.map(item => <Card key={item.id} onPress={() => root.navigate('EquipmentDetail', { equipmentId: String(item.id) })} style={styles.listing}>
          <EquipmentPhoto url={item.image_url} name={item.name} style={styles.photo} />
          <View style={styles.listingCopy}><Text variant="labelLg" numberOfLines={2}>{item.name}</Text><Text variant="labelLg" color={colors.primary}>{formatCurrency(item.price_per_day)}<Text variant="bodySm" color={colors.textSecondary}> / day</Text></Text><Text variant="bodySm" color={colors.textSecondary} numberOfLines={1}>{item.category}</Text></View>
        </Card>)}
      </View> : <Notice text="No equipment is available right now. Browse the catalog or request a service." />}
    </View>
    <View style={styles.section}>
      <SectionHeader title="Need a professional?" actionLabel="View all" onActionPress={() => navigation.navigate('CreateRequest', { mode: 'exact' })} />
      {categories.isLoading ? <LoadingState label="Loading services…" /> : categories.isError ? <Notice text="Services could not be loaded." retry={() => void categories.refetch()} /> : categories.data?.length ? <View style={styles.grid}>{categories.data.slice(0, 6).map(category => <CategoryTile key={category.id} category={category} onPress={() => navigation.navigate('CreateRequest', { categoryId: category.id, mode: 'exact' })} />)}</View> : <Button label="Describe a service you need" variant="outline" onPress={() => navigation.navigate('CreateRequest', { mode: 'ai' })} />}
    </View>
    <View style={styles.section}>
      <SectionHeader title="Your recent requests" actionLabel="View all" onActionPress={() => navigation.navigate('Jobs')} />
      {requests.isError ? <Notice text="Your requests could not be loaded." retry={() => void requests.refetch()} /> : requests.isLoading ? <LoadingState label="Loading requests…" /> : recent.length ? recent.map(request => <RequestCard key={request.id} request={request} categoryName={categories.data?.find(category => category.id === request.categoryId)?.name} onPress={() => root.navigate('JobDetail', { requestId: request.id })} />) : <Text variant="bodyMd" color={colors.textSecondary}>Your requests and updates will appear here.</Text>}
    </View>
  </ScrollView>;
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.base, paddingBottom: spacing.xxl, gap: spacing.xl, maxWidth: 760, width: '100%', alignSelf: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  iconButton: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, justifyContent: 'center', alignItems: 'center' },
  aiCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  aiIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.infoLight, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, gap: spacing.xs },
  section: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'space-between' },
  listing: { width: '48%', padding: 0, overflow: 'hidden' },
  photo: { height: 130, borderRadius: 0 },
  listingCopy: { padding: spacing.md, gap: spacing.xs },
});
