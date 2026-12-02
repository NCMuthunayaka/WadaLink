import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Card from '@/components/ui/Card';
import Icon, { type IconName } from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { AuthStackParamList } from '@/navigation/types';
import type { AuthRole } from '@/types/auth';
import AuthLayout, { AuthFooter } from '../components/AuthLayout';

interface RoleOption {
  role: AuthRole;
  icon: IconName;
  title: string;
  subtitle: string;
  description: string;
  features: { icon: IconName; label: string }[];
}

const OPTIONS: RoleOption[] = [
  {
    role: 'customer',
    icon: 'home-repair-service',
    title: 'Rent or find help',
    subtitle: 'Homeowners & businesses',
    description: 'Rent equipment or compare service quotes.',
    features: [
      { icon: 'auto-awesome', label: 'Smart matching' },
      { icon: 'event', label: 'Booking updates' },
    ],
  },
  {
    role: 'provider',
    icon: 'engineering',
    title: 'Offer equipment or services',
    subtitle: 'Tradespeople & equipment owners',
    description: 'Get local jobs and rent out your equipment.',
    features: [
      { icon: 'work', label: 'Local job quotes' },
      { icon: 'handyman', label: 'Equipment rentals' },
    ],
  },
];

export default function RoleSelectionScreen({
  navigation,
}: NativeStackScreenProps<AuthStackParamList, 'RoleSelection'>) {
  return (
    <AuthLayout title="How can we help?" subtitle="Choose how you want to use WadaLink." photographic={false}>
      {OPTIONS.map((option) => {
        return (
          <Card key={option.role} style={styles.roleCard} onPress={() => navigation.navigate('Register', { role: option.role })}>
            <View style={styles.cardHeader}>
              <View style={styles.iconWrap}>
                <Icon name={option.icon} size={26} color={colors.primary} />
              </View>
              <View style={styles.headerText}>
                <Text variant="headlineSm">{option.title}</Text>
                <Text variant="bodySm" color={colors.textMuted}>
                  {option.subtitle}
                </Text>
              </View>
              <Icon name="arrow-forward" size={22} color={colors.primary} />
            </View>
            <Text variant="bodyMd" color={colors.textSecondary} style={styles.description}>
              {option.description}
            </Text>
            {option.features.map((feature) => (
              <View key={feature.label} style={styles.feature}>
                <Icon name={feature.icon} size={16} color={colors.secondary} />
                <Text variant="labelMd" color={colors.textSecondary} style={styles.featureLabel}>
                  {feature.label}
                </Text>
              </View>
            ))}
          </Card>
        );
      })}

      <AuthFooter
        text="Already have an account?"
        action="Sign In"
        onPress={() => navigation.navigate('Login', { role: 'customer' })}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  roleCard: { borderWidth: 0, backgroundColor: 'rgba(255,255,255,0.3)', shadowOpacity: 0, elevation: 0 },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
  },
  headerText: { flex: 1, marginLeft: spacing.md },
  description: { marginTop: spacing.md, marginBottom: spacing.sm },
  feature: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  featureLabel: { marginLeft: spacing.sm },
});
