import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import Icon, { type IconName } from '@/components/ui/Icon';
import Text from '@/components/ui/Text';
import { colors, radius, sizes, spacing, typography } from '@/constants/theme';
import { glass, useGlassForm } from './FormAppearance';

export interface InputProps extends Omit<TextInputProps, 'style'> {
  label?: string;
  helper?: string;
  error?: string;
  leftIcon?: IconName;
  /** Fixed, non-editable prefix displayed inside the field (e.g. country code). */
  prefix?: string;
  rightIcon?: IconName;
  onRightIconPress?: () => void;
  containerStyle?: StyleProp<ViewStyle>;
}

const Input = React.forwardRef<React.ElementRef<typeof TextInput>, InputProps>(function Input(
  {
    label,
    helper,
    error,
    leftIcon,
    prefix,
    rightIcon,
    onRightIconPress,
    containerStyle,
    multiline,
    editable = true,
    onFocus,
    onBlur,
    ...rest
  },
  ref,
) {
  const [focused, setFocused] = useState(false);
  const isGlass = useGlassForm();
  const borderColor = isGlass ? (error ? glass.error : focused ? glass.accent : glass.border) : error ? colors.danger : focused ? colors.primary : colors.border;
  const iconColor = isGlass ? glass.muted : colors.textMuted;
  const errorColor = isGlass ? glass.error : colors.danger;

  return (
    <View style={containerStyle}>
      {label ? (
        <Text variant="labelLg" color={isGlass ? glass.text : colors.textPrimary} style={styles.label}>
          {label}
        </Text>
      ) : null}

      <View
        style={[
          styles.field,
          isGlass && { backgroundColor: glass.field },
          { borderColor },
          multiline && styles.fieldMultiline,
          !editable && styles.fieldDisabled,
        ]}
      >
        {leftIcon ? <Icon name={leftIcon} size={20} color={iconColor} style={styles.leftIcon} /> : null}
        {prefix ? <Text variant="bodyLg" color={isGlass ? glass.text : colors.textSecondary} style={styles.prefix}>{prefix}</Text> : null}

        <TextInput
          ref={ref}
          multiline={multiline}
          editable={editable}
          placeholderTextColor={isGlass ? glass.placeholder : colors.textDisabled}
          selectionColor={isGlass ? glass.accent : colors.primary}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, isGlass && { color: glass.text }, multiline && styles.inputMultiline]}
          {...rest}
        />

        {rightIcon ? (
          <Pressable onPress={onRightIconPress} disabled={!onRightIconPress} style={styles.iconAction} accessibilityRole="button" accessibilityLabel={rightIcon === 'visibility' ? 'Show password' : rightIcon === 'visibility-off' ? 'Hide password' : rightIcon === 'close' ? 'Clear input' : 'Search'}>
            <Icon name={rightIcon} size={20} color={iconColor} />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View style={styles.messageRow}>
          <Icon name="error-outline" size={14} color={errorColor} />
          <Text variant="labelMd" color={errorColor} style={styles.messageText}>
            {error}
          </Text>
        </View>
      ) : helper ? (
        <Text variant="bodySm" color={isGlass ? glass.muted : colors.textMuted} style={styles.helper}>
          {helper}
        </Text>
      ) : null}
    </View>
  );
});

export default Input;

const styles = StyleSheet.create({
  label: { marginBottom: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: sizes.input,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderRadius: radius.md,
  },
  fieldMultiline: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  fieldDisabled: { backgroundColor: colors.surfaceLow, opacity: 0.7 },
  leftIcon: { marginRight: spacing.sm },
  prefix: { marginRight: spacing.xs, fontWeight: '600' },
  input: {
    flex: 1,
    minWidth: 0,
    ...typography.bodyLg,
    color: colors.textPrimary,
    paddingVertical: spacing.sm,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
  messageRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.xs },
  messageText: { marginLeft: spacing.xs },
  helper: { marginTop: spacing.xs },
  iconAction: { minWidth: 44, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
