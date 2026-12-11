import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { adjustValue, displayUnit, formatAmount, isTimeUnit, maskTimeInput, parseAmount, parseDate, toLocalDateString } from '@watchdog/shared';
import { createElement, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TextInput } from './Text';
import { useTheme } from '../lib/theme';
import { textLabel, textUnits } from '../lib/typography';

export function PrimaryButton({
  label,
  onPress,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={[styles.button, styles.outlined, { backgroundColor: theme.action, borderColor: theme.border, opacity: busy ? 0.7 : 1 }]}
    >
      {busy ? (
        <ActivityIndicator color={theme.onAction} />
      ) : (
        <Text style={[styles.buttonText, { color: theme.onAction }]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  disabled = false,
  danger = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const theme = useTheme();
  const color = danger ? theme.error : theme.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, styles.outlined, { borderColor: danger ? theme.error : theme.border, opacity: disabled ? 0.6 : 1 }]}
    >
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** Text only: no fill, outline or underline. For quiet actions such as Edit, Undo and Change photo. */
export function GhostButton({
  label,
  onPress,
  disabled = false,
  muted = false,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  muted?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.ghost, { opacity: disabled ? 0.6 : 1 }, style]}
    >
      <Text style={[textLabel, { color: muted ? theme.muted : theme.primary }]}>{label}</Text>
    </Pressable>
  );
}

export function TextField({ label, error, hint, ...props }: TextInputProps & { label: string; error?: string; hint?: string }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={theme.placeholder}
        {...props}
        style={[
          styles.input,
          { color: theme.onSurface, borderColor: error ? theme.error : theme.border, backgroundColor: theme.surface },
        ]}
      />
      {hint && !error ? <Text style={[styles.hint, { color: theme.muted }]}>{hint}</Text> : null}
      {error ? <Text style={[styles.hint, { color: theme.error }]}>{error}</Text> : null}
    </View>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text accessibilityRole="alert" style={[styles.errorText, { color: theme.error }]}>
      {children}
    </Text>
  );
}

