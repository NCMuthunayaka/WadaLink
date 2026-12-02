import React, { useState } from 'react';
import { ImageBackground, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { AuthStackParamList } from '@/navigation/types';
import AuthActions from '../components/AuthActions';

<<<<<<< HEAD
const benefits: { icon: IconName; title: string; color: string }[] = [
<<<<<<< HEAD
  { icon: 'auto-awesome', title: 'Smart matching', color: '#00A9B7' },
  { icon: 'verified-user', title: 'Trusted providers', color: '#087E72' },
  { icon: 'handyman', title: 'Rent equipment', color: '#2459C5' },
=======
  { icon: 'auto-awesome', title: 'Smart matching', color: colors.accent },
  { icon: 'verified-user', title: 'Trusted providers', color: colors.secondary },
  { icon: 'handyman', title: 'Rent equipment', color: colors.primary },
>>>>>>> origin/develop
];

=======
const slides = [
  { image: require('../../../../assets/generated-service-connection.jpg'), title: 'Good help.\nCloser to home.', detail: 'Find local services and the right tools for your next task.', label: 'LOCAL SERVICES' },
  { image: require('../../../../assets/generated-rental-tools.png'), title: 'The right tools.\nJust when you need.', detail: 'Find equipment, choose your dates and request a rental.', label: 'EQUIPMENT RENTALS' },
  { image: require('../../../../assets/generated-cleaning-service.png'), title: 'A little help.\nA lot less hassle.', detail: 'Describe the work and compare quotes from local providers.', label: 'SIMPLE REQUESTS' },
] as const;
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
export default function LandingScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Landing'>) {
  const insets = useSafeAreaInsets();
  const [slide, setSlide] = useState(0);
  const current = slides[slide];
  return <ImageBackground source={current.image} style={styles.screen} resizeMode="cover" accessibilityLabel="Local home services and equipment rentals">
    <StatusBar style="light" />
    <LinearGradient colors={['rgba(15,23,42,0.82)', 'rgba(15,23,42,0.08)', 'rgba(15,23,42,0.92)']} locations={[0, 0.46, 1]} style={StyleSheet.absoluteFill} />
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.base, paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.topBar}>
        <View style={styles.brand}><View style={styles.logo}><Icon name="handyman" size={20} color={colors.onPrimary} /></View><Text variant="headlineSm" color={colors.onPrimary}>WadaLink</Text></View>
        <AuthActions onLogin={() => navigation.navigate('Login')} onRegister={() => navigation.navigate('RoleSelection')} />
      </View>
<<<<<<< HEAD

      <View style={styles.heroCopy}>
        <View style={styles.eyebrow}><View style={styles.eyebrowDot} /><Text variant="labelSm" color={colors.secondary}>SERVICES, CONNECTED</Text></View>
        <Text variant="displayLgMobile" style={styles.title}>Find help.{"\n"}<Text variant="displayLgMobile" color={colors.primary}>Fix what matters.</Text></Text>
        <Text variant="bodyLg" color={colors.textSecondary} style={styles.subtitle}>Book trusted professionals, get smart recommendations, and find the right equipment for your next project.</Text>
      </View>

      <View style={styles.imageWrap}>
<<<<<<< HEAD
        <Image source={require('../../../../assets/wedalink-hero.png')} style={styles.heroImage} resizeMode="cover" />
=======
        <Image source={require('../../../../assets/service-visit.png')} style={styles.heroImage} resizeMode="cover" />
>>>>>>> origin/develop
        <View style={styles.imageBadge}><Icon name="verified" size={16} color={colors.secondary} /><Text variant="labelSm" color={colors.secondary}>TRUSTED CONNECTIONS</Text></View>
      </View>

      <View style={styles.benefitRow}>{benefits.map((benefit) => <View style={styles.benefit} key={benefit.title}><View style={[styles.benefitIcon, { backgroundColor: `${benefit.color}18` }]}><Icon name={benefit.icon} size={19} color={benefit.color} /></View><Text variant="labelSm" color={colors.textSecondary} style={styles.benefitText}>{benefit.title}</Text></View>)}</View>

      <View style={styles.actionCard}>
        <Text variant="headlineSm" style={styles.actionTitle}>Ready to get started?</Text>
<<<<<<< HEAD
        <Text variant="bodySm" color={colors.textMuted} style={styles.actionSubtitle}>Already have an account? Log in to continue. New to WedaLink? Register above.</Text>
        <Button label="Log in" size="lg" variant="secondary" fullWidth onPress={() => navigation.navigate('Login')} />
