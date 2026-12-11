import {
  adjustSteps,
  parseEntryInput,
  formatAmount,
  formatTime,
  toLocalDateString,
  validateEntry,
  type DogEntry,
  type DogGoal,
  type EntryFormErrors,
} from '@watchdog/shared';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../../../components/Text';
import { AmountStepper, DateField, ErrorMessage, PrimaryButton, SecondaryButton, TextField } from '../../../../../components/ui';
import { deleteEntry, getEntry, updateEntry } from '../../../../../lib/entries';
import { getGoal } from '../../../../../lib/goals';
import { useTheme } from '../../../../../lib/theme';
import { textUnits } from '../../../../../lib/typography';

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Loads the entry (and its goal, for the unit), then shows the form. */
export default function EditEntryScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ id: string; entryId: string }>();
  const dogId = first(params.id);
  const entryId = first(params.entryId);
  const [entry, setEntry] = useState<DogEntry | null | undefined>(undefined);
  const [goal, setGoal] = useState<DogGoal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!entryId) return;
    setError(null);
    try {
      const found = await getEntry(entryId);
      setGoal(found?.goalId ? await getGoal(found.goalId) : null);
      setEntry(found);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
  }, [entryId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (error) {
    return (
      <View style={styles.container}>
        <ErrorMessage>{error}</ErrorMessage>
        <SecondaryButton label="Try again" onPress={load} />
      </View>
    );
  }
  if (entry === undefined) return <ActivityIndicator accessibilityLabel="Loading entry" style={styles.loading} />;
  if (!entry || entry.dogId !== dogId) {
    return (
      <View style={styles.container}>
        <Text style={[textUnits, { color: theme.text }]}>Entry not found.</Text>
        <Text style={{ color: theme.muted }}>It may have been removed.</Text>
        <SecondaryButton label="Go back" onPress={() => router.back()} />
      </View>
    );
  }
  if (entry.source !== 'manual') {
    return (
      <View style={styles.container}>
        <Text style={[textUnits, { color: theme.text }]}>This entry came from a device.</Text>
        <Text style={{ color: theme.muted }}>Only entries you logged by hand can be edited.</Text>
        <SecondaryButton label="Go back" onPress={() => router.back()} />
      </View>
    );
  }
  return <EntryForm entry={entry} goal={goal} />;
}

function EntryForm({ entry, goal }: { entry: DogEntry; goal: DogGoal | null }) {
  const theme = useTheme();
  const unit = goal?.unit ?? '';
  const [loggedAt] = useState(() => new Date(entry.loggedAt));
  const [value, setValue] = useState(formatAmount(entry.value, goal?.unit));
  const [date, setDate] = useState(toLocalDateString(loggedAt));
  const [time, setTime] = useState(formatTime(loggedAt));
  const [note, setNote] = useState(entry.note ?? '');
  const [errors, setErrors] = useState<EntryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const busy = saving || deleting;

  async function save() {
    if (busy) return;
    const input = { value, date, time, note };
    const found = validateEntry(input, new Date(), goal?.unit ?? null);
    setErrors(found);
    setSubmitError(null);
    if (found.value || found.date || found.time || found.note) return;
    setSaving(true);
    try {
      await updateEntry(entry.id, parseEntryInput(input, goal?.unit ?? null));
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not save. Try again.');
      setSaving(false);
      return;
    }
    router.back();
  }

  async function remove() {
    if (busy) return;
    setDeleting(true);
    setSubmitError(null);
    try {
      await deleteEntry(entry.id);
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Could not remove. Try again.');
      setDeleting(false);
      return;
    }
    router.back();
  }

  return (
    <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Text style={[styles.title, { color: theme.text }]}>{goal ? goal.label : 'Entry'}</Text>
      <AmountStepper
        label="Amount"
        value={value}
        onChange={setValue}
        steps={adjustSteps(goal?.unit ?? null)}
        unit={unit}
        error={errors.value}
        disabled={busy}
      />
      <View style={styles.when}>
        <View style={styles.whenDate}>
          <DateField label="Date" value={date} onChange={setDate} maxDate={new Date()} error={errors.date} disabled={busy} />
        </View>
        <View style={styles.whenTime}>
          <TextField
            label="Time (24-hour)"
            value={time}
            onChangeText={setTime}
            keyboardType="numbers-and-punctuation"
            autoComplete="off"
            autoCorrect={false}
            maxLength={5}
            placeholder="14:30"
            error={errors.time}
            editable={!busy}
          />
        </View>
      </View>
      <TextField label="Note (optional)" value={note} onChangeText={setNote} autoComplete="off" error={errors.note} editable={!busy} />
      {submitError ? <ErrorMessage>{submitError}</ErrorMessage> : null}
      <PrimaryButton label="Update entry" onPress={save} busy={saving} />
      <SecondaryButton label={deleting ? 'Removing…' : 'Delete entry'} onPress={remove} disabled={busy} danger />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 24, maxWidth: 560, width: '100%', alignSelf: 'center' },
  loading: { marginTop: 32 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center' },
  when: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' },
  whenDate: { flexGrow: 1, minWidth: 180 },
  whenTime: { width: 140 },
});