/** A single choice from a few options, shown as a row of pills. Wraps onto more lines if needed. */
export function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
}: {
  label?: string;
  options: readonly { value: T; label: string; /** Read by screen readers in place of the label, when the label has symbols. */ spokenLabel?: string }[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      {label ? <Text style={[styles.label, { color: theme.text }]}>{label}</Text> : null}
      <View accessibilityRole="radiogroup" style={styles.choices}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.spokenLabel}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={[
                styles.choice,
                {
                  backgroundColor: selected ? theme.primary : 'transparent',
                  borderColor: selected ? theme.primary : theme.border,
                  opacity: disabled ? 0.6 : 1,
                },
              ]}
            >
              <Text style={{ color: selected ? theme.primaryText : theme.primary, fontSize: 14, fontWeight: selected ? '600' : '400' }}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function dateFromString(value: string): Date {
  const parsed = parseDate(value);
  return parsed ? new Date(parsed.year, parsed.month - 1, parsed.day) : new Date();
}

/**
 * A date picker that holds a YYYY-MM-DD string. It uses the browser's date input on web,
 * the compact system picker on iOS and the system dialog on Android.
 */
export function DateField({
  label,
  value,
  onChange,
  maxDate,
  error,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Latest date that can be chosen. */
  maxDate?: Date;
  error?: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const current = dateFromString(value);
  const text = value ? current.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }) : 'Choose a date';

  let control: ReactNode;
  if (Platform.OS === 'web') {
    control = createElement('input', {
      type: 'date',
      value,
      max: maxDate ? toLocalDateString(maxDate) : undefined,
      disabled,
      'aria-label': label,
      onChange: (event: { target: { value: string } }) => onChange(event.target.value),
      style: {
        border: `1px solid ${error ? theme.error : theme.border}`,
        borderRadius: 6,
        padding: '12px 14px',
        fontSize: 16,
        minHeight: 48,
        boxSizing: 'border-box',
        backgroundColor: theme.surface,
        color: theme.onSurface,
        colorScheme: 'light',
        fontFamily: 'inherit',
      },
    });
  } else if (Platform.OS === 'ios') {
    control = (
      <View style={styles.pickerRow}>
        <DateTimePicker
          accessibilityLabel={label}
          value={current}
          mode="date"
          display="compact"
          maximumDate={maxDate}
          disabled={disabled}
          onChange={(_, selected) => {
            if (selected) onChange(toLocalDateString(selected));
          }}
        />
      </View>
    );
  } else {
    control = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${text}. Change date`}
        disabled={disabled}
        onPress={() =>
          DateTimePickerAndroid.open({
            value: current,
            mode: 'date',
            maximumDate: maxDate,
            onChange: (event, selected) => {
              if (event.type === 'set' && selected) onChange(toLocalDateString(selected));
            },
          })
        }
        style={[styles.input, { borderColor: error ? theme.error : theme.border, backgroundColor: theme.surface, opacity: disabled ? 0.6 : 1 }]}
      >
        <Text style={[textUnits, { color: theme.onSurface }]}>{text}</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
      {control}
      {error ? <Text style={[styles.errorText, { color: theme.error }]}>{error}</Text> : null}
    </View>
  );
}

/** A thin bar showing 0 to 100 percent. The meaning is always also given in text next to it. */
export function ProgressBar({ percent, met = false, label }: { percent: number; met?: boolean; label: string }) {
  const theme = useTheme();
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[styles.track, { backgroundColor: theme.track }]}
    >
      <View style={{ width: `${clamped}%`, height: '100%', backgroundColor: met ? theme.info : theme.accent }} />
    </View>
  );
}

/**
 * An amount with minus and plus buttons and a row of adjust chips (for example -30, -15, +15, +30 minutes).
 * The amount stays typeable. `steps` are the chip sizes; the smallest is also the minus and plus step.
 */
export function AmountStepper({
  label,
  value,
  onChange,
  steps,
  unit,
  error,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  steps: number[];
  unit: string;
  error?: string;
  disabled?: boolean;
}) {
  const theme = useTheme();
  const current = parseAmount(value, unit) ?? 0;
  const step = steps[0] ?? 1;
  const change = (delta: number) => onChange(formatAmount(adjustValue(current, delta), unit));
  const shown = (amount: number) => formatAmount(amount, unit);
  const round = (kind: 'minus' | 'plus', amount: number) => (
    <Pressable
      key={`${kind}${amount}`}
      accessibilityRole="button"
      accessibilityLabel={`${kind === 'minus' ? 'Subtract' : 'Add'} ${shown(amount)}${unit ? ` ${unit}` : ''}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => change(kind === 'minus' ? -amount : amount)}
      style={[styles.chip, { borderColor: kind === 'minus' ? theme.error : theme.info, opacity: disabled ? 0.6 : 1 }]}
    >
      <Text style={{ color: kind === 'minus' ? theme.error : theme.info, fontSize: 14, fontWeight: '600' }}>
        {kind === 'minus' ? '−' : '+'}
        {shown(amount)}
      </Text>
    </Pressable>
  );
  const sizes = [...steps].sort((a, b) => b - a);
  const ascending = [...steps].sort((a, b) => a - b);
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.text, textAlign: 'center' }]}>{label}</Text>
      <View style={styles.stepperRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Subtract ${shown(step)}${unit ? ` ${displayUnit(unit)}` : ''}`}
          disabled={disabled}
          onPress={() => change(-step)}
          style={styles.stepperButton}
        >
          <Text style={{ color: theme.text, fontSize: 36 }}>−</Text>
        </Pressable>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={(text) => onChange(isTimeUnit(unit) ? maskTimeInput(text) : text)}
          placeholder={isTimeUnit(unit) ? '00:00' : undefined}
          placeholderTextColor={theme.muted}
          keyboardType={isTimeUnit(unit) ? 'numbers-and-punctuation' : 'decimal-pad'}
          autoComplete="off"
          editable={!disabled}
          style={[
            styles.stepperInput,
            { color: theme.onSurface, borderColor: error ? theme.error : theme.border, backgroundColor: theme.surface },
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Add ${shown(step)}${unit ? ` ${displayUnit(unit)}` : ''}`}
          disabled={disabled}
          onPress={() => change(step)}
          style={styles.stepperButton}
        >
          <Text style={{ color: theme.text, fontSize: 36 }}>+</Text>
        </Pressable>
      </View>
      {unit ? (
        <Text style={[textLabel, { color: theme.muted, textAlign: 'center' }]}>
          {isTimeUnit(unit) ? 'hours : minutes' : unit}
        </Text>
      ) : null}
      <View style={styles.chipRow}>
        {sizes.map((n) => round('minus', n))}
        {ascending.map((n) => round('plus', n))}
      </View>
      {error ? <Text style={[styles.errorText, { color: theme.error, textAlign: 'center' }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 },
  stepperButton: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  stepperInput: {
    minWidth: 140,
    borderWidth: 2,
    borderRadius: 6,
    paddingVertical: 12,
    paddingHorizontal: 12,
    fontSize: 36,
    textAlign: 'center',
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: { borderWidth: 2, borderRadius: 6, minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  pickerRow: { alignItems: 'flex-start' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  // Keeps the tap area at 44 pt high even though the button is plain text.
  ghost: { minHeight: 44, justifyContent: 'center' },
  button: { minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  buttonText: { fontSize: 16, fontWeight: '600' },
  outlined: { borderWidth: 2 },
  field: { gap: 8 },
  label: { fontSize: 14, fontWeight: '600' },
  input: { borderWidth: 2, borderRadius: 6, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16 },
  hint: { fontSize: 14 },
  errorText: { fontSize: 14 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { borderWidth: 2, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 16, minHeight: 44, justifyContent: 'center' },
});
