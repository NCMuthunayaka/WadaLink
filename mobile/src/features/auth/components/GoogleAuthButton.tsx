import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';
import { glass } from '@/components/ui/FormAppearance';
import { spacing } from '@/constants/theme';
import { useAppDispatch } from '@/store/hooks';
import { loginWithGoogle } from '@/store/sessionSlice';
import type { AuthRole } from '@/types/auth';
import { authErrorMessage } from '../authErrors';

WebBrowser.maybeCompleteAuthSession();

interface GoogleAuthButtonProps {
  role: AuthRole;
  serviceCategoryIds?: number[];
  label?: string;
  disabled?: boolean;
  onBeforePrompt?: () => boolean;
  onError: (message: string | null) => void;
}

const googleClientConfig = {
  clientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID?.trim() || undefined,
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || undefined,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() || undefined,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() || undefined,
};

const isGoogleClientConfigured = Boolean(
  googleClientConfig.clientId ||
    googleClientConfig.webClientId ||
    googleClientConfig.androidClientId ||
    googleClientConfig.iosClientId,
);

function GoogleAuthDivider() {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.dividerLine} />
      <Text variant="labelSm" color={glass.muted}>OR</Text>
      <View style={styles.dividerLine} />
    </View>
  );
}

function ConfiguredGoogleAuthButton({
  role,
  serviceCategoryIds,
  label = 'Continue with Google',
  disabled = false,
  onBeforePrompt,
  onError,
}: GoogleAuthButtonProps) {
  const dispatch = useAppDispatch();
  const [submitting, setSubmitting] = useState(false);

  const [request, , promptAsync] = Google.useIdTokenAuthRequest(googleClientConfig);

  const handlePress = async () => {
    onError(null);
    if (onBeforePrompt && !onBeforePrompt()) return;
    setSubmitting(true);
    try {
      const result = await promptAsync();
      if (result.type === 'error') {
        onError(result.error?.message || 'Google sign-in failed. Please try again.');
        return;
      }
      if (result.type !== 'success') return;

      const idToken = result.params?.id_token || result.authentication?.idToken;
      if (!idToken) {
        onError('Google did not return an ID token. Check your OAuth client configuration.');
        return;
      }
      await dispatch(loginWithGoogle({ idToken, role, serviceCategoryIds })).unwrap();
    } catch (error) {
      onError(authErrorMessage(error, 'other'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <GoogleAuthDivider />
      <Button
        label={label}
        icon="account-circle"
        variant="outline"
        size="lg"
        fullWidth
        loading={submitting}
        disabled={disabled || !request}
        onPress={handlePress}
      />
    </View>
  );
}

export default function GoogleAuthButton(props: GoogleAuthButtonProps) {
  if (!isGoogleClientConfigured) {
    return (
      <View style={styles.container}>
        <GoogleAuthDivider />
        <Button
          label={props.label ?? 'Continue with Google'}
          icon="account-circle"
          variant="outline"
          size="lg"
          fullWidth
          disabled={props.disabled}
          onPress={() => {
            if (props.onBeforePrompt && !props.onBeforePrompt()) return;
            props.onError(
              'Google Sign-In is not configured yet. Add EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID (and Android/iOS client IDs) in mobile/.env.',
            );
          }}
        />
      </View>
    );
  }

  return <ConfiguredGoogleAuthButton {...props} />;
}

const styles = StyleSheet.create({
  container: { gap: spacing.base },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dividerLine: { flex: 1, height: 1, backgroundColor: glass.border },
});
