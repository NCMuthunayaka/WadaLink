import React from 'react';
import { Image, ScrollView, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Chip from '@/components/ui/Chip';
import Rating from '@/components/ui/Rating';
import Text from '@/components/ui/Text';
import FeaturePage, { Notice, s } from '@/components/common/FeaturePage';
import LoadingState from '@/components/common/LoadingState';
import { colors, spacing } from '@/constants/theme';
import { useRemote } from '@/hooks/useRemote';
import type { RootStackParamList } from '@/navigation/types';
import { formatCurrency } from '@/utils/format';
import { resolveMediaUrl, type UploadedMedia } from '@/services/api/media';

interface PublicProviderProfile {
  providerId: number;
  name: string;
  businessName: string | null;
  bio: string | null;
  experienceYears: number;
  hourlyRate: number | null;
  serviceRadiusKm: number;
  categories: { id: string; name: string; description?: string | null }[];
  rating: number | null;
  averageRating: number | null;
  reviewCount: number;
  ratingDistribution: Record<string, number>;
  reviews: { rating: number; comment: string; createdAt: string }[];
}

export default function PublicProviderProfileScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'PublicProviderProfile'>) {
  const { providerId, requestId } = route.params;
  const profile = useRemote<PublicProviderProfile>(`/users/providers/${providerId}`);
  const gallery = useRemote<UploadedMedia[]>(`/media/providers/${providerId}`);
  const item = profile.data;

  return (
    <FeaturePage
      title="Provider profile"
      refresh={() => void profile.reload()}
      refreshing={profile.loading}
    >
      {!!profile.error && <Notice text={profile.error} retry={() => void profile.reload()} />}
      {profile.loading && !item ? <LoadingState label="Loading provider profile…" /> : null}
      {item ? (
        <>
          <Card variant="dark" style={s.hero}>
            <View style={styles.identity}>
              <Avatar name={item.name} size={64} verified />
              <View style={styles.identityText}>
                <Text variant="headlineMd" color={colors.textInverse}>{item.name}</Text>
                {item.businessName ? (
                  <Text variant="bodyMd" color={colors.borderStrong}>{item.businessName}</Text>
                ) : null}
                {item.rating !== null ? (
                  <Rating value={item.rating} count={item.reviewCount} size={14} />
                ) : (
                  <Text variant="bodySm" color={colors.borderStrong}>No reviews yet</Text>
                )}
              </View>
            </View>
          </Card>

          {item.reviewCount > 0 ? (
            <Card style={s.card}>
              <Text variant="headlineSm">Customer feedback</Text>
              <Text color={colors.textSecondary}>
                {item.averageRating?.toFixed(2)} average from {item.reviewCount} reviews
              </Text>
              {[5, 4, 3, 2, 1].map((stars) => (
                <Text key={stars} variant="bodySm" color={colors.textSecondary}>
                  {stars} stars · {item.ratingDistribution[String(stars)] ?? 0}
                </Text>
              ))}
              {item.reviews.map((review, index) => (
                <View key={`${review.createdAt}-${index}`} style={styles.review}>
                  <Text variant="labelMd">{review.rating} / 5 stars</Text>
                  <Text color={colors.textSecondary}>{review.comment}</Text>
                  <Text variant="bodySm" color={colors.textMuted}>
                    {new Date(review.createdAt).toLocaleDateString()}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          <Card style={s.card}>
            <Text variant="headlineSm">About</Text>
            <Text color={colors.textSecondary}>
              {item.bio?.trim() || 'This provider has not added a service description yet.'}
            </Text>
            <View style={styles.facts}>
              <View style={styles.factRow}>
                <Text color={colors.textMuted}>Experience</Text>
                <Text variant="labelLg">{item.experienceYears} years</Text>
              </View>
              <View style={styles.factRow}>
                <Text color={colors.textMuted}>Service radius</Text>
                <Text variant="labelLg">{item.serviceRadiusKm} km</Text>
              </View>
              {item.hourlyRate !== null ? (
                <View style={[styles.factRow, styles.factRowLast]}>
                  <Text color={colors.textMuted}>Hourly rate</Text>
                  <Text variant="labelLg" color={colors.primary}>{formatCurrency(item.hourlyRate)} / hr</Text>
                </View>
              ) : null}
            </View>
          </Card>

          <Card style={s.card}>
            <Text variant="headlineSm">Services offered</Text>
            {item.categories.length ? (
              <View style={styles.categories}>
                {item.categories.map((category) => (
                  <Chip key={category.id} label={category.name} />
                ))}
              </View>
            ) : (
              <Text color={colors.textMuted}>No service categories are listed.</Text>
            )}
          </Card>

          {gallery.data?.length ? (
            <Card style={s.card}>
              <Text variant="headlineSm">Recent work</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
                {gallery.data.map((photo) => (
                  <Image
                    key={photo.id}
                    source={{ uri: resolveMediaUrl(photo.url) }}
                    style={styles.galleryImage}
                    accessibilityLabel="Provider service photo"
                  />
                ))}
              </ScrollView>
            </Card>
          ) : null}

          {requestId ? (
            <Button
              size="lg"
              label="Compare quotations"
              icon="compare-arrows"
              onPress={() => navigation.navigate('QuotationComparison', { requestId })}
            />
          ) : null}
        </>
      ) : null}
    </FeaturePage>
  );
}

const styles = {
  identity: { flexDirection: 'row' as const, alignItems: 'center' as const, gap: spacing.md },
  identityText: { flex: 1, gap: spacing.xs },
  facts: { paddingTop: spacing.xs },
  factRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  factRowLast: { borderBottomWidth: 0 },
  categories: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm },
  gallery: { gap: spacing.sm },
  galleryImage: { width: 176, height: 144, borderRadius: 12, backgroundColor: colors.surfaceLow },
  review: { gap: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm },
};
