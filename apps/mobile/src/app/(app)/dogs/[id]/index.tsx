import { describeGoalSource, displayUnit, formatAge, formatAmount, formatGoalTarget, formatQuickLabel, quickIncrements, quickLogCheck, summarizeGoal, type DogGoal } from '@watchdog/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../../components/Text';
import { DogAvatar } from '../../../../components/DogAvatar';
import { ErrorMessage, PrimaryButton, ProgressBar, SecondaryButton } from '../../../../components/ui';
import { chooseAndUploadPhoto, removePhoto, usePhotoUrl } from '../../../../lib/dogPhotos';
import { createEntry, deleteEntry } from '../../../../lib/entries';
import { useTheme } from '../../../../lib/theme';
import { useDog } from '../../../../lib/useDogs';
import { useWeekEntries } from '../../../../lib/useEntries';
import { useGoals } from '../../../../lib/useGoals';

export default function DogScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const { dog, loaded, error, reload } = useDog(id);
  const goalList = useGoals(id);
  const weekEntries = useWeekEntries(id);
  // The last one-tap entry, so it can be edited or undone straight away.
  const [quick, setQuick] = useState<{ goalId: string; entryId: string } | null>(null);
  const [quickBusy, setQuickBusy] = useState(false);
  // The one-tap button waiting for a yes: the tap would meet the goal, or could repeat a medication dose.
  const [confirming, setConfirming] = useState<{ goalId: string; amount: number; kind: 'completes' | 'repeat-dose' } | null>(null);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoUrl = usePhotoUrl(dog?.photoPath ?? null, dog?.updatedAt ?? '');

  async function changePhoto() {
    if (!dog || photoBusy) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      if (await chooseAndUploadPhoto(dog)) reload();
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not save the photo. Try again.');
    }
    setPhotoBusy(false);
  }

  async function deletePhoto() {
    if (!dog || photoBusy) return;
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await removePhoto(dog);
      reload();
    } catch (e) {
      setPhotoError(e instanceof Error ? e.message : 'Could not remove the photo. Try again.');
    }
    setPhotoBusy(false);
  }

  async function quickLog(goal: DogGoal, amount: number, confirmed = false) {
    if (quickBusy) return;
    if (!confirmed && weekEntries.entries) {
      const progress = summarizeGoal(goal, weekEntries.entries, weekEntries.now);
      const kind = quickLogCheck(goal, progress, amount);
      if (kind) {
        setConfirming({ goalId: goal.id, amount, kind });
        setQuickError(null);
        return;
      }
    }
    setConfirming(null);
    setQuickBusy(true);
    setQuickError(null);
    try {
      const entry = await createEntry(goal, { value: amount, loggedAt: new Date(), note: null });
      setQuick({ goalId: goal.id, entryId: entry.id });
      weekEntries.reload();
    } catch (e) {
      setQuickError(e instanceof Error ? e.message : 'Could not save. Try again.');
    }
    setQuickBusy(false);
  }

  async function undoQuick(entryId: string) {
    if (quickBusy) return;
    setQuickBusy(true);
    setQuickError(null);
    try {
      await deleteEntry(entryId);
      setQuick(null);
      weekEntries.reload();
    } catch (e) {
      setQuickError(e instanceof Error ? e.message : 'Could not undo. Try again.');
    }
    setQuickBusy(false);
  }

  if (error) {
    return (
      <View style={styles.container}>
        <ErrorMessage>{error}</ErrorMessage>
        <SecondaryButton label="Try again" onPress={reload} />
      </View>
    );
  }

  if (!loaded) {
    return <ActivityIndicator accessibilityLabel="Loading dog" style={styles.loading} />;
  }

  if (!dog) {
    return (
      <View style={styles.container}>
        <Text style={[styles.title, { color: theme.text }]}>Dog not found</Text>
        <Text style={{ color: theme.muted }}>It may have been deleted.</Text>
        <PrimaryButton label="Back to your dogs" onPress={() => router.dismissAll()} />
      </View>
    );
  }

  const age = formatAge(dog.birthDate);
  const rows: [string, string][] = [
    ['Breed', dog.breed ?? 'Not set'],
    ['Age', age ?? 'Not set'],
    ['Birth date', dog.birthDate ?? 'Not set'],
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: dog.name }} />
      <View style={styles.avatarBlock}>
        <DogAvatar name={dog.name} url={photoUrl} />
        <View style={styles.photoLinks}>
          <Text
            accessibilityRole="button"
            accessibilityState={{ disabled: photoBusy }}
            onPress={changePhoto}
            style={[styles.link, { color: theme.primary, opacity: photoBusy ? 0.6 : 1 }]}
          >
            {photoBusy ? 'Saving…' : dog.photoPath ? 'Change photo' : 'Upload photo'}
          </Text>
          {dog.photoPath && !photoBusy ? (
            <Text accessibilityRole="button" onPress={deletePhoto} style={[styles.link, { color: theme.muted }]}>
              Remove
            </Text>
          ) : null}
        </View>
        {photoError ? <ErrorMessage>{photoError}</ErrorMessage> : null}
      </View>
      <Text style={[styles.title, { color: theme.text, textAlign: 'center' }]}>{dog.name}</Text>

      <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
        {rows.map(([label, value]) => (
          <View key={label} style={styles.row}>
            <Text style={[styles.label, { color: theme.muted }]}>{label}</Text>
            <Text style={[styles.units, { color: theme.text }]}>{value}</Text>
          </View>
        ))}
      </View>

      <Text style={[styles.sectionTitle, { color: theme.text }]}>Goals</Text>

      {goalList.error ? (
        <View style={styles.block}>
          <ErrorMessage>{goalList.error}</ErrorMessage>
          <SecondaryButton label="Try again" onPress={goalList.reload} />
        </View>
      ) : null}

      {goalList.goals === null && !goalList.error ? <ActivityIndicator accessibilityLabel="Loading goals" /> : null}

      {goalList.goals && goalList.goals.length === 0 ? (
        <View style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <Text style={[styles.label, { color: theme.muted }]}>
            No goals yet. Add one, such as a daily walk, to start tracking how {dog.name} is doing.
          </Text>
        </View>
      ) : null}

      {weekEntries.error ? (
        <View style={styles.block}>
          <ErrorMessage>{weekEntries.error}</ErrorMessage>
          <SecondaryButton label="Try again" onPress={weekEntries.reload} />
        </View>
      ) : null}

      {quickError ? <ErrorMessage>{quickError}</ErrorMessage> : null}

      {goalList.goals?.map((goal) => {
        const active = goal.status === 'active';
        const progress = active && weekEntries.entries ? summarizeGoal(goal, weekEntries.entries, weekEntries.now) : null;
        return (
          <View
            key={goal.id}
            style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder, opacity: active ? 1 : 0.7 }]}
          >
            <View style={styles.goalHeader}>
              <Text style={[styles.goalTitle, { color: theme.text }]}>{goal.label}</Text>
              {!active ? <Text style={[styles.label, { color: theme.muted }]}>Paused</Text> : null}
              {progress?.met ? <Text style={[styles.units, { color: theme.info }]}>Goal met</Text> : null}
            </View>
            {progress ? (
              <>
                <Text style={[styles.units, { color: theme.text }]}>{progress.text}</Text>
                <ProgressBar percent={progress.percent} met={progress.met} label={`${goal.label}: ${progress.text}`} />
              </>
            ) : (
              <Text style={[styles.units, { color: theme.text }]}>{formatGoalTarget(goal)}</Text>
            )}
            <Text style={[styles.label, { color: theme.muted }]}>
              {progress ? `${formatGoalTarget(goal)} · ` : ''}
              {describeGoalSource(goal)}
            </Text>
            {(() => {
              // Shows the one-tap entry as it is now, so an edit is reflected and a removal hides it.
              const last = quick?.goalId === goal.id ? weekEntries.entries?.find((e) => e.id === quick.entryId) : undefined;
              return last ? (
                <View style={styles.undoRow}>
                  <Text style={[styles.label, { color: theme.info, flexShrink: 1 }]}>
                    Logged {formatAmount(last.value, goal.unit)}
                    {goal.unit ? ` ${displayUnit(goal.unit)}` : ''}
                  </Text>
                  <Text
                    accessibilityRole="button"
                    onPress={() => router.push(`/dogs/${dog.id}/entry/${last.id}`)}
                    style={[styles.link, { color: theme.primary }]}
                  >
                    Edit
                  </Text>
                  <Text accessibilityRole="button" onPress={() => undoQuick(last.id)} style={[styles.link, { color: theme.primary }]}>
                    Undo
                  </Text>
                </View>
              ) : null;
            })()}
            {confirming?.goalId === goal.id ? (
              <View style={styles.confirm}>
                <Text style={[styles.units, { color: theme.text }]}>
                  {confirming.kind === 'repeat-dose'
                    ? `You have already logged ${goal.period === 'daily' ? "today's" : "this week's"} dose. Log another?`
                    : `This will meet ${goal.period === 'daily' ? "today's" : "this week's"} goal. Log ${formatQuickLabel(confirming.amount, goal.unit)}?`}
                </Text>
                <View style={styles.actions}>
                  <View style={styles.action}>
                    <PrimaryButton label={`Log ${formatQuickLabel(confirming.amount, goal.unit)}`} onPress={() => quickLog(goal, confirming.amount, true)} busy={quickBusy} />
                  </View>
                  <View style={styles.action}>
                    <SecondaryButton label="Cancel" onPress={() => setConfirming(null)} disabled={quickBusy} />
                  </View>
                </View>
              </View>
            ) : null}
            {active && confirming?.goalId !== goal.id ? (
              <View style={styles.actions}>
                {quickIncrements(goal).map((amount) => (
                  <View key={amount} style={styles.action}>
                    <PrimaryButton label={formatQuickLabel(amount, goal.unit)} onPress={() => quickLog(goal, amount)} busy={quickBusy} />
                  </View>
                ))}
              </View>
            ) : null}
            <View style={styles.quietRow}>
              {active ? (
                <Text
                  accessibilityRole="button"
                  onPress={() => router.push(`/dogs/${dog.id}/log/${goal.id}`)}
                  style={[styles.link, styles.quietLink, { color: theme.primary }]}
                >
                  Update Log
                </Text>
              ) : null}
              <Text
                accessibilityRole="button"
                onPress={() => router.push(`/dogs/${dog.id}/goals/${goal.id}`)}
                style={[styles.link, styles.quietLink, { color: theme.muted }]}
              >
                Edit goal
              </Text>
            </View>
          </View>
        );
      })}

      <PrimaryButton label="Add a goal" onPress={() => router.push(`/dogs/${dog.id}/goals/new`)} />

      <SecondaryButton label="Edit details" onPress={() => router.push(`/dogs/${dog.id}/edit`)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  loading: { marginTop: 32 },
  title: { fontSize: 28, fontWeight: '700' },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sectionTitle: { fontSize: 16, fontWeight: '600', marginTop: 8 },
  block: { gap: 12 },
  goalHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  goalTitle: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  actions: { flexDirection: 'row', gap: 12 },
  confirm: { gap: 8 },
  avatarBlock: { alignItems: 'center', gap: 4 },
  photoLinks: { flexDirection: 'row', gap: 16 },
  undoRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  // The card's three text styles: goalTitle (header), units, label. Links use the label style.
  units: { fontSize: 16 },
  label: { fontSize: 14, fontWeight: '600' },
  link: { fontSize: 14, fontWeight: '600', paddingVertical: 8 },
  quietRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  // Keeps the tap area at 44 pt high even though the link is plain text.
  quietLink: { minHeight: 44, textAlignVertical: 'center', lineHeight: 28 },
  action: { flex: 1 },
});
