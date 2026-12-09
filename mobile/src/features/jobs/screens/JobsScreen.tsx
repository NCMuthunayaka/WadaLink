import StateArtwork from '@/components/common/StateArtwork';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Chip from '@/components/ui/Chip';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';
import type { RootStackParamList } from '@/navigation/types';

export interface Job { id: string; title: string; description: string; status: string; urgency: string; address: string; latitude?: number | null; longitude?: number | null; selectedProviderId?: string; canQuote?: boolean; budgetMax?: number; categoryName?: string; }
interface ProviderDashboard { activeJobs?: number; completedJobs?: number; pendingQuotations?: number; responseRate?: number; earnings?: number; available?: boolean; }

const statusTone = (status: string) => {
  if (['completed', 'closed'].includes(status)) return { bg: colors.successLight, text: colors.success, icon: 'check-circle' as const };
  if (['assigned', 'in_progress'].includes(status)) return { bg: colors.primaryLight, text: colors.primary, icon: 'work' as const };
  if (['cancelled', 'rejected'].includes(status)) return { bg: colors.dangerLight, text: colors.danger, icon: 'close' as const };
  return { bg: colors.warningLight, text: colors.warningText, icon: 'schedule' as const };
};

export default function JobsScreen({ dashboard = false, conversations = false }: { dashboard?: boolean; conversations?: boolean }) {
  const user = useAppSelector(selectUser);
  const provider = user?.role === 'provider';
  const [mine, setMine] = useState(dashboard || conversations);
  const [search, setSearch] = useState('');
  const nav = useNavigation<NavigationProp<RootStackParamList>>();
  const r = useRemote<Job[]>(provider ? (mine ? '/providers/my-jobs' : '/providers/jobs') : '/requests');
  const dashboardData = useRemote<ProviderDashboard>(dashboard && provider ? '/providers/dashboard' : null);
  const popularServices = useRemote<{ id: string; name: string; requestCount: number; sharePercent: number }[]>(dashboard && provider ? '/requests/popular-categories?limit=10' : null);
  const jobs = (r.data ?? []).filter(j => (!conversations || provider || !!j.selectedProviderId) && `${j.title} ${j.categoryName ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  const activeCount = jobs.filter(j => ['assigned', 'in_progress'].includes(j.status)).length;
  const completedCount = jobs.filter(j => j.status === 'completed').length;

  return <FeaturePage title={conversations ? 'Messages' : dashboard ? 'Your working day' : 'Jobs'} refresh={() => void r.reload()} refreshing={r.loading}>
    {dashboard && <><View style={s.hero}><View style={s.heroIcon}><Icon name="work" size={22} color={colors.primary} /></View><Text variant="headlineMd" color={colors.textInverse}>Welcome back, {user?.name}</Text><Text color={colors.borderStrong}>{activeCount} active {activeCount === 1 ? 'job' : 'jobs'} · {completedCount} completed</Text><Button size="lg" label="Open notifications" icon="notifications-none" variant="secondary" onPress={() => nav.navigate('Notifications')} /></View><View style={s.row}><Card style={styles.metric}><Text variant="labelSm" color={colors.textMuted}>EARNINGS</Text><Text variant="headlineSm" color={colors.primary}>{dashboardData.data?.earnings != null ? `$${dashboardData.data.earnings}` : '—'}</Text></Card><Card style={styles.metric}><Text variant="labelSm" color={colors.textMuted}>RESPONSE RATE</Text><Text variant="headlineSm" color={colors.secondary}>{dashboardData.data?.responseRate != null ? `${dashboardData.data.responseRate}%` : '—'}</Text></Card></View><Card style={styles.availability}><Icon name={dashboardData.data?.available === false ? 'pause-circle-outline' : 'check-circle'} size={20} color={dashboardData.data?.available === false ? colors.warningText : colors.secondary} /><View style={styles.availabilityText}><Text variant="labelLg">{dashboardData.data?.available === false ? 'Currently unavailable' : 'Available for new jobs'}</Text><Text variant="bodySm" color={colors.textSecondary}>{dashboardData.data?.pendingQuotations ?? 0} pending quotations · Keep your profile updated to improve matches.</Text></View></Card></>}
    {dashboard && provider ? <Card style={styles.popularCard}><View style={styles.popularHeading}><Icon name="local-fire-department" size={20} color={colors.warningText} /><View style={styles.availabilityText}><Text variant="labelLg">Most popular services</Text><Text variant="bodySm" color={colors.textSecondary}>Live ranking from customer service requests.</Text></View></View>{popularServices.data?.length ? <View style={styles.categoryChips}>{popularServices.data.map((service, index) => <Chip key={service.id} label={`${index + 1}. ${service.name} · ${service.requestCount}`} icon="trending-up" />)}</View> : <Text variant="bodySm" color={colors.textMuted}>Popularity will appear after customers create service requests.</Text>}</Card> : null}
    <View style={s.sectionIntro}><Text variant="headlineSm">{conversations ? 'Stay connected' : provider ? 'Keep work moving' : 'Your service requests'}</Text><Text color={colors.textSecondary}>{conversations ? 'Open a conversation after a provider is selected.' : provider ? 'Find local opportunities or follow jobs you already accepted.' : 'Follow every request from first message to completion.'}</Text></View>
    {provider && !conversations && <View style={s.row}><Button size="lg" label="Find jobs" variant={mine ? 'outline' : 'primary'} onPress={() => setMine(false)} /><Button size="lg" label="My jobs" variant={mine ? 'primary' : 'outline'} onPress={() => setMine(true)} /></View>}
    <Input label={conversations ? 'Search conversations' : 'Search jobs'} value={search} onChangeText={setSearch} leftIcon="search" />
    {!!r.error && <Notice text={r.error} retry={() => void r.reload()} />}
    {!r.loading && !r.error && !jobs.length && <Card style={s.card}><StateArtwork kind={conversations ? 'messages' : 'results'} /><Text variant="headlineSm">{conversations ? 'No conversations yet' : 'No matching jobs yet'}</Text><Text color={colors.textSecondary}>{conversations ? 'Once a provider is selected, messages will appear here.' : provider ? 'Add service categories in your profile to improve matches.' : 'Start by describing what needs fixing.'}</Text></Card>}
    {jobs.map(j => {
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
            <View style={[s.jobIcon, { backgroundColor: tone.bg }]}>
              <Icon name={tone.icon} size={20} color={tone.text} />
            </View>
            <View style={s.jobHeading}>
              <Text variant="labelMd" color={colors.secondary}>{j.categoryName ?? 'Service request'}</Text>
              <Text variant="headlineSm" numberOfLines={1}>{j.title}</Text>
            </View>
            <View style={[s.statusPill, { backgroundColor: tone.bg }]}>
              <Text variant="labelSm" color={tone.text}>{(j.status || 'open').replaceAll('_', ' ')}</Text>
            </View>
          </View>
          <Text color={colors.textSecondary} numberOfLines={2}>{j.description}</Text>
          <View style={s.jobMeta}>
            <Text variant="bodySm" color={colors.textMuted}>{j.address}</Text>
            <Text variant="bodySm" color={colors.textMuted}>{j.urgency} priority</Text>
          </View>
          <Button
            size="lg"
            label={conversations ? 'Open conversation' : activeJob ? 'Open active job' : 'View details'}
            trailingIcon="arrow-forward"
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
    })}
  </FeaturePage>;
}

export function ProviderHomeScreen() { return <JobsScreen dashboard />; }
export function ConversationsScreen() { return <JobsScreen conversations />; }

const styles = { metric: { flex: 1, gap: 6 }, availability: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: spacing.sm }, availabilityText: { flex: 1, gap: 3 }, popularCard: { gap: spacing.md }, popularHeading: { flexDirection: 'row' as const, alignItems: 'flex-start' as const, gap: spacing.sm }, categoryChips: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm } };
