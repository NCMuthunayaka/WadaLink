import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, PanResponder, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '@/components/ui/Button';
import BrandSymbol from '@/components/ui/BrandSymbol';
import Text from '@/components/ui/Text';
import { colors, radius, spacing } from '@/constants/theme';
import type { AuthStackParamList } from '@/navigation/types';


const slides = [
  { image: require('../../../../assets/generated-service-connection.jpg'), title: 'Good help.\nCloser to home.', detail: 'Find local services and the right tools for your next task.', label: 'LOCAL SERVICES' },
  { image: require('../../../../assets/generated-rental-tools.png'), title: 'The right tools.\nJust when you need.', detail: 'Find equipment, choose your dates and request a rental.', label: 'EQUIPMENT RENTALS' },
  { image: require('../../../../assets/generated-cleaning-service.png'), title: 'A little help.\nA lot less hassle.', detail: 'Describe the work and compare quotes from local providers.', label: 'SIMPLE REQUESTS' },
] as const;
export default function LandingScreen({ navigation }: NativeStackScreenProps<AuthStackParamList, 'Landing'>) {
  const insets = useSafeAreaInsets();
  const [slide, setSlide] = useState(0);
  const [rotationPaused, setRotationPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [opacity] = useState(() => slides.map((_, index) => new Animated.Value(index === 0 ? 1 : 0)));
  const motionPreferenceChanged = useRef(false);
  useEffect(() => {
    let mounted = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      motionPreferenceChanged.current = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted && !motionPreferenceChanged.current) setReduceMotion(enabled);
    }).catch(() => { /* Keep the motion-free fallback if the preference is unavailable. */ });
    return () => { mounted = false; subscription.remove(); };
  }, []);
  useEffect(() => {
    const transition = Animated.parallel(opacity.map((value, index) => Animated.timing(value, {
      toValue: index === slide ? 1 : 0,
      duration: reduceMotion ? 0 : 1200,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    })));
    transition.start();
    return () => transition.stop();
  }, [slide, reduceMotion, opacity]);
  useEffect(() => {
    if (reduceMotion || rotationPaused) return undefined;
    const timer = setTimeout(() => setSlide((currentSlide) => (currentSlide + 1) % slides.length), 10000);
    return () => clearTimeout(timer);
  }, [slide, reduceMotion, rotationPaused]);
  const [panResponder] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) >= 55 && Math.abs(gesture.dx) > 1.5 * Math.abs(gesture.dy),
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) >= 55) {
        setRotationPaused(true);
        setSlide((currentSlide) => (currentSlide + (gesture.dx < 0 ? 1 : slides.length - 1)) % slides.length);
      }
    },
  }));
  const current = slides[slide];
  return <View style={styles.screen} {...panResponder.panHandlers}>
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {slides.map((item, index) => <Animated.Image key={item.label} source={item.image} resizeMode="cover" accessible={false} testID={`landing-image-${index}`} style={[styles.image, { opacity: opacity[index] }]} />)}
    </View>
    <StatusBar style="light" />
    <LinearGradient colors={['rgba(7,24,45,0.88)', 'rgba(7,24,45,0.14)', 'rgba(7,24,45,0.94)']} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.base, paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.topBar}>
        <View style={styles.brand}><View style={styles.logo}><BrandSymbol size={26} color={colors.onPrimary} /></View><Text variant="headlineSm" color={colors.onPrimary}>WadaLink</Text></View>
        <Button label="Log in" variant="outline" onPress={() => navigation.navigate('Login')} textStyle={{ color: colors.onPrimary }} style={{ minWidth: 84, borderColor: 'rgba(255,255,255,0.72)' }} />
      </View>
      <View style={styles.heading}><Text variant="labelSm" color="#ADF4E8" style={{ letterSpacing: 1.5 }}>{current.label}</Text><Text variant="displayLgMobile" color={colors.onPrimary}>{current.title}</Text></View>
      <View style={styles.bottom}>
        <Text variant="bodyLg" color={colors.onPrimary}>{current.detail}</Text>
        <Button label="Get started" size="lg" fullWidth onPress={() => navigation.navigate('Register', { role: 'customer' })} />
        <View style={styles.dots} accessibilityLabel="Explore WadaLink">
          {slides.map((item, index) => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{ selected: index === slide }} aria-selected={index === slide} onPress={() => { setRotationPaused(true); setSlide(index); }} style={styles.dotTarget}><View style={[styles.dot, index === slide && styles.activeDot]} /></Pressable>)}
        </View>
      </View>
    </ScrollView>
  </View>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.dark, overflow: 'hidden' },
  image: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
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
