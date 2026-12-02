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

const slides = [
  { image: require('../../../../assets/generated-service-connection.jpg'), title: 'Good help.\nCloser to home.', detail: 'Find local services and the right tools for your next task.', label: 'LOCAL SERVICES' },
  { image: require('../../../../assets/generated-rental-tools.png'), title: 'The right tools.\nJust when you need.', detail: 'Find equipment, choose your dates and request a rental.', label: 'EQUIPMENT RENTALS' },
  { image: require('../../../../assets/generated-cleaning-service.png'), title: 'A little help.\nA lot less hassle.', detail: 'Describe the work and compare quotes from local providers.', label: 'SIMPLE REQUESTS' },
] as const;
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
      <View style={styles.heading}><Text variant="labelMd" color={colors.onPrimary}>{current.label}</Text><Text variant="displayLgMobile" color={colors.onPrimary}>{current.title}</Text></View>
      <View style={styles.bottom}>
        <Text variant="bodyLg" color={colors.onPrimary}>{current.detail}</Text>
        <Button label="Get started" size="lg" fullWidth onPress={() => navigation.navigate('RoleSelection')} />
        <View style={styles.dots} accessibilityLabel="Explore WadaLink">
          {slides.map((item, index) => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: index === slide }} onPress={() => setSlide(index)} style={styles.dotTarget}><View style={[styles.dot, index === slide && styles.activeDot]} /></Pressable>)}
        </View>
      </View>
    </ScrollView>
  </ImageBackground>;
}
const styles = StyleSheet.create({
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
});
