import React, { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { View } from 'react-native';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import Card from '@/components/ui/Card';
import Text from '@/components/ui/Text';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { colors } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';

interface Notification { id: number; type: string; requestId?: string | null; title: string; body: string; read: boolean; createdAt: string; }
type Filter = 'all' | 'jobs' | 'quotes' | 'equipment' | 'messages';

export default function NotificationCenterScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const r = useRemote<Notification[]>('/notifications');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number>();
  const [filter, setFilter] = useState<Filter>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const unread = r.data?.filter(n => !n.read).length ?? 0;
  async function read(id: number) { setBusy(id); setError(''); try { await http.post(`/notifications/${id}/read`); await r.reload(); } catch (e) { setError(toApiError(e).message); } finally { setBusy(undefined); } }
  const isRental = (n: Notification) => /equipment|reservation|rental/.test(n.type);
  async function open(n: Notification) {
    if (!n.read) await read(n.id);
    if (isRental(n)) navigation.navigate('Reservations');
    else if (n.requestId) {
      if (n.type === 'message_received') navigation.navigate('Chat', { requestId: n.requestId });
      else if (n.type === 'quote_received') navigation.navigate('QuotationComparison', { requestId: n.requestId });
      else navigation.navigate('JobDetail', { requestId: n.requestId });
    }
  }
  async function readAll() { setMarkingAll(true); setError(''); try { await http.post('/notifications/read-all'); await r.reload(); } catch (e) { setError(toApiError(e).message); } finally { setMarkingAll(false); } }
  const keyword: Record<Exclude<Filter, 'all'>, string> = { jobs: 'job', quotes: 'quote', equipment: 'equipment', messages: 'message' };
  const filtered = (r.data ?? []).filter((n) => filter === 'all' || `${n.type} ${n.title} ${n.body}`.toLowerCase().includes(keyword[filter]));
  return <FeaturePage title="Notifications" refresh={() => void r.reload()} refreshing={r.loading}>
    <View style={s.hero}><View style={s.heroIcon}><Icon name="notifications-none" size={22} color={colors.primary} /></View><Text variant="headlineMd" color={colors.textInverse}>Stay in the loop</Text><Text color={colors.borderStrong}>Important updates about requests, quotes, bookings and messages.</Text><View style={s.statusPill}><Text variant="labelSm" color={colors.primary}>{unread} unread {unread === 1 ? 'update' : 'updates'}</Text></View></View>
    <View style={s.row}>{(['all', 'jobs', 'quotes', 'equipment', 'messages'] as Filter[]).map((value) => <Button key={value} size="sm" label={value[0].toUpperCase() + value.slice(1)} variant={filter === value ? 'primary' : 'outline'} onPress={() => setFilter(value)} />)}</View>
    {unread > 0 ? <Button size="lg" variant="outline" label="Mark all as read" loading={markingAll} onPress={() => void readAll()} /> : null}
    {!!(r.error || error) && <Notice text={r.error || error} retry={() => void r.reload()} />}
    {!r.loading && !r.error && !r.data?.length && <Notice text="You're all caught up. New job and quotation updates will appear here." />}
    {filtered.map(n => <Card key={n.id} style={[s.card, !n.read && { borderColor: colors.primary, borderWidth: 2 }]}><View style={s.jobHeader}><View style={[s.jobIcon, { backgroundColor: n.read ? colors.surfaceLow : colors.primaryLight }]}><Icon name={n.read ? 'notifications-none' : 'mark-email-unread'} size={19} color={n.read ? colors.textMuted : colors.primary} /></View><View style={s.jobHeading}><Text variant="headlineSm">{n.title}</Text><Text variant="bodySm" color={colors.textMuted}>{new Date(n.createdAt).toLocaleString()}</Text></View></View><Text color={colors.textSecondary}>{n.body}</Text>{(n.requestId || isRental(n)) ? <Button label="Open update" loading={busy === n.id} onPress={() => void open(n)} /> : null}{!n.read && <Button size="lg" variant="outline" loading={busy === n.id} label="Mark as read" onPress={() => void read(n.id)} />}</Card>)}
  </FeaturePage>;
}
