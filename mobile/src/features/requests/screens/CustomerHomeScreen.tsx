<<<<<<< HEAD
import React from 'react';
<<<<<<< HEAD
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
=======
import { ImageBackground, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
>>>>>>> origin/develop
=======
import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SectionHeader from '@/components/common/SectionHeader';
import { Notice } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import Button from '@/components/ui/Button';
<<<<<<< HEAD
<<<<<<< HEAD
import Card from '@/components/ui/Card';
=======
>>>>>>> origin/develop
=======
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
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
<<<<<<< HEAD

  const firstName = user?.name.split(' ')[0] ?? 'there';
  const recent = (requests.data ?? []).slice(0, 3);
  const categoryName = (id?: string) => categories.data?.find((c) => c.id === id)?.name;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.base }]}
      refreshControl={
        <RefreshControl
          refreshing={requests.isFetching && !requests.isLoading}
          onRefresh={() => {
            void requests.refetch();
          }}
        />
      }
    >
      <View style={styles.welcomeRow}>
<<<<<<< HEAD
        <View style={styles.welcomeIcon}><Icon name="home-repair-service" size={22} color={colors.primary} /></View>
        <View style={styles.welcomeText}>
          <Text variant="headlineMd">Hello, {firstName} 👋</Text>
          <Text variant="bodyMd" color={colors.textSecondary}>What do you need help with today?</Text>
        </View>
      </View>

      <Card variant="dark" style={styles.dispatch}>
        <View style={styles.dispatchHead}>
          <View style={styles.dispatchIcon}>
            <Icon name="bolt" size={22} color={colors.warning} />
          </View>
          <View style={styles.dispatchText}>
            <Text variant="headlineSm" color={colors.textInverse}>
              Instant Dispatch
            </Text>
            <Text variant="bodyMd" color={colors.textDisabled}>
              Need an urgent repair? AI matches verified technicians in minutes.
            </Text>
          </View>
        </View>
        <Button
          label="Create Service Request"
          variant="ai"
          size="lg"
          fullWidth
          icon="add-circle-outline"
          onPress={() => navigation.navigate('CreateRequest')}
        />
      </Card>
