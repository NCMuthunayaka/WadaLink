import React from 'react';
<<<<<<< HEAD
<<<<<<< HEAD
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
=======
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
>>>>>>> origin/develop
=======
import { ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  topRight?: React.ReactNode;
  children: React.ReactNode;
  photographic?: boolean;
}

export default function AuthLayout({ title, subtitle, topRight, children, photographic = true }: AuthLayoutProps) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ImageBackground source={photographic ? require('../../../../assets/generated-login-technician.png') : undefined} style={[styles.background, !photographic && { backgroundColor: colors.bg }]} resizeMode="cover">
        <StatusBar style={photographic ? 'light' : 'dark'} />
        {photographic && <LinearGradient colors={['rgba(15,23,42,0.7)', 'rgba(15,23,42,0.12)', 'rgba(15,23,42,0.45)']} locations={[0, 0.35, 1]} style={StyleSheet.absoluteFill} />}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <View style={styles.topRow}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Icon name="handyman" size={22} color={colors.onPrimary} />
          </View>
          <Text variant="headlineSm" color={photographic ? colors.onPrimary : colors.textPrimary}>WadaLink</Text>
        </View>
        {topRight}
        </View>

<<<<<<< HEAD
<<<<<<< HEAD
=======
        <View style={styles.imageWrap}>
          <Image
            source={require('../../../../assets/wedalink-hero.png')}
            style={styles.heroImage}
            resizeMode="cover"
            accessibilityLabel="A WedaLink home-service professional"
          />
          <View style={styles.imageBadge}>
            <Icon name="verified" size={15} color={colors.secondary} />
            <Text variant="labelSm" color={colors.secondary}>TRUSTED LOCAL PROFESSIONALS</Text>
          </View>
        </View>

        <View style={styles.trustRow}>
          <View style={styles.trustItem}><Icon name="verified-user" size={17} color={colors.secondary} /><Text variant="labelMd" color={colors.textSecondary}>Trusted local help</Text></View>
          <View style={styles.trustItem}><Icon name="auto-awesome" size={17} color={colors.accent} /><Text variant="labelMd" color={colors.textSecondary}>Guided step by step</Text></View>
        </View>
=======
        <View style={styles.panel}>
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1

>>>>>>> origin/develop
        <Text variant="headlineLg" style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodyLg" color={colors.textSecondary} style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}

        {children}
        </View>
      </ScrollView>
      </ImageBackground>
    </KeyboardAvoidingView>
  );
}

/** "Don't have an account? Sign Up" row. */
export function AuthFooter({
  text,
  action,
  onPress,
}: {
  text: string;
  action: string;
  onPress: () => void;
}) {
  return (
    <View style={styles.footer}>
      <Text variant="bodyMd" color={colors.textSecondary}>
        {text}
      </Text>
      <Button label={action} onPress={onPress} variant="ghost" size="sm" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.dark },
  background: { flex: 1 },
  content: { paddingHorizontal: spacing.base, gap: spacing.xl, flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', justifyContent: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.base },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logo: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
<<<<<<< HEAD
<<<<<<< HEAD
  title: { marginTop: spacing.sm },
  subtitle: { marginTop: -spacing.sm },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
});
=======
  imageWrap: {
    height: 140,
=======
  panel: {
    backgroundColor: 'rgba(255,255,255,0.84)',
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.65)',
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 26,
    elevation: 8,
  },
  trustRow: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap', paddingHorizontal: spacing.xs },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { marginTop: spacing.sm },
  subtitle: { marginTop: -spacing.sm },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
});
>>>>>>> origin/develop
