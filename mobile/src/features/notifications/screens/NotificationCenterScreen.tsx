import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import StateArtwork from '@/components/common/StateArtwork';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import type { RootStackParamList } from '@/navigation/types';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';

interface Notification {
  id: number;
  type: string;
  requestId?: string | null;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

type Filter = 'all' | 'jobs' | 'quotes' | 'equipment' | 'messages';

export default function NotificationCenterScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const r = useRemote<Notification[]>('/notifications');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number>();
  const [filter, setFilter] = useState<Filter>('all');
  const [markingAll, setMarkingAll] = useState(false);

  const unread = r.data?.filter((n) => !n.read).length ?? 0;

  async function read(id: number) {
    setBusy(id);
    setError('');
    try {
      await http.post(`/notifications/${id}/read`);
      await r.reload();
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setBusy(undefined);
    }
  }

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

  async function readAll() {
    setMarkingAll(true);
    setError('');
    try {
      await http.post('/notifications/read-all');
      await r.reload();
    } catch (e) {
      setError(toApiError(e).message);
    } finally {
      setMarkingAll(false);
    }
  }

  const keyword: Record<Exclude<Filter, 'all'>, string> = {
    jobs: 'job',
    quotes: 'quote',
    equipment: 'equipment',
    messages: 'message',
  };

  const filtered = (r.data ?? []).filter(
    (n) => filter === 'all' || `${n.type} ${n.title} ${n.body}`.toLowerCase().includes(keyword[filter]),
  );

  return (
    <FeaturePage title="Notifications" refresh={() => void r.reload()} refreshing={r.loading}>
      <Text color={colors.textSecondary}>
        {unread} unread · Updates across requests, quotes, equipment, and messages.
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {(['all', 'jobs', 'quotes', 'equipment', 'messages'] as Filter[]).map((value) => (
          <Chip
            key={value}
            label={value[0].toUpperCase() + value.slice(1)}
            selected={filter === value}
            onPress={() => setFilter(value)}
          />
        ))}
      </ScrollView>

      {unread > 0 ? (
        <Button
          size="md"
          variant="outline"
          label="Mark all as read"
          loading={markingAll}
          onPress={() => void readAll()}
        />
      ) : null}

      {!!(r.error || error) && <Notice text={r.error || error} retry={() => void r.reload()} />}

      {!r.loading && !r.error && !filtered.length ? (
        <Card style={styles.empty}>
          <StateArtwork kind="bookings" size={88} />
          <Text variant="headlineSm">You’re all caught up</Text>
          <Text color={colors.textMuted} style={styles.center}>
            New updates will appear here.
          </Text>
        </Card>
      ) : null}

      {filtered.map((n) => (
        <Card
          key={n.id}
          style={[s.card, !n.read && styles.unreadCard]}
          onPress={n.requestId || isRental(n) ? () => void open(n) : undefined}
        >
          <View style={s.jobHeader}>
            <View style={[s.jobIcon, { backgroundColor: n.read ? colors.surfaceLow : colors.primaryLight }]}>
              <Icon
                name={n.read ? 'notifications-none' : 'notification'}
                size={19}
                color={n.read ? colors.textMuted : colors.primary}
              />
            </View>
            <View style={s.jobHeading}>
              <Text variant="headlineSm">{n.title}</Text>
              <Text variant="bodySm" color={colors.textMuted}>
                {new Date(n.createdAt).toLocaleString()}
              </Text>
            </View>
            {!n.read ? (
              <View style={styles.unreadPill}>
                <Text variant="labelSm" color="#16478E">Unread</Text>
              </View>
            ) : null}
          </View>
          <Text color={colors.textSecondary}>{n.body}</Text>
          <View style={s.row}>
            {n.requestId || isRental(n) ? (
              <Button label="Open update" size="sm" loading={busy === n.id} onPress={() => void open(n)} />
            ) : null}
            {!n.read ? (
              <Button
                size="sm"
                variant="outline"
                loading={busy === n.id}
                label="Mark as read"
                onPress={() => void read(n.id)}
              />
            ) : null}
          </View>
        </Card>
      ))}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.sm, paddingVertical: 2 },
  empty: { alignItems: 'center', gap: spacing.xs, padding: spacing.xl },
  center: { textAlign: 'center' },
  unreadCard: { borderColor: colors.primary, borderWidth: 1.5 },
  unreadPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: '#E8F0FF',
  },
});
