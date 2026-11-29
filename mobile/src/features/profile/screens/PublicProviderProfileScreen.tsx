import React from 'react';
import { View } from 'react-native';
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
  reviewCount: number;
}

export default function PublicProviderProfileScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStackParamList, 'PublicProviderProfile'>) {
  const { providerId, requestId } = route.params;
  const profile = useRemote<PublicProviderProfile>(`/users/providers/${providerId}`);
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

          <Card style={s.card}>
            <Text variant="headlineSm">About this provider</Text>
            <Text color={colors.textSecondary}>
              {item.bio?.trim() || 'This provider has not added a service description yet.'}
            </Text>
            <View style={styles.facts}>
              <Text variant="labelMd">{item.experienceYears} years of experience</Text>
              <Text variant="labelMd">{item.serviceRadiusKm} km service radius</Text>
              {item.hourlyRate !== null ? (
                <Text variant="labelMd">{formatCurrency(item.hourlyRate)} / hour</Text>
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
  facts: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderStrong },
  categories: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm },
};
