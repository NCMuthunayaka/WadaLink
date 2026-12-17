import React, { useRef } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurTargetView, BlurView } from 'expo-blur';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Button from '@/components/ui/Button';
import BrandSymbol, { BrandWordmark } from '@/components/ui/BrandSymbol';
import Text from '@/components/ui/Text';
import Icon from '@/components/ui/Icon';
import { colors, radius, spacing } from '@/constants/theme';
import { glass, GlassFormContext, useGlassForm } from '@/components/ui/FormAppearance';

interface AuthLayoutProps {
  title: string;
  subtitle?: string;
  topRight?: React.ReactNode;
  children: React.ReactNode;
  photographic?: boolean;
}

export default function AuthLayout({ title, subtitle, topRight, children, photographic = true }: AuthLayoutProps) {
  const insets = useSafeAreaInsets();
  const backgroundRef = useRef<React.ElementRef<typeof View> | null>(null);

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.background, !photographic && { backgroundColor: colors.bg }]}>
        {photographic && <BlurTargetView ref={backgroundRef} style={StyleSheet.absoluteFill} pointerEvents="none">
          <ImageBackground source={require('../../../../assets/generated-login-technician.png')} style={styles.photo} resizeMode="cover" accessible={false}>
            <LinearGradient colors={['rgba(15,23,42,0.48)', 'rgba(15,23,42,0.32)', 'rgba(15,23,42,0.58)']} locations={[0, 0.4, 1]} style={StyleSheet.absoluteFill} />
          </ImageBackground>
        </BlurTargetView>}
        <StatusBar style={photographic ? 'light' : 'dark'} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <View style={styles.topRow}>
        <View style={styles.brand}>
          {photographic ? (
            <>
              <BrandSymbol size={34} />
              <Text variant="headlineSm" color={colors.onPrimary}>WadaLink</Text>
            </>
          ) : (
            <BrandWordmark height={30} />
          )}
        </View>
        {topRight}
        </View>

        <View style={[styles.panel, !photographic && styles.plainPanel]}>
        {photographic && <BlurView blurTarget={backgroundRef} blurMethod="dimezisBlurViewSdk31Plus" intensity={18} tint="dark" style={StyleSheet.absoluteFill} pointerEvents="none" />}
        {photographic && <LinearGradient colors={['rgba(255,255,255,0.10)', 'rgba(255,255,255,0.02)']} style={StyleSheet.absoluteFill} pointerEvents="none" />}
        <GlassFormContext.Provider value={photographic}>

        <Text variant="headlineLg" color={photographic ? glass.text : colors.textPrimary} style={styles.title}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodyLg" color={photographic ? glass.muted : colors.textSecondary} style={styles.subtitle}>
            {subtitle}
          </Text>
        ) : null}

        {children}
        </GlassFormContext.Provider>
        </View>
      </ScrollView>
      </View>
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
  const isGlass = useGlassForm();
  return (
    <View style={styles.footer}>
      <Text variant="bodyMd" color={isGlass ? glass.muted : colors.textSecondary}>
        {text}
      </Text>
      <Button label={action} onPress={onPress} variant="ghost" size="sm" />
    </View>
  );
}

export function AuthBackAction({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Go back" style={styles.backAction}>
      <Icon name="arrow-back" size={18} color={colors.onPrimary} />
      <Text variant="labelMd" color={colors.onPrimary}>Back</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.dark },
  background: { flex: 1, overflow: 'hidden' },
  photo: { width: '100%', height: '100%', overflow: 'hidden' },
  content: { paddingHorizontal: 14, gap: spacing.xl, flexGrow: 1, width: '100%', maxWidth: 490, alignSelf: 'center', justifyContent: 'center' },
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
  panel: {
    backgroundColor: 'rgba(11,33,59,0.875)',
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: 16,
    gap: spacing.base,
    borderWidth: 1,
    borderColor: glass.border,
    shadowColor: colors.dark,
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.2,
    shadowRadius: 26,
    elevation: 8,
  },
  plainPanel: { backgroundColor: colors.surface, borderColor: colors.border },
  trustRow: { flexDirection: 'row', gap: spacing.md, flexWrap: 'wrap', paddingHorizontal: spacing.xs },
  trustItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  title: { marginTop: spacing.sm },
  subtitle: { marginTop: -spacing.sm },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' },
  backAction: { minWidth: 72, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: 'rgba(255,255,255,0.58)', backgroundColor: 'rgba(255,255,255,0.12)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
});
