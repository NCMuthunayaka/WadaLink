import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Text from '@/components/ui/Text';
import { colors, shadow } from '@/constants/theme';

interface AuthActionsProps {
  onLogin: () => void;
  onRegister: () => void;
}

/** Compact, consistently sized auth actions for landing-page headers. */
export default function AuthActions({ onLogin, onRegister }: AuthActionsProps) {
  return (
    <View style={styles.row}>
      <Pressable style={styles.button} accessibilityRole="button" accessibilityLabel="Log in" onPress={onLogin}>
        <Text variant="labelSm" color={colors.onPrimary}>Log in</Text>
      </Pressable>
      <Pressable style={[styles.button, styles.register]} accessibilityRole="button" accessibilityLabel="Register" onPress={onRegister}>
        <Text variant="labelSm" color={colors.onPrimary}>Register</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  button: {
    width: 72,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
<<<<<<< HEAD
<<<<<<< HEAD
    borderColor: '#B9D5DC',
    backgroundColor: 'rgba(255,255,255,0.58)',
=======
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
>>>>>>> origin/develop
=======
    borderColor: 'rgba(255,255,255,0.72)',
    backgroundColor: 'rgba(255,255,255,0.28)',
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
    alignItems: 'center',
    justifyContent: 'center',
  },
  register: { backgroundColor: 'rgba(0,74,198,0.46)', borderColor: 'rgba(255,255,255,0.5)', ...shadow.sm },
});
