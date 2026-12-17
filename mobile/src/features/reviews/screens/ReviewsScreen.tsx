import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import type { RootStackParamList } from '@/navigation/types';
import { http } from '@/services/api/client';
import { toApiError } from '@/services/api/helpers';
import { useAppSelector } from '@/store/hooks';
import { selectUser } from '@/store/sessionSlice';

interface Review {
  id: number;
  reviewerId: number;
  rating: number;
  comment?: string;
}

export default function ReviewsScreen({ route }: NativeStackScreenProps<RootStackParamList, 'Reviews'>) {
  const url = route.params.reservationId
    ? `/reviews/reservation/${route.params.reservationId}`
    : `/reviews/request/${route.params.requestId}`;
  const r = useRemote<Review[]>(url);
  const user = useAppSelector(selectUser);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function submit() {
    setBusy(true);
    try {
      await http.post(url, { rating, comment });
      setMessage('Thank you. Your review has been saved.');
      await r.reload();
    } catch (e) {
      setMessage(toApiError(e).message);
    } finally {
      setBusy(false);
    }
  }

  const interaction = route.params.reservationId ? 'returned equipment' : 'completed service job';
  const alreadyReviewed = r.data?.some((x) => String(x.reviewerId) === user?.id);

  return (
    <FeaturePage title="Leave a review" refresh={() => void r.reload()} refreshing={r.loading}>
      <Text color={colors.textSecondary}>Share an honest review of this {interaction}.</Text>
      {!!r.error && <Notice text={r.error} retry={() => void r.reload()} />}

      {!r.loading && !r.error && !alreadyReviewed && (
        <Card style={s.card}>
          <Text variant="headlineSm">How did it go?</Text>
          <View style={styles.stars} accessibilityRole="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => {
              const selected = n <= rating;
              return (
                <Pressable
                  key={n}
                  accessibilityRole="radio"
                  accessibilityLabel={`${n} of 5 stars`}
                  accessibilityState={{ checked: rating === n }}
                  onPress={() => setRating(n)}
                  style={[styles.starBtn, selected && styles.starBtnActive]}
                >
                  <Text variant="headlineMd" color={selected ? '#8B5900' : '#875600'}>
                    {selected ? '★' : '☆'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Input
            label="Feedback (optional)"
            placeholder="What went well? What could improve?"
            multiline
            maxLength={2000}
            value={comment}
            onChangeText={setComment}
          />
          <Button size="lg" label="Publish review" loading={busy} onPress={() => void submit()} />
        </Card>
      )}

      {!!message && <Notice text={message} />}

      {r.data?.map((x) => (
        <Card key={x.id} style={s.card}>
          <View style={styles.reviewHeader}>
            <Text variant="headlineSm">{x.rating} / 5 stars</Text>
            <Text color="#8B5900">{'★'.repeat(x.rating)}{'☆'.repeat(Math.max(0, 5 - x.rating))}</Text>
          </View>
          <Text color={colors.textSecondary}>{x.comment || 'No comment supplied.'}</Text>
        </Card>
      ))}
    </FeaturePage>
  );
}

const styles = StyleSheet.create({
  stars: { flexDirection: 'row', gap: spacing.xs, paddingVertical: spacing.xs },
  starBtn: {
    width: 46,
    height: 46,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBtnActive: { backgroundColor: '#FFF0CE' },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
