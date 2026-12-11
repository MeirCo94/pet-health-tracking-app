import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../../components/Text';
import { ErrorMessage, SecondaryButton } from '../../../components/ui';
import { useSession } from '../../../lib/auth';
import { supabase } from '../../../lib/supabase';
import { useTheme } from '../../../lib/theme';
import { textLabel } from '../../../lib/typography';

const SIGN_OUT_FAILED = 'Could not sign out. Check your connection and try again.';

/** The signed-in person: who they are, their settings and signing out. */
export default function ProfileScreen() {
  const theme = useTheme();
  const { session } = useSession();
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
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.title, { color: theme.text }]}>Profile</Text>
        <View style={styles.block}>
          <Text style={[textLabel, { color: theme.muted }]}>Signed in as {session?.user.email ?? 'unknown'}</Text>
          {signOutError ? <ErrorMessage>{signOutError}</ErrorMessage> : null}
          <SecondaryButton label="Settings" onPress={() => router.push('/settings')} />
          <SecondaryButton label={signingOut ? 'Signing out…' : 'Sign out'} onPress={signOut} disabled={signingOut} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 24, gap: 16, maxWidth: 560, width: '100%', alignSelf: 'center' },
  title: { fontSize: 28, fontWeight: '700' },
  block: { gap: 12 },
});
