<<<<<<< HEAD
import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import Card from '@/components/ui/Card';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Text from '@/components/ui/Text';
import { colors, spacing } from '@/constants/theme';
import { http } from '@/services/api/client';
import type { AppNotification } from '@/types/notification';

export default function NotificationCenterScreen() {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [error, setError] = useState(false);
  useEffect(() => { void http.get<AppNotification[]>('/notifications').then((r) => setItems(r.data)).catch(() => setError(true)); }, []);
  return <View style={styles.root}><ScreenHeader title="Notifications" /><FlatList data={items} keyExtractor={(item) => item.id} contentContainerStyle={styles.list} ListHeaderComponent={<View style={styles.intro}><Text variant="headlineMd">Stay in the loop</Text><Text variant="bodyMd" color={colors.textSecondary}>Quotation updates, provider responses, and job activity appear here.</Text></View>} ListEmptyComponent={<Card style={styles.empty}><Icon name={error ? 'error-outline' : 'notifications-none'} size={32} color={error ? colors.danger : colors.secondary} /><Text variant="headlineSm">{error ? 'Notifications unavailable' : 'You’re all caught up'}</Text><Text variant="bodyMd" color={colors.textMuted}>{error ? 'Pull to refresh and try again.' : 'New quotation and job updates will appear here.'}</Text></Card>} renderItem={({ item }) => <Card style={[styles.item, !item.read && styles.unread]}><View style={styles.icon}><Icon name="notifications" size={20} color={colors.secondary} /></View><View style={styles.copy}><Text variant="labelLg">{item.title}</Text><Text variant="bodyMd" color={colors.textSecondary}>{item.body}</Text><Text variant="bodySm" color={colors.textMuted}>{new Date(item.createdAt).toLocaleDateString()}</Text></View></Card>} />;</View>;
}

const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: colors.bg }, list: { padding: spacing.base, gap: spacing.md }, intro: { gap: spacing.sm, marginBottom: spacing.sm }, item: { flexDirection: 'row', gap: spacing.md }, unread: { borderColor: colors.secondary, borderWidth: 1.5 }, icon: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, gap: spacing.xs }, empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl } });
=======
import React, { useState } from 'react';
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

interface Notification { id: number; title: string; body: string; read: boolean; createdAt: string; }
type Filter = 'all' | 'jobs' | 'quotes' | 'equipment' | 'messages';

export default function NotificationCenterScreen() {
  const r = useRemote<Notification[]>('/notifications');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number>();
  const [filter, setFilter] = useState<Filter>('all');
  const [markingAll, setMarkingAll] = useState(false);
  const unread = r.data?.filter(n => !n.read).length ?? 0;
  async function read(id: number) { setBusy(id); setError(''); try { await http.post(`/notifications/${id}/read`); await r.reload(); } catch (e) { setError(toApiError(e).message); } finally { setBusy(undefined); } }
  async function readAll() { setMarkingAll(true); setError(''); try { await http.post('/notifications/read-all'); await r.reload(); } catch (e) { setError(toApiError(e).message); } finally { setMarkingAll(false); } }
  const keyword: Record<Exclude<Filter, 'all'>, string> = { jobs: 'job', quotes: 'quote', equipment: 'equipment', messages: 'message' };
  const filtered = (r.data ?? []).filter((n) => filter === 'all' || `${n.title} ${n.body}`.toLowerCase().includes(keyword[filter]));
  return <FeaturePage title="Notifications" refresh={() => void r.reload()} refreshing={r.loading}>
    <View style={s.hero}><View style={s.heroIcon}><Icon name="notifications-none" size={22} color={colors.primary} /></View><Text variant="headlineMd" color={colors.textInverse}>Stay in the loop</Text><Text color={colors.borderStrong}>Important updates about requests, quotes, bookings and messages.</Text><View style={s.statusPill}><Text variant="labelSm" color={colors.primary}>{unread} unread {unread === 1 ? 'update' : 'updates'}</Text></View></View>
    <View style={s.row}>{(['all', 'jobs', 'quotes', 'equipment', 'messages'] as Filter[]).map((value) => <Button key={value} size="sm" label={value[0].toUpperCase() + value.slice(1)} variant={filter === value ? 'primary' : 'outline'} onPress={() => setFilter(value)} />)}</View>
    {unread > 0 ? <Button size="lg" variant="outline" label="Mark all as read" loading={markingAll} onPress={() => void readAll()} /> : null}
    {!!(r.error || error) && <Notice text={r.error || error} retry={() => void r.reload()} />}
    {!r.loading && !r.error && !r.data?.length && <Notice text="You're all caught up. New job and quotation updates will appear here." />}
    {filtered.map(n => <Card key={n.id} style={[s.card, !n.read && { borderColor: colors.primary, borderWidth: 2 }]}><View style={s.jobHeader}><View style={[s.jobIcon, { backgroundColor: n.read ? colors.surfaceLow : colors.primaryLight }]}><Icon name={n.read ? 'notifications-none' : 'mark-email-unread'} size={19} color={n.read ? colors.textMuted : colors.primary} /></View><View style={s.jobHeading}><Text variant="headlineSm">{n.title}</Text><Text variant="bodySm" color={colors.textMuted}>{new Date(n.createdAt).toLocaleString()}</Text></View></View><Text color={colors.textSecondary}>{n.body}</Text>{!n.read && <Button size="lg" variant="outline" loading={busy === n.id} label="Mark as read" onPress={() => void read(n.id)} />}</Card>)}
  </FeaturePage>;
}
>>>>>>> origin/develop
