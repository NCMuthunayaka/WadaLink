import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import FormError from '@/components/common/FormError';
import Button from '@/components/ui/Button';
import FormInput from '@/components/ui/FormInput';
import type { AuthStackParamList } from '@/navigation/types';
import { useAppDispatch } from '@/store/hooks';
import { login } from '@/store/sessionSlice';
import AuthLayout, { AuthBackAction, AuthFooter } from '../components/AuthLayout';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { authErrorMessage } from '../authErrors';
import { loginSchema, type LoginForm } from '../schemas';

const COPY = {
  customer: {
    title: 'Welcome back',
    subtitle: 'Your rentals and local services, in one place.',
  },
  provider: {
    title: 'Welcome back',
    subtitle: 'Manage your equipment, quotes and jobs.',
  },
} as const;

export default function LoginScreen({
  navigation,
  route,
}: NativeStackScreenProps<AuthStackParamList, 'Login'>) {
  const role = route.params?.role ?? 'customer';
  const dispatch = useAppDispatch();
  const [showPassword, setShowPassword] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    getValues,
    setValue,
    formState: { isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: route.params?.email ?? '', password: '' },
  });

  useEffect(() => {
    if (route.params?.email) {
      setValue('email', route.params.email);
    }
  }, [route.params?.email, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await dispatch(login(values)).unwrap();
      // The root navigator switches to the right area once the user is set.
    } catch (e) {
      setSubmitError(authErrorMessage(e, 'login'));
    }
  });

  return (
    <AuthLayout
      title={COPY[role].title}
      subtitle={COPY[role].subtitle}
      topRight={<AuthBackAction onPress={() => navigation.goBack()} />}
    >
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
        name="password"
        label="Password"
        placeholder="Enter your password"
        leftIcon="lock-outline"
        rightIcon={showPassword ? 'visibility-off' : 'visibility'}
        onRightIconPress={() => setShowPassword((v) => !v)}
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        autoComplete="password"
        returnKeyType="go"
        onSubmitEditing={() => onSubmit()}
      />

      <View style={styles.forgotRow}>
        <Button
          label="Forgot password?"
          size="sm"
          variant="ghost"
          disabled={isSubmitting}
          onPress={() =>
            navigation.navigate('ForgotPassword', {
              role,
              email: getValues('email').trim() || undefined,
            })
          }
        />
      </View>

      <FormError message={submitError} />

      <Button
        label="Log in"
        size="lg"
        fullWidth
        loading={isSubmitting}
        onPress={onSubmit}
      />
      <GoogleAuthButton
        role={role}
        disabled={isSubmitting}
        onError={setSubmitError}
      />
      <AuthFooter
        text="Don't have an account?"
        action="Register"
        onPress={() => navigation.navigate('Register', { role })}
      />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  forgotRow: { alignItems: 'flex-end', marginTop: -8 },
});
