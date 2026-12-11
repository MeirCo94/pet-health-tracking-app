import { formatAge, type Dog } from '@watchdog/shared';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { DogAvatar } from '../../../components/DogAvatar';
import { Text } from '../../../components/Text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ErrorMessage, PrimaryButton, SecondaryButton } from '../../../components/ui';
import { useSession } from '../../../lib/auth';
import { usePhotoUrl } from '../../../lib/dogPhotos';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/theme';
import { textLabel, textUnits } from '../../../lib/typography';
import { useDogs } from '../../../lib/useDogs';

const AVATAR_SIZE = 48;
const SIGN_OUT_FAILED = 'Could not sign out. Check your connection and try again.';

function PetCard({ dog }: { dog: Dog }) {
  const theme = useTheme();
  const photoUrl = usePhotoUrl(dog.photoPath, dog.updatedAt);
  const details = [dog.breed, formatAge(dog.birthDate)].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${dog.name}${details ? `, ${details}` : ''}`}
      onPress={() => router.push(`/dogs/${dog.id}`)}
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
    >
      <DogAvatar name={dog.name} url={photoUrl} size={AVATAR_SIZE} />
      <View style={styles.cardText}>
        <Text style={[styles.cardTitle, { color: theme.text }]}>{dog.name}</Text>
        <Text style={[textLabel, { color: theme.muted }]}>{details || 'No details yet'}</Text>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const theme = useTheme();
  const { session } = useSession();
  const { dogs, error, reload } = useDogs();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(null);
    try {
      // On success the session clears and the router moves to the sign-in screen.
      const { error: failure } = await supabase.auth.signOut();
      if (failure) setSignOutError(SIGN_OUT_FAILED);
    } catch {
      setSignOutError(SIGN_OUT_FAILED);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: theme.text }]}>My Pets</Text>

        {error ? (
          <View style={styles.block}>
            <ErrorMessage>{error}</ErrorMessage>
            <SecondaryButton label="Try again" onPress={reload} />
          </View>
        ) : null}

        {dogs === null && !error ? <ActivityIndicator accessibilityLabel="Loading pets" style={styles.block} /> : null}

        {dogs && dogs.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
            <Text style={[styles.emptyTitle, { color: theme.text }]}>No pets yet</Text>
            <Text style={[textUnits, { color: theme.muted }]}>
              Add your first pet to start setting goals and tracking how they are doing.
            </Text>
            <PrimaryButton label="Add your first pet" onPress={() => router.push('/dogs/new')} />
          </View>
        ) : null}

        {dogs && dogs.length > 0 ? (
          <>
            {dogs.map((dog) => (
              <PetCard key={dog.id} dog={dog} />
            ))}
            <PrimaryButton label="Add a pet" onPress={() => router.push('/dogs/new')} />
          </>
        ) : null}

        <View style={[styles.account, { borderTopColor: theme.borderSubtle }]}>
          <Text style={[textLabel, { color: theme.muted }]}>Signed in as {session?.user.email ?? 'unknown'}</Text>
          {signOutError ? <ErrorMessage>{signOutError}</ErrorMessage> : null}
          <SecondaryButton label="Settings" onPress={() => router.push('/settings')} />
          <SecondaryButton label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signOut} disabled={signingOut} />
        </View>
      </ScrollView>
      <StatusBar style="auto" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '700' },
  block: { gap: 12 },
  empty: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  card: { borderWidth: 1, borderRadius: 12, padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center' },
  cardText: { flex: 1, gap: 4 },
  cardTitle: { fontSize: 16, fontWeight: '600' },
  account: { marginTop: 24, paddingTop: 16, borderTopWidth: 1, gap: 12 },
});
