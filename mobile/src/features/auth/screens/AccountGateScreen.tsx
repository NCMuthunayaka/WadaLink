import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import StateArtwork, { type StateArtworkKind } from '@/components/common/StateArtwork';
import Button from '@/components/ui/Button';
import Text from '@/components/ui/Text';
import { colors, spacing } from '@/constants/theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logout, refreshUser, selectUser } from '@/store/sessionSlice';
import { getAccessState, type AccessState } from '@/utils/access';

interface Gate {
  artwork: StateArtworkKind;
  title: string;
  message: string;
}

const GATES: Partial<Record<AccessState, Gate>> = {
  provider_pending: {
    artwork: 'pending',
    title: 'Application under review',
    message: 'Your provider account is waiting for approval. You can start taking jobs as soon as it is approved.',
  },
  suspended: {
    artwork: 'restricted',
    title: 'Account suspended',
    message: 'This account is suspended. Contact WedaLink support to restore access.',
  },
  admin: {
    artwork: 'restricted',
    title: 'Admin account',
    message: 'Admin accounts are managed from the web console and cannot use the mobile app.',
  },
};

export default function AccountGateScreen() {
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  const access = user ? getAccessState(user) : null;
  const gate = access ? GATES[access] : undefined;
  if (!gate) return null;

  const checkStatus = async () => {
    setChecking(true);
    setError('');
    try {
      await dispatch(refreshUser()).unwrap();
      // If the account was approved, the root navigator moves on by itself.
    } catch {
      setError('Could not refresh your account status. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <View style={styles.container}>
      <StateArtwork kind={gate.artwork} size={140} />
      <Text variant="headlineMd" style={styles.center}>
        {gate.title}
      </Text>
      <Text variant="bodyLg" color={colors.textSecondary} style={styles.center}>
        {gate.message}
      </Text>

      <View style={styles.actions}>
        {error ? <Text color={colors.danger}>{error}</Text> : null}
        {access === 'provider_pending' ? (
          <Button label="Check status" icon="refresh" size="lg" fullWidth loading={checking} onPress={checkStatus} />
        ) : null}
        <Button label="Sign out" variant="outline" size="lg" fullWidth onPress={() => dispatch(logout())} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
    backgroundColor: colors.bg,
  },
  center: { textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.lg },
});