=======
        <Text variant="bodySm" color={colors.textMuted} style={styles.actionSubtitle}>Choose the path that fits you.</Text>
        <View style={styles.entryRow}>
          <Button label="I need a service" icon="search" size="lg" variant="secondary" onPress={() => navigation.navigate('Login', { role: 'customer' })} />
          <Button label="I provide services" icon="handyman" size="lg" variant="outline" onPress={() => navigation.navigate('Login', { role: 'provider' })} />
=======
      <View style={styles.heading}><Text variant="labelMd" color={colors.onPrimary}>{current.label}</Text><Text variant="displayLgMobile" color={colors.onPrimary}>{current.title}</Text></View>
      <View style={styles.bottom}>
        <Text variant="bodyLg" color={colors.onPrimary}>{current.detail}</Text>
        <Button label="Get started" size="lg" fullWidth onPress={() => navigation.navigate('RoleSelection')} />
        <View style={styles.dots} accessibilityLabel="Explore WadaLink">
          {slides.map((item, index) => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: index === slide }} onPress={() => setSlide(index)} style={styles.dotTarget}><View style={[styles.dot, index === slide && styles.activeDot]} /></Pressable>)}
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
        </View>
>>>>>>> origin/develop
      </View>
    </ScrollView>
  </ImageBackground>;
}
const styles = StyleSheet.create({
<<<<<<< HEAD
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, paddingTop: spacing.lg, paddingBottom: spacing.xxxl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xxl },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logo: { width: 36, height: 36, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  heroCopy: { marginBottom: spacing.lg },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
<<<<<<< HEAD
  eyebrowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#00A9B7' },
  title: { maxWidth: 330, fontSize: 40, lineHeight: 46, color: '#112B4A', letterSpacing: -0.7 },
  subtitle: { maxWidth: 350, marginTop: spacing.md, lineHeight: 23 },
  imageWrap: { height: 265, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#DDF4F5', ...shadow.md, position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  imageBadge: { position: 'absolute', left: spacing.md, bottom: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 18, paddingHorizontal: spacing.sm, paddingVertical: 7 },
=======
  eyebrowDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  title: { maxWidth: 330, fontSize: 40, lineHeight: 46, color: colors.textPrimary, letterSpacing: -0.7 },
  subtitle: { maxWidth: 350, marginTop: spacing.md, lineHeight: 23 },
  imageWrap: { height: 265, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.secondaryContainer, ...shadow.md, position: 'relative' },
  heroImage: { width: '100%', height: '100%' },
  imageBadge: { position: 'absolute', left: spacing.md, bottom: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface, borderRadius: 18, paddingHorizontal: spacing.sm, paddingVertical: 7 },
>>>>>>> origin/develop
  benefitRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, marginVertical: spacing.lg },
  benefit: { flex: 1, alignItems: 'center', gap: 7 },
  benefitIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  benefitText: { textAlign: 'center', lineHeight: 15 },
<<<<<<< HEAD
  actionCard: { backgroundColor: '#102F4A', borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: '#1D4D6A', gap: spacing.md, ...shadow.lg },
  actionTitle: { color: '#FFFFFF', fontSize: 19 },
  actionSubtitle: { maxWidth: 280, marginTop: 4, marginBottom: spacing.sm, color: '#C6DCE8', lineHeight: 18 },
=======
  actionCard: { backgroundColor: colors.dark, borderRadius: radius.xl, padding: spacing.lg, borderWidth: 1, borderColor: colors.borderStrong, gap: spacing.md, ...shadow.lg },
  actionTitle: { color: colors.textInverse, fontSize: 19 },
  actionSubtitle: { maxWidth: 280, marginTop: 4, marginBottom: spacing.sm, color: colors.borderStrong, lineHeight: 18 },
  entryRow: { gap: spacing.sm },
>>>>>>> origin/develop
  footerText: { textAlign: 'center', lineHeight: 17, marginTop: spacing.lg, paddingHorizontal: spacing.md },
=======
  screen: { flex: 1, backgroundColor: colors.dark },
  content: { flexGrow: 1, paddingHorizontal: spacing.base, minHeight: 620 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.sm },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  logo: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  heading: { paddingTop: spacing.xxl, gap: spacing.sm, maxWidth: 440 },
  bottom: { marginTop: 'auto', paddingTop: 200, gap: spacing.base, width: '100%', maxWidth: 520, alignSelf: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center' },
  dotTarget: { width: 48, height: 44, justifyContent: 'center', alignItems: 'center' },
  dot: { width: 20, height: 4, borderRadius: radius.pill, backgroundColor: 'rgba(255,255,255,0.45)' },
  activeDot: { width: 34, backgroundColor: colors.onPrimary },
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
});
