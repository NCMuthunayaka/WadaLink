import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import FormError from '@/components/common/FormError';
import Button from '@/components/ui/Button';
import FormInput from '@/components/ui/FormInput';
import Icon from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { glass } from '@/components/ui/FormAppearance';
import { radius, spacing } from '@/constants/theme';
import type { AuthStackParamList } from '@/navigation/types';
import { authGateway } from '@/services/api/auth';
import { toApiError } from '@/services/api/helpers';
import AuthLayout, { AuthFooter } from '../components/AuthLayout';
import { authErrorMessage } from '../authErrors';
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  type ForgotPasswordForm,
  type ResetPasswordForm,
} from '../schemas';

export default function ForgotPasswordScreen({
  navigation,
  route,
}: NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>) {
  const role = route.params?.role ?? 'customer';
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [targetEmail, setTargetEmail] = useState(route.params?.email ?? '');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const requestForm = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: route.params?.email ?? '' },
  });

  const resetForm = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', newPassword: '', confirmPassword: '' },
  });

  const newPassword = resetForm.watch('newPassword');
  const passwordChecks = [
    { label: 'At least 8 characters', valid: newPassword.length >= 8 },
    { label: 'One uppercase letter', valid: /[A-Z]/.test(newPassword) },
    { label: 'One lowercase letter', valid: /[a-z]/.test(newPassword) },
    { label: 'One number', valid: /\d/.test(newPassword) },
    { label: 'One special character', valid: /[^A-Za-z0-9]/.test(newPassword) },
  ];

  const sendCode = async (email: string) => {
    setSubmitError(null);
    setStatusMessage(null);
    try {
      const response = await authGateway.forgotPassword({ email });
      setTargetEmail(email.trim().toLowerCase());
      setStatusMessage(response.message);
      setStep('reset');
    } catch (error) {
      setSubmitError(authErrorMessage(toApiError(error), 'other'));
    }
  };

  const onRequestSubmit = requestForm.handleSubmit(async (values) => {
    await sendCode(values.email);
  });

  const onResetSubmit = resetForm.handleSubmit(async (values) => {
    setSubmitError(null);
    setStatusMessage(null);
    try {
      const response = await authGateway.resetPassword({
        email: targetEmail,
        code: values.code,
        newPassword: values.newPassword,
      });
      setStatusMessage(response.message);
      setStep('done');
    } catch (error) {
      setSubmitError(authErrorMessage(toApiError(error), 'other'));
    }
  });

  return (
    <AuthLayout
      title={step === 'done' ? 'Password updated' : 'Reset your password'}
      subtitle={
        step === 'request'
          ? 'Enter your account email and we will send a 6-digit verification code via Resend.'
          : step === 'reset'
            ? `Enter the 6-digit code sent to ${targetEmail} and choose a new password.`
            : 'Your password has been updated. You can now log in with your new password.'
      }
    >
      {statusMessage ? (
        <View style={styles.noticeBox}>
          <Icon name="mark-email-read" size={18} color={glass.accent} />
          <Text variant="bodySm" color={glass.text} style={styles.noticeText}>
            {statusMessage}
          </Text>
        </View>
      ) : null}

      {step === 'request' ? (
        <>
          <FormInput
            control={requestForm.control}
            name="email"
            label="Email Address"
            placeholder="name@example.com"
            leftIcon="mail-outline"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => onRequestSubmit()}
          />
          <FormError message={submitError} />
          <Button
            label="Send reset code"
            size="lg"
            fullWidth
            loading={requestForm.formState.isSubmitting}
            onPress={onRequestSubmit}
          />
        </>
      ) : null}

      {step === 'reset' ? (
        <>
          <FormInput
            control={resetForm.control}
            name="code"
            label="6-digit Reset Code"
            placeholder="123456"
            leftIcon="pin"
            keyboardType="number-pad"
            maxLength={6}
          />
          <FormInput
            control={resetForm.control}
            name="newPassword"
            label="New Password"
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
                  <Icon
                    name={check.valid ? 'check-circle' : 'radio-button-unchecked'}
                    size={15}
                    color={check.valid ? glass.accent : glass.placeholder}
                  />
                  <Text variant="bodySm" color={check.valid ? glass.accent : glass.muted}>
                    {check.label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
          <FormInput
            control={resetForm.control}
            name="confirmPassword"
            label="Confirm New Password"
            placeholder="Repeat your new password"
            leftIcon="lock-outline"
            rightIcon={showConfirmPassword ? 'visibility-off' : 'visibility'}
            onRightIconPress={() => setShowConfirmPassword((value) => !value)}
            secureTextEntry={!showConfirmPassword}
            autoCapitalize="none"
            returnKeyType="go"
            onSubmitEditing={() => onResetSubmit()}
          />
          <FormError message={submitError} />
          <Button
            label="Update password"
            size="lg"
            fullWidth
            loading={resetForm.formState.isSubmitting}
            onPress={onResetSubmit}
          />
          <View style={styles.secondaryActions}>
            <Button
              label="Resend code"
              size="sm"
              variant="ghost"
              disabled={resetForm.formState.isSubmitting}
              onPress={() => void sendCode(targetEmail)}
            />
            <Button
              label="Use another email"
              size="sm"
              variant="ghost"
              disabled={resetForm.formState.isSubmitting}
              onPress={() => {
                setSubmitError(null);
                setStatusMessage(null);
                setStep('request');
              }}
            />
          </View>
        </>
      ) : null}

      {step === 'done' ? (
        <Button
          label="Back to Log in"
          size="lg"
          fullWidth
          onPress={() => navigation.navigate('Login', { role, email: targetEmail })}
        />
      ) : (
        <AuthFooter
          text="Remembered your password?"
          action="Log in"
          onPress={() => navigation.navigate('Login', { role, email: targetEmail || undefined })}
        />
      )}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: glass.border,
  },
  noticeText: { flex: 1 },
  passwordChecklist: { marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  checkGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xs, marginTop: spacing.xs },
  checkItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  secondaryActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' },
});