=======
        <View style={styles.welcomeText}>
          <Text variant="bodySm" color={colors.textMuted}>WELCOME BACK</Text>
          <Text variant="headlineMd">Hello, {firstName}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open your profile"
          onPress={() => navigation.navigate('Profile')}
          style={({ pressed }) => [styles.profileButton, pressed && styles.pressed]}
        >
          <Text variant="labelLg" color={colors.primary}>{firstName.charAt(0).toUpperCase()}</Text>
          <Icon name="chevron-right" size={18} color={colors.primary} />
        </Pressable>
      </View>

      <ImageBackground
        source={require('../../../../assets/wedalink-hero.png')}
        resizeMode="cover"
        imageStyle={styles.heroImage}
        style={styles.hero}
        accessibilityLabel="A home-service professional ready to help"
      >
        <LinearGradient
          colors={['rgba(15, 23, 42, 0.02)', 'rgba(15, 23, 42, 0.88)']}
          locations={[0.2, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroContent}>
          <Text variant="labelSm" color={colors.textInverse}>WEDALINK HOME SERVICES</Text>
          <Text variant="headlineMd" color={colors.textInverse}>Home repairs, made easy.</Text>
          <Text variant="bodySm" color={colors.textInverse}>
            Describe the problem. We’ll help you find the right professional.
          </Text>
          <Button
            label="Describe your issue"
            variant="ai"
            size="md"
            fullWidth
            icon="add-circle-outline"
            onPress={() => navigation.navigate('CreateRequest')}
          />
        </View>
      </ImageBackground>

      <View style={styles.quickActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start a new service request"
          onPress={() => navigation.navigate('CreateRequest')}
          style={({ pressed }) => [styles.quickCard, styles.quickCardBlue, pressed && styles.pressed]}
        >
          <View style={styles.quickIcon}><Icon name="add-circle-outline" size={22} color={colors.primary} /></View>
          <View style={styles.quickCopy}><Text variant="labelLg">Request a service</Text><Text variant="bodySm" color={colors.textSecondary}>Tell us what needs fixing</Text></View>
          <Icon name="chevron-right" size={18} color={colors.primary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Browse equipment rentals"
          onPress={() => navigation.navigate('Jobs')}
          style={({ pressed }) => [styles.quickCard, styles.quickCardTeal, pressed && styles.pressed]}
        >
          <View style={[styles.quickIcon, styles.quickIconTeal]}><Icon name="handyman" size={22} color={colors.secondary} /></View>
          <View style={styles.quickCopy}><Text variant="labelLg">Rent equipment</Text><Text variant="bodySm" color={colors.textSecondary}>Get the right tools</Text></View>
          <Icon name="chevron-right" size={18} color={colors.secondary} />
        </Pressable>
      </View>
>>>>>>> origin/develop

      <View style={styles.section}>
        <SectionHeader title="Popular Categories" />
        {categories.isError ? (
          <FormError message="Could not load categories. Pull down to try again." />
        ) : (
          <View style={styles.grid}>
            {(categories.data ?? []).map((category) => (
              <CategoryTile
                key={category.id}
                category={category}
                onPress={() => navigation.navigate('CreateRequest', { categoryId: category.id })}
              />
            ))}
          </View>
        )}
      </View>

<<<<<<< HEAD
=======
      <View style={styles.howItWorks}>
        <View style={styles.sectionHeadingRow}>
          <View><Text variant="headlineSm" color={colors.textInverse}>How WedaLink helps</Text><Text variant="bodySm" color={colors.borderStrong}>Three simple steps to get moving</Text></View>
          <Icon name="auto-awesome" size={22} color={colors.accent} />
        </View>
        <View style={styles.stepsRow}>
          {[
            ['1', 'Describe', 'Share the problem'],
            ['2', 'Choose', 'Compare trusted help'],
            ['3', 'Relax', 'Track it in one place'],
          ].map(([number, title, description]) => (
            <View style={styles.step} key={number}>
              <View style={styles.stepNumber}><Text variant="labelLg" color={colors.primary}>{number}</Text></View>
              <Text variant="labelLg" color={colors.textInverse}>{title}</Text>
              <Text variant="bodySm" color={colors.borderStrong}>{description}</Text>
            </View>
          ))}
        </View>
      </View>

>>>>>>> origin/develop
      <View style={styles.section}>
        <SectionHeader
          title="Your Requests"
          actionLabel={recent.length > 0 ? 'See all' : undefined}
          onActionPress={() => navigation.navigate('Jobs')}
        />
        {recent.length === 0 && !requests.isLoading ? (
<<<<<<< HEAD
          <Text variant="bodyMd" color={colors.textMuted}>
            No requests yet. Create your first one above.
          </Text>
=======
          <View style={styles.emptyState}>
            <Text variant="headlineSm">No requests yet</Text>
            <Text variant="bodySm" color={colors.textSecondary}>
              Your service requests and provider updates will appear here.
            </Text>
          </View>
>>>>>>> origin/develop
        ) : null}
        {recent.map((request) => (
          <RequestCard
            key={request.id}
            request={request}
            categoryName={categoryName(request.categoryId)}
            onPress={() => navigation.navigate('MatchingProviders', { requestId: request.id })}
          />
        ))}
      </View>
    </ScrollView>
  );
=======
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
      <View style={styles.aiIcon}><Icon name="auto-awesome" size={24} color={colors.accentDark} /></View>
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
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
<<<<<<< HEAD
  content: { paddingHorizontal: spacing.base, paddingBottom: spacing.xxxl, gap: spacing.xl },
<<<<<<< HEAD
  dispatch: { gap: spacing.base },
  dispatchHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dispatchIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warningLight,
  },
  dispatchText: { flex: 1 },
  welcomeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  welcomeIcon: { width: 46, height: 46, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryLight },
  welcomeText: { flex: 1, gap: spacing.xs },
  section: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.base },
=======
  welcomeRow: { flexDirection: 'row', alignItems: 'center' },
  profileButton: { marginLeft: 'auto', minHeight: 44, paddingLeft: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  welcomeText: { gap: spacing.xs },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  hero: {
    height: 250,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: colors.dark,
    justifyContent: 'flex-end',
  },
  heroImage: { borderRadius: radius.xl },
  heroContent: { padding: spacing.lg, gap: spacing.sm },
  quickActions: { gap: spacing.sm },
  quickCard: { minHeight: 72, padding: spacing.md, borderRadius: radius.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1 },
  quickCardBlue: { backgroundColor: colors.primaryLight, borderColor: colors.borderStrong },
  quickCardTeal: { backgroundColor: colors.surfaceLow, borderColor: colors.secondaryContainer },
  quickIcon: { width: 40, height: 40, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  quickIconTeal: { backgroundColor: colors.surface },
  quickCopy: { flex: 1, gap: 2 },
  section: { gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.base },
  emptyState: {
    padding: spacing.lg,
    gap: spacing.xs,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  howItWorks: { padding: spacing.lg, gap: spacing.lg, minHeight: 218, borderRadius: radius.xl, backgroundColor: colors.dark },
  sectionHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepsRow: { flexDirection: 'row', gap: spacing.md },
  step: { flex: 1, gap: spacing.xs, minWidth: 0 },
  stepNumber: { width: 32, height: 32, borderRadius: radius.pill, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
>>>>>>> origin/develop
=======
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
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
});
