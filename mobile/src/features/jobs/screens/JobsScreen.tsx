import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import StateArtwork from '@/components/common/StateArtwork';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import SectionHeader from '@/components/common/SectionHeader';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Icon, { type IconName } from '@/components/ui/Icon';
import Chip from '@/components/ui/Chip';
import StatusBadge from '@/components/ui/StatusBadge';
import { colors, radius, shadow, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import type { RootStackParamList } from '@/navigation/types';
import { categoryIcon } from '@/features/requests/categoryIcon';
import EquipmentPhoto from '@/features/equipment/components/EquipmentPhoto';
import type { Equipment } from '@/features/equipment/screens/EquipmentFlowScreens';
import { localDate } from '@/features/equipment/rentalDates';
import type { EquipmentStatus } from '@/types/equipment';
import { formatCurrency, formatShortDate } from '@/utils/format';

export interface Job {
  id: string;
  title: string;
  description: string;
  status: string;
  urgency: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  selectedProviderId?: string;
  canQuote?: boolean;
  budgetMax?: number;
  categoryName?: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
}

interface ProviderDashboard {
  activeJobs?: number;
  completedJobs?: number;
  pendingQuotations?: number;
  responseRate?: number;
  earnings?: number;
  available?: boolean;
  approvalStatus?: string;
}

interface ProviderReservation {
  id: number;
  equipment_name: string;
  equipment_image_url?: string;
  status: string;
  start_date: string;
  end_date: string;
  renter_name?: string;
  overdue?: boolean;
  handover_method?: 'pickup' | 'delivery';
}

interface AttentionItem {
  kind: 'job' | 'reservation';
  id: string;
  rank: number;
  date: string;
  warn: boolean;
  statusLabel: string;
  title: string;
  detail: string;
  actionLabel: string;
  icon: IconName;
  photo?: string;
}

const reservationActionLabel: Record<string, string> = {
  pending: 'Review request',
  reserved: 'Confirm pickup',
  in_rent: 'Record return',
  return_pending: 'Complete inspection',
};

const reservationStatusLabel: Record<string, string> = {
  pending: 'Awaiting approval',
  reserved: 'Ready for pickup',
  in_rent: 'Rental active',
  return_pending: 'Return in progress',
};

const statusTone = (status: string): { bg: string; text: string; icon: IconName } => {
  if (['completed', 'closed'].includes(status)) return { bg: '#E0F7ED', text: '#00604F', icon: 'check' };
  if (['assigned', 'in_progress'].includes(status)) return { bg: '#E8F0FF', text: '#16478E', icon: 'service-request' };
  if (['cancelled', 'rejected'].includes(status)) return { bg: '#FFE8E8', text: '#9B2424', icon: 'cancelled' };
  return { bg: '#FFF3DA', text: '#774705', icon: 'pending' };
};

function computeProviderAttention(jobs: Job[], rentals: ProviderReservation[]): AttentionItem | undefined {
  const today = localDate();
  const work: AttentionItem[] = jobs.map((j) => {
    const jobDate = j.preferredDate?.slice(0, 10) ?? '9999-12-31';
    const urgent = ['urgent', 'emergency'].includes((j.urgency || '').toLowerCase());
    const rank = j.status === 'in_progress' ? 1 : urgent || jobDate <= today ? 2 : 5;
    return {
      kind: 'job',
      id: String(j.id),
      rank,
      date: jobDate,
      warn: urgent,
      statusLabel: (j.status || 'assigned').replaceAll('_', ' '),
      title: j.categoryName ? `${j.categoryName} · ${j.title}` : j.title,
      detail: `${j.preferredDate ? formatShortDate(j.preferredDate) : 'Flexible'} · ${j.address}`,
      actionLabel: j.status === 'in_progress' ? 'Resume job' : 'Open job',
      icon: categoryIcon(j.categoryName ?? ''),
    };
  });

  const handovers: AttentionItem[] = rentals.flatMap((r) => {
    const actionLabel = reservationActionLabel[r.status];
    if (!actionLabel) return [];
    const returning = r.status === 'in_rent' || r.status === 'return_pending';
    const date = (returning ? r.end_date : r.start_date).slice(0, 10);
    const overdue = Boolean(r.overdue) || (r.status === 'in_rent' && date < today);
    if (r.status === 'in_rent' && !overdue && date > today) return [];
    const rank = overdue ? 0 : r.status === 'return_pending' || date <= today ? 2 : r.status === 'pending' ? 3 : 6;
    return [
      {
        kind: 'reservation',
        id: String(r.id),
        rank,
        date,
        warn: overdue || r.status === 'pending',
        statusLabel: overdue ? 'Return overdue' : (reservationStatusLabel[r.status] ?? r.status.replaceAll('_', ' ')),
        title: r.equipment_name,
        detail: `${returning ? 'Return' : r.handover_method === 'delivery' ? 'Delivery' : 'Pickup'} · ${formatShortDate(date)}${r.renter_name ? ` · ${r.renter_name}` : ''}`,
        actionLabel,
        icon: overdue ? 'overdue' : 'equipment-reservations',
        photo: r.equipment_image_url,
      },
    ];
  });

  return [...work, ...handovers].sort((a, b) => a.rank - b.rank || a.date.localeCompare(b.date))[0];
}

export default function JobsScreen({
  dashboard = false,
  conversations = false,
  initialMine,
}: {
  dashboard?: boolean;
  conversations?: boolean;
  initialMine?: boolean;
}) {
  const user = useAppSelector(selectUser);
  const provider = user?.role === 'provider';
  const [localMine, setLocalMine] = useState(dashboard || conversations);
  const [search, setSearch] = useState('');
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  const tabNav = nav as unknown as NavigationProp<Record<string, object | undefined>> & {
    setParams?: (params: Record<string, unknown>) => void;
  };
  const mine = typeof initialMine === 'boolean' ? initialMine : localMine;
  const setMine = (next: boolean) => {
    setLocalMine(next);
    if (typeof initialMine === 'boolean') tabNav.setParams?.({ mine: undefined });
  };

  const r = useRemote<Job[]>(provider ? (mine ? '/providers/my-jobs' : '/providers/jobs') : '/requests');
  const dashboardData = useRemote<ProviderDashboard>(dashboard && provider ? '/providers/dashboard' : null);
  const reservations = useRemote<ProviderReservation[]>(dashboard && provider ? '/reservations/fleet' : null);
  const fleet = useRemote<Equipment[]>(dashboard && provider ? '/equipment/fleet' : null);
  const popularServices = useRemote<{ id: string; name: string; requestCount: number; sharePercent: number }[]>(
    dashboard && provider ? '/requests/popular-categories?limit=10' : null,
  );

  const jobs = (r.data ?? []).filter(
    (j) =>
      (!conversations || provider || !!j.selectedProviderId) &&
      `${j.title} ${j.categoryName ?? ''} ${j.address}`.toLowerCase().includes(search.toLowerCase()),
  );
  const activeJobs = jobs.filter((j) => ['assigned', 'in_progress'].includes(j.status));
  const activeCount = dashboardData.data?.activeJobs ?? activeJobs.length;
  const completedCount = dashboardData.data?.completedJobs ?? jobs.filter((j) => j.status === 'completed').length;
  const pendingQuotesCount = dashboardData.data?.pendingQuotations ?? 0;
  const activeHandovers = (reservations.data ?? []).filter((item) => !['returned', 'cancelled'].includes(item.status));
  const attention = dashboard && provider ? computeProviderAttention(activeJobs, activeHandovers) : undefined;
  const fleetPreview = (fleet.data ?? []).slice(0, 2);
  const firstName = user?.name.split(' ')[0] ?? 'there';

  const openJobsTab = (showMine: boolean) => {
    if (dashboard) tabNav.navigate('Jobs', { mine: showMine });
    else setMine(showMine);
  };

  const renderJobCard = (j: Job) => {
    const tone = statusTone(j.status);
    const requestId = String(j.id);
    const activeJob = provider && !conversations && ['assigned', 'in_progress'].includes(j.status);
    const openJob = () => {
      if (activeJob) nav.navigate('ActiveJob', { requestId });
      else if (conversations) nav.navigate('Chat', { requestId });
      else nav.navigate('JobDetail', { requestId });
    };

    return (
      <Card key={j.id} style={s.card} onPress={activeJob ? undefined : openJob}>
        <View style={s.jobHeader}>
          <View style={[s.jobIcon, { backgroundColor: '#EEF4FF' }]}>
            <Icon name={categoryIcon(j.categoryName ?? '')} size={22} />
          </View>
          <View style={s.jobHeading}>
            <Text variant="labelMd" color={colors.secondary}>
              {j.categoryName ?? 'Service request'}
            </Text>
            <Text variant="headlineSm" numberOfLines={1}>
              {j.title}
            </Text>
          </View>
          <View style={[s.statusPill, { backgroundColor: tone.bg }]}>
            <Text variant="labelSm" color={tone.text}>
              {(j.status || 'open').replaceAll('_', ' ')}
            </Text>
          </View>
        </View>
        <Text color={colors.textSecondary} numberOfLines={2}>
          {j.description}
        </Text>
        <View style={s.jobMeta}>
          <Text variant="bodySm" color={colors.textMuted} style={styles.metaText} numberOfLines={1}>
            {j.address}
          </Text>
          <Text variant="bodySm" color={colors.textMuted}>
            {j.urgency} priority
          </Text>
        </View>
        <Button
          size="lg"
          label={conversations ? 'Open conversation' : activeJob ? 'Open active job' : 'View details'}
          trailingIcon="forward"
          onPress={openJob}
        />
        {activeJob && (
          <Button
            size="lg"
            variant="outline"
            label="View job details"
            onPress={() => nav.navigate('JobDetail', { requestId })}
          />
        )}
      </Card>
    );
  };

  return (
    <FeaturePage
      title={conversations ? 'Messages' : dashboard ? 'Provider workspace' : 'Jobs'}
      showBack={false}
      refresh={() => {
        void r.reload();
        if (dashboard && provider) {
          void dashboardData.reload();
          void reservations.reload();
          void fleet.reload();
          void popularServices.reload();
        }
      }}
      refreshing={r.loading}
    >
      {dashboard && provider ? (
        <>
          <View style={styles.providerHero}>
            <Image
              source={require('../../../../assets/generated-login-technician.png')}
              style={styles.providerHeroPhoto}
              resizeMode="cover"
              accessible={false}
            />
            <LinearGradient
              colors={['#0A2441', '#0A2441', 'rgba(10,36,65,0.82)', 'rgba(10,36,65,0.28)']}
              locations={[0, 0.36, 0.65, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.providerHeroContent}>
              <Text variant="labelSm" color="#B4F5ED" style={styles.eyebrow}>
                PROVIDER WORKSPACE
              </Text>
              <Text variant="headlineLg" color={colors.textInverse}>
                Hello, {firstName}.
              </Text>
              <View
                style={[
                  styles.availabilityBadge,
                  dashboardData.data?.available === false && styles.availabilityBadgeWarn,
                ]}
              >
                <Icon
                  name={dashboardData.data?.available === false ? 'pause' : 'availability'}
                  size={15}
                  color={dashboardData.data?.available === false ? '#774705' : '#00604F'}
                />
                <Text
                  variant="labelSm"
                  color={dashboardData.data?.available === false ? '#774705' : '#00604F'}
                >
                  {dashboardData.data?.available === false ? 'Unavailable' : 'Available for work'}
                </Text>
              </View>
            </View>
          </View>

          {dashboardData.data?.approvalStatus && dashboardData.data.approvalStatus !== 'approved' ? (
            <Notice
              text={
                dashboardData.data.approvalStatus === 'rejected'
                  ? 'Your provider account was not approved yet. Update your profile details or contact support.'
                  : 'Your provider account is pending admin approval. Customers will be able to find you once an admin approves your profile.'
              }
            />
          ) : null}

          <View style={styles.sectionBlock}>
            <SectionHeader
              title={attention ? 'Needs attention' : 'You’re all caught up'}
              actionLabel={attention ? 'Find jobs' : undefined}
              onActionPress={attention ? () => openJobsTab(false) : undefined}
            />
            {attention ? (
              <Card
                style={styles.priorityCard}
                onPress={() =>
                  attention.kind === 'reservation'
                    ? nav.navigate('Reservations')
                    : nav.navigate('ActiveJob', { requestId: attention.id })
                }
              >
                <View style={styles.priorityTopRow}>
                  {attention.photo ? (
                    <EquipmentPhoto url={attention.photo} name={attention.title} style={styles.priorityThumb} />
                  ) : (
                    <View style={styles.priorityWell}>
                      <Icon name={attention.icon} size={28} />
                    </View>
                  )}
                  <View style={styles.priorityBody}>
                    <View style={[styles.priorityBadge, attention.warn && styles.priorityBadgeWarn]}>
                      <Text variant="labelSm" color={attention.warn ? '#774705' : '#16478E'}>
                        {attention.statusLabel.toUpperCase()}
                      </Text>
                    </View>
                    <Text variant="headlineSm" numberOfLines={2}>
                      {attention.title}
                    </Text>
                    <Text variant="bodySm" color={colors.textMuted} numberOfLines={2}>
                      {attention.detail}
                    </Text>
                  </View>
                </View>
                <Button
                  size="md"
                  label={attention.actionLabel}
                  fullWidth
                  onPress={() =>
                    attention.kind === 'reservation'
                      ? nav.navigate('Reservations')
                      : nav.navigate('ActiveJob', { requestId: attention.id })
                  }
                />
              </Card>
            ) : (
              <Card style={s.card}>
                <Text color={colors.textSecondary}>
                  {reservations.error
                    ? 'No active jobs need attention. Rental requests could not be loaded.'
                    : 'No jobs or rentals need action right now. Browse local requests to find your next job.'}
                </Text>
                <View style={s.row}>
                  {reservations.error ? (
                    <Button size="md" variant="outline" label="Retry rentals" onPress={() => void reservations.reload()} />
                  ) : null}
                  <Button size="md" label="Find jobs" onPress={() => openJobsTab(false)} />
                </View>
              </Card>
            )}
          </View>

          <View style={styles.metricsRow}>
            {[
              { label: 'Active jobs', value: String(activeCount), icon: 'service-request' as IconName },
              { label: 'Completed', value: String(completedCount), icon: 'check' as IconName },
              { label: 'Pending quotes', value: String(pendingQuotesCount), icon: 'quotation' as IconName },
            ].map((m) => (
              <Card key={m.label} style={styles.metricTile}>
                <Icon name={m.icon} size={22} />
                <Text variant="headlineMd" color={colors.textPrimary}>
                  {m.value}
                </Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  {m.label}
                </Text>
              </Card>
            ))}
          </View>

          <View style={s.row}>
            <Card style={styles.metric}>
              <Text variant="labelSm" color={colors.textMuted}>EARNINGS</Text>
              <Text variant="headlineSm" color={colors.primary}>
                {dashboardData.data?.earnings != null ? formatCurrency(dashboardData.data.earnings) : '—'}
              </Text>
            </Card>
            <Card style={styles.metric}>
              <Text variant="labelSm" color={colors.textMuted}>RESPONSE RATE</Text>
              <Text variant="headlineSm" color={colors.secondary}>
                {dashboardData.data?.responseRate != null ? `${dashboardData.data.responseRate}%` : '—'}
              </Text>
            </Card>
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader title="Assigned work" actionLabel="My jobs" onActionPress={() => openJobsTab(true)} />
            {activeJobs.length ? (
              activeJobs.slice(0, 3).map(renderJobCard)
            ) : (
              <Card style={s.card}>
                <Text color={colors.textMuted}>No assigned jobs. New assignments will appear here.</Text>
              </Card>
            )}
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title="Your fleet"
              actionLabel="Manage fleet"
              onActionPress={() => tabNav.navigate('Equipment')}
            />
            {fleetPreview.length ? (
              <View style={styles.fleetGrid}>
                {fleetPreview.map((item) => (
                  <Card
                    key={item.id}
                    style={styles.fleetCard}
                    onPress={() => nav.navigate('EquipmentDetail', { equipmentId: String(item.id) })}
                  >
                    <View>
                      <EquipmentPhoto url={item.image_url} name={item.name} style={styles.fleetPhoto} />
                      <View style={styles.fleetBadge}>
                        <StatusBadge status={(item.status as EquipmentStatus) || 'available'} size="sm" />
                      </View>
                    </View>
                    <View style={styles.fleetCopy}>
                      <Text variant="labelLg" numberOfLines={2}>
                        {item.name}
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
              <Card style={s.card}>
                <Text color={colors.textMuted}>No equipment listed yet. Add tools to start accepting rentals.</Text>
                <Button size="md" label="Add equipment" icon="add" onPress={() => nav.navigate('EquipmentForm')} />
              </Card>
            )}
          </View>

          <View style={styles.sectionBlock}>
            <SectionHeader
              title="Equipment handovers"
              actionLabel="All reservations"
              onActionPress={() => nav.navigate('Reservations')}
            />
            {activeHandovers.length ? (
              activeHandovers.slice(0, 3).map((item) => (
                <Card key={item.id} style={s.card} onPress={() => nav.navigate('Reservations')}>
                  <View style={styles.handoverRow}>
                    <View style={[s.jobIcon, { backgroundColor: '#EEF4FF' }]}>
                      <Icon name="equipment-reservations" size={20} />
                    </View>
                    <View style={s.jobHeading}>
                      <Text variant="headlineSm" numberOfLines={1}>{item.equipment_name}</Text>
                      <Text variant="bodySm" color={colors.textMuted} numberOfLines={1}>
                        {formatShortDate(item.start_date)} → {formatShortDate(item.end_date)}
                        {item.renter_name ? ` · ${item.renter_name}` : ''}
                      </Text>
                    </View>
                    <View style={[s.statusPill, { backgroundColor: item.status === 'pending' ? '#FFF3DA' : '#E8F0FF' }]}>
                      <Text variant="labelSm" color={item.status === 'pending' ? '#774705' : '#16478E'}>
                        {reservationStatusLabel[item.status] ?? item.status.replaceAll('_', ' ')}
                      </Text>
                    </View>
                  </View>
                </Card>
              ))
            ) : (
              <Card style={styles.emptyCenter}>
                <StateArtwork kind="bookings" size={84} />
                <Text variant="headlineSm">No upcoming handovers</Text>
                <Text color={colors.textMuted} style={styles.centerText}>
                  Rental requests will appear here.
                </Text>
              </Card>
            )}
          </View>

          <Card style={styles.popularCard}>
            <View style={styles.popularHeading}>
              <Icon name="insights" size={22} />
              <View style={styles.availabilityText}>
                <Text variant="labelLg">Most popular services</Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  Live ranking from customer service requests.
                </Text>
              </View>
            </View>
            {popularServices.data?.length ? (
              <View style={styles.categoryChips}>
                {popularServices.data.map((service, index) => (
                  <Chip key={service.id} label={`${index + 1}. ${service.name} · ${service.requestCount}`} />
                ))}
              </View>
            ) : (
              <Text variant="bodySm" color={colors.textMuted}>
                Popularity will appear after customers create service requests.
              </Text>
            )}
          </Card>
        </>
      ) : (
        <>
          <View style={s.sectionIntro}>
            <Text variant="headlineSm">
              {conversations ? 'Stay connected' : provider ? 'Keep work moving' : 'Your service requests'}
            </Text>
            <Text color={colors.textMuted}>
              {conversations
                ? 'Open a conversation after a provider is selected.'
                : provider
                  ? 'Find local opportunities or follow jobs you already accepted.'
                  : 'Follow every request from first message to completion.'}
            </Text>
          </View>

          {provider && !conversations && (
            <View style={s.row}>
              <Chip label="Find jobs" selected={!mine} onPress={() => setMine(false)} />
              <Chip label="My jobs" selected={mine} onPress={() => setMine(true)} />
            </View>
          )}

          <Input
            label={conversations ? 'Search conversations' : 'Search jobs'}
            value={search}
            onChangeText={setSearch}
            leftIcon="search"
            rightIcon={search ? 'close' : undefined}
            onRightIconPress={() => setSearch('')}
          />

          {!!r.error && <Notice text={r.error} retry={() => void r.reload()} />}

          {!r.loading && !r.error && !jobs.length && (
            <Card style={s.card}>
              <StateArtwork kind={conversations ? 'messages' : 'results'} />
              <Text variant="headlineSm" style={styles.centerText}>
                {conversations ? 'No conversations yet' : 'No matching jobs yet'}
              </Text>
              <Text color={colors.textMuted} style={styles.centerText}>
                {conversations
                  ? 'Once a provider is selected, messages will appear here.'
                  : provider
                    ? 'Add service categories in your profile to improve matches.'
                    : 'Start by describing what needs fixing.'}
              </Text>
            </Card>
          )}

          {jobs.map(renderJobCard)}
        </>
      )}
    </FeaturePage>
  );
}

export function ProviderHomeScreen() {
  return <JobsScreen dashboard />;
}
export function ConversationsScreen() {
  return <JobsScreen conversations />;
}

const styles = StyleSheet.create({
  providerHero: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#0A2441',
    minHeight: 158,
    justifyContent: 'center',
    ...shadow.md,
  },
  providerHeroPhoto: { position: 'absolute', right: 0, top: 0, width: '72%', height: '100%' },
  providerHeroContent: { padding: 15, gap: spacing.sm, maxWidth: '86%' },
  eyebrow: { letterSpacing: 1.2 },
  availabilityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#E0F7ED',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  availabilityBadgeWarn: { backgroundColor: '#FFF3DA' },
  sectionBlock: { gap: spacing.sm },
  priorityCard: {
    gap: spacing.md,
    borderColor: '#B7CDEF',
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    padding: spacing.md,
  },
  priorityTopRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  priorityThumb: { width: 62, height: 60, borderRadius: 10 },
  priorityWell: {
    width: 62,
    height: 60,
    borderRadius: 10,
    backgroundColor: '#EDF4FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorityBody: { flex: 1, gap: 3 },
  priorityBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#E8F0FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  priorityBadgeWarn: { backgroundColor: '#FFF3DA' },
  metricsRow: { flexDirection: 'row', gap: spacing.sm },
  metricTile: { flex: 1, padding: spacing.md, gap: 4 },
  metric: { flex: 1, minWidth: 140, gap: 6 },
  fleetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  fleetCard: { width: '48.5%', padding: 0, overflow: 'hidden' },
  fleetPhoto: { height: 104, borderRadius: 0 },
  fleetBadge: { position: 'absolute', left: 8, top: 8 },
  fleetCopy: { padding: spacing.md, gap: 4 },
  handoverRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  emptyCenter: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.lg },
  availabilityText: { flex: 1, gap: 3 },
  popularCard: { gap: spacing.md },
  popularHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  categoryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metaText: { flex: 1 },
  centerText: { textAlign: 'center' },
});
