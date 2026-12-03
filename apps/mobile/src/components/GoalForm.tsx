import {
  convertTimeValue,
  formatAmount,
  formInputFromGoal,
  formInputFromTemplate,
  GOAL_TEMPLATES,
  isTimeMeasure,
  measureOfUnit,
  parseAmount,
  parseGoalInput,
  retargetMetric,
  templateDefaults,
  templateMeasures,
  unitForMeasure,
  validateGoal,
  type DogGoal,
  type GoalFormErrors,
  type GoalFormInput,
  type GoalMeasure,
  type GoalPeriod,
  type GoalSource,
  type GoalStatus,
  type GoalValues,
} from '@watchdog/shared';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../lib/theme';
import { ChoiceGroup, ErrorMessage, PrimaryButton, TextField } from './ui';

const CUSTOM = 'custom';

const TEMPLATE_OPTIONS = [
  ...GOAL_TEMPLATES.map((t) => ({ value: t.key, label: t.label })),
  { value: CUSTOM, label: 'Custom' },
];

const MEASURE_LABELS: Record<GoalMeasure, string> = { times: '# of times', minutes: 'Minutes', hours: 'Hours', other: 'Something else' };

// Read aloud by screen readers, which would say "pound of times" for the "#".
const MEASURE_SPOKEN: Partial<Record<GoalMeasure, string>> = { times: 'Number of times' };

const PERIOD_OPTIONS: { value: GoalPeriod; label: string }[] = [
  { value: 'daily', label: 'Per day' },
  { value: 'weekly', label: 'Per week' },
];

const SOURCE_OPTIONS: { value: GoalSource; label: string }[] = [
  { value: 'self', label: 'Me' },
  { value: 'vet', label: 'My vet' },
];

const STATUS_OPTIONS: { value: GoalStatus; label: string }[] = [
  { value: 'active', label: 'Active' },
  { value: 'paused', label: 'Paused' },
];

export function GoalForm({
  initial,
  submitLabel,
  onSubmit,
  disabled = false,
  unitLocked = false,
}: {
  /** Pass a saved goal to edit it. Leave out to start a new goal from a sample activity. */
  initial?: DogGoal;
  submitLabel: string;
  onSubmit: (values: GoalValues) => Promise<void>;
  /** Lock the whole form while something else on the screen, such as a delete, is in progress. */
  disabled?: boolean;
  /** The unit cannot change because activity is already logged in it. */
  unitLocked?: boolean;
}) {
  const theme = useTheme();
  const editing = initial !== undefined;
  const [templateKey, setTemplateKey] = useState<string | null>(null);
  const [form, setForm] = useState<GoalFormInput>(initial ? formInputFromGoal(initial) : formInputFromTemplate(null));
  const [errors, setErrors] = useState<GoalFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const busy = saving || disabled;

  function set<K extends keyof GoalFormInput>(key: K, value: GoalFormInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function pickTemplate(key: string) {
    setTemplateKey(key);
    const template = GOAL_TEMPLATES.find((t) => t.key === key) ?? null;
    // Keep who set the goal; everything else restarts from the template (or blank for custom).
    setForm((prev) => ({ ...formInputFromTemplate(template), source: prev.source, prescribedBy: prev.prescribedBy }));
    setErrors({});
  }

  const measure = measureOfUnit(form.unit);
  const startMeasure = initial ? measureOfUnit(initial.unit) : null;
  const template = !editing ? (GOAL_TEMPLATES.find((t) => t.key === templateKey) ?? null) : null;

  // Which ways of counting are offered. A sample activity lists its own; a custom goal offers all four.
  // Once activity is logged, only minutes and hours can be switched, because they convert exactly.
  let measureOptions: GoalMeasure[];
  if (template && templateMeasures(template).length > 0) measureOptions = templateMeasures(template);
  else if (template) measureOptions = [];
  else if (unitLocked) measureOptions = isTimeMeasure(measure) ? ['minutes', 'hours'] : measure === 'times' ? ['times'] : [];
  else measureOptions = ['times', 'minutes', 'hours', 'other'];

  function pickMeasure(next: GoalMeasure) {
    if (busy || next === measure) return;
    setErrors({});
    setForm((prev) => {
      const unit = unitForMeasure(next);
      const metric = retargetMetric(prev.metric, next);
      const defaults = template ? templateDefaults(template, next) : null;
      if (defaults) {
        return {
          ...prev,
          unit,
          metric,
          target: formatAmount(defaults.target, unit),
          quickAmount: defaults.quickAmount !== undefined ? formatAmount(defaults.quickAmount, unit) : '',
        };
      }
      if (isTimeMeasure(measure) && isTimeMeasure(next)) {
        // Minutes and hours are the same thing, so the numbers carry over.
        const carry = (text: string) => {
          const value = text.trim() ? parseAmount(text, prev.unit) : null;
          return value === null ? '' : formatAmount(convertTimeValue(value, measure, next), unit);
        };
        return { ...prev, unit, metric, target: carry(prev.target), quickAmount: carry(prev.quickAmount) };
      }
      // Counting a different way (for example times instead of minutes): the old numbers no longer mean the same.
      return { ...prev, unit, metric, target: '', quickAmount: '' };
    });
  }

  const convertsOnSave = editing && startMeasure !== null && isTimeMeasure(startMeasure) && isTimeMeasure(measure) && startMeasure !== measure;
  const hours = measure === 'hours';

  async function submit() {
    if (busy) return;
    const found = validateGoal(form);
    setErrors(found);
    setSubmitError(null);
    if (found.label || found.unit || found.target || found.quickAmount || found.prescribedBy) return;

    setSaving(true);
    try {
      await onSubmit(parseGoalInput(form));
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save. Try again.');
      setSaving(false);
    }
    // On success the screen navigates away, so busy is left as is.
  }

  return (
    <View style={styles.form}>
      {!editing ? (
        <ChoiceGroup
          label="Start from an activity"
          options={TEMPLATE_OPTIONS}
          value={templateKey}
          onChange={pickTemplate}
          disabled={busy}
        />
      ) : null}

      <TextField
        label="Goal name"
        value={form.label}
        onChangeText={(v) => set('label', v)}
        autoCapitalize="sentences"
        autoComplete="off"
        placeholder="Daily walk"
        error={errors.label}
        editable={!busy}
      />

      {measureOptions.length > 0 ? (
        <>
          <ChoiceGroup
            label="Track by"
            options={measureOptions.map((m) => ({ value: m, label: MEASURE_LABELS[m], spokenLabel: MEASURE_SPOKEN[m] }))}
            value={measure}
            onChange={pickMeasure}
            disabled={busy}
          />
          {convertsOnSave ? (
            <Text style={{ color: theme.muted, fontSize: 13 }}>
              Saving converts the target, the usual amount and everything already logged, so nothing is lost.
            </Text>
          ) : unitLocked && isTimeMeasure(measure) ? (
            <Text style={{ color: theme.muted, fontSize: 13 }}>
              You can switch between minutes and hours at any time. To count another way, add a new goal.
            </Text>
          ) : null}
        </>
      ) : null}

      <TextField
        label="Target (at least)"
        value={form.target}
        onChangeText={(v) => set('target', v)}
        keyboardType={hours ? 'numbers-and-punctuation' : 'decimal-pad'}
        autoComplete="off"
        placeholder={hours ? '1:00' : measure === 'times' ? '2' : '60'}
        hint={hours ? 'Hours and minutes, like 1:30.' : undefined}
        error={errors.target}
        editable={!busy}
      />

      <TextField
        label="Usual amount (optional)"
        value={form.quickAmount}
        onChangeText={(v) => set('quickAmount', v)}
        keyboardType={hours ? 'numbers-and-punctuation' : 'decimal-pad'}
        autoComplete="off"
        placeholder={hours ? '0:30' : measure === 'times' ? '1' : '30'}
        error={errors.quickAmount}
        hint="One typical log, such as one walk. It adds a one-tap button on your dog's page. Leave empty for no button."
        editable={!busy}
      />

      {measure === 'other' ? (
        <TextField
          label="Unit (optional)"
          value={form.unit}
          onChangeText={(v) => set('unit', v)}
          autoCapitalize="none"
          autoComplete="off"
          placeholder="cups"
          error={errors.unit}
          hint={unitLocked ? 'The unit cannot change once activity is logged. Add a new goal to use a different unit.' : undefined}
          editable={!busy && !unitLocked}
        />
      ) : null}

      <ChoiceGroup label="How often" options={PERIOD_OPTIONS} value={form.period} onChange={(v) => set('period', v)} disabled={busy} />

      <ChoiceGroup
        label="Who set this goal?"
        options={SOURCE_OPTIONS}
        value={form.source}
        onChange={(v) => set('source', v)}
        disabled={busy}
      />

      {form.source === 'vet' ? (
        <>
          <TextField
            label="Vet's name (optional)"
            value={form.prescribedBy}
            onChangeText={(v) => set('prescribedBy', v)}
            autoCapitalize="words"
            autoComplete="off"
            placeholder="Dr. Lee"
            error={errors.prescribedBy}
            editable={!busy}
          />
          <Text style={{ color: theme.muted, fontSize: 13 }}>
            Enter the target exactly as your vet gave it. Watchdog tracks activity and does not give medical advice.
          </Text>
        </>
      ) : null}

      {editing ? (
        <ChoiceGroup label="Status" options={STATUS_OPTIONS} value={form.status} onChange={(v) => set('status', v)} disabled={busy} />
      ) : null}

      {submitError ? <ErrorMessage>{submitError}</ErrorMessage> : null}
      <PrimaryButton label={submitLabel} onPress={submit} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
});
