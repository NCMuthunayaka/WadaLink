import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import FormError from '@/components/common/FormError';
import Button from '@/components/ui/Button';
import FormInput from '@/components/ui/FormInput';
import Icon from '@/components/ui/Icon';
import ServicePicker from '../components/ServicePicker';
import Chip from '@/components/ui/Chip';
import Text from '@/components/ui/Text';
import { spacing } from '@/constants/theme';
import { glass } from '@/components/ui/FormAppearance';
import type { AuthStackParamList } from '@/navigation/types';
import { useAppDispatch } from '@/store/hooks';
import { register } from '@/store/sessionSlice';
import AuthLayout, { AuthBackAction, AuthFooter } from '../components/AuthLayout';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { authErrorMessage } from '../authErrors';
import { registerSchema, type RegisterForm } from '../schemas';
import { useGetCategoriesQuery } from '@/services/api/requests';
import AccountRolePicker from '../components/AccountRolePicker';

export default function RegisterScreen({
  navigation,
  route,
}: NativeStackScreenProps<AuthStackParamList, 'Register'>) {
  const role = route.params?.role ?? 'customer';
  const dispatch = useAppDispatch();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const serviceCategories = useGetCategoriesQuery(undefined, { skip: role !== 'provider' });

  const {
    control,
    handleSubmit,
    watch,
    formState: { isSubmitting },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
  });
  const password = watch('password');
  const confirmPassword = watch('confirmPassword');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const passwordChecks = [
    { label: 'At least 8 characters', valid: password.length >= 8 },
    { label: 'One uppercase letter', valid: /[A-Z]/.test(password) },
    { label: 'One lowercase letter', valid: /[a-z]/.test(password) },
    { label: 'One number', valid: /\d/.test(password) },
    { label: 'One special character', valid: /[^A-Za-z0-9]/.test(password) },
  ];

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    if (role === 'provider' && selectedServices.length === 0) {
      setSubmitError('Choose at least one service you provide.');
      return;
    }
    try {
      await dispatch(
        register({
          name: values.name,
          email: values.email,
          password: values.password,
          phone: values.phone ? `+94${values.phone}` : undefined,
          role,
          serviceCategoryIds: role === 'provider' ? selectedServices.map(Number) : undefined,
        }),
      ).unwrap();
    } catch (e) {
      setSubmitError(authErrorMessage(e, 'register'));
    }
  });

  return (
    <AuthLayout
      title="Create Your Account"
      topRight={<AuthBackAction onPress={() => navigation.goBack()} />}
      subtitle={
        role === 'provider'
            ? 'Join the network. New provider accounts may be reviewed before you can take jobs.'
            : 'Book trusted technicians in minutes.'
        }
    >
      <AccountRolePicker value={role} disabled={isSubmitting} onChange={(nextRole) => {
        setSubmitError(null);
        navigation.setParams({ role: nextRole });
      }} />
      <FormInput control={control} name="name" label="Full Name" placeholder="Alex Morgan" leftIcon="person-outline" autoComplete="name" />
      <FormInput
        control={control}
        name="email"
        label="Email Address"
        placeholder="name@example.com"
        leftIcon="mail-outline"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
      />
      <FormInput
        control={control}
        name="phone"
        label="Phone (optional)"
        placeholder="771234567"
        leftIcon="phone"
        prefix="+94"
        keyboardType="number-pad"
        autoComplete="tel"
      />
      <View
        style={styles.phoneHint}
      >
        <Icon name="info-outline" size={16} color={glass.accent} />
        <Text variant="bodySm" color={glass.muted} style={styles.phoneHintText}>Enter 9 digits after +94. Example: 771234567</Text>
      </View>
      {role === 'provider' ? (
        <View style={styles.services}>
          <Text variant="headlineSm" color={glass.text}>What services do you provide?</Text>
          <Text variant="bodySm" color={glass.muted}>
            Choose at least one. These services define your initial provider scope.
          </Text>
          <Button label="Choose services" variant="outline" onPress={() => setPickerOpen(true)} disabled={isSubmitting} />
          <View style={styles.selectedServices}>
            <Text variant="labelSm" color={glass.muted}>
              {selectedServices.length} selected
            </Text>
            <View style={styles.selectedChips}>
              {selectedServices.map((id) => {
                const category = serviceCategories.data?.find((item) => String(item.id) === id);
                return category ? (
                  <Chip
                    key={id}
                    label={category.name}
                    selected
                    onPress={() => setSelectedServices((current) => current.filter((value) => value !== id))}
                  />
                ) : null;
              })}
            </View>
          </View>
          <ServicePicker visible={pickerOpen} categories={serviceCategories.data ?? []} selected={selectedServices} onChange={setSelectedServices} onClose={() => setPickerOpen(false)} loading={serviceCategories.isLoading} error={serviceCategories.isError} retry={() => void serviceCategories.refetch()} />
        </View>
      ) : null}
      <FormInput
        control={control}
        name="password"
        label="Password"
        placeholder="At least 8 characters"
        leftIcon="lock-outline"
        rightIcon={showPassword ? 'visibility-off' : 'visibility'}
        onRightIconPress={() => setShowPassword((value) => !value)}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
      />
      <View style={styles.passwordChecklist} accessibilityLiveRegion="polite">
        <Text variant="labelSm" color={glass.muted}>Password strength</Text>
        <View style={styles.checkGrid}>
          {passwordChecks.map((check) => (
            <View key={check.label} style={styles.checkItem}>
              <Icon name={check.valid ? 'check-circle' : 'radio-button-unchecked'} size={15} color={check.valid ? glass.accent : glass.placeholder} />
              <Text variant="bodySm" color={check.valid ? glass.accent : glass.muted}>{check.label}</Text>
            </View>
          ))}
        </View>
      </View>
      <FormInput
        control={control}
        name="confirmPassword"
        label="Confirm Password"
        placeholder="Repeat your password"
        leftIcon="lock-outline"
        rightIcon={showConfirmPassword ? 'visibility-off' : 'visibility'}
        onRightIconPress={() => setShowConfirmPassword((value) => !value)}
        secureTextEntry={!showConfirmPassword}
        autoCapitalize="none"
        returnKeyType="go"
        onSubmitEditing={() => onSubmit()}
      />
      {confirmPassword.length > 0 && password !== confirmPassword ? (
        <Text variant="bodySm" color={glass.error} style={styles.mismatch}>Passwords do not match.</Text>
      ) : null}

      <FormError message={submitError} />

      <Button label="Create Account" size="lg" fullWidth loading={isSubmitting} onPress={onSubmit} />
      <GoogleAuthButton
        label="Sign up with Google"
        role={role}
        serviceCategoryIds={role === 'provider' ? selectedServices.map(Number) : undefined}
        disabled={isSubmitting}
        onBeforePrompt={() => {
          if (role === 'provider' && selectedServices.length === 0) {
            setSubmitError('Choose at least one service you provide before continuing with Google.');
            return false;
          }
          return true;
        }}
        onError={setSubmitError}
      />
      <AuthFooter
        text="Already have an account?"
        action="Sign In"
        onPress={() => navigation.navigate('Login', { role })}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  passwordChecklist: { marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  checkGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xs, marginTop: spacing.xs },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  mismatch: { marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  selectedServices: { gap: spacing.xs },
  selectedChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  serviceResults: { maxHeight: 220, flexGrow: 0 },
  phoneHint: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  phoneHintText: { flex: 1 },
  services: { gap: spacing.sm, marginBottom: spacing.md },
  serviceOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  servicesError: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
});
