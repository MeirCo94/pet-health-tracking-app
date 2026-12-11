import { Stack } from 'expo-router';
import { useTheme } from '../../lib/theme';

export default function AppLayout() {
  const theme = useTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: theme.background },
        headerTintColor: theme.text,
        headerTitleStyle: { fontFamily: 'Inter_600SemiBold' },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="dogs/new" options={{ title: 'Add pet' }} />
      <Stack.Screen name="dogs/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="dogs/[id]/edit" options={{ title: 'Edit pet' }} />
      <Stack.Screen name="dogs/[id]/goals/new" options={{ title: 'Add goal' }} />
      <Stack.Screen name="dogs/[id]/goals/[goalId]" options={{ title: 'Edit goal' }} />
      <Stack.Screen name="dogs/[id]/log/[goalId]" options={{ title: 'Log activity' }} />
      <Stack.Screen name="dogs/[id]/entry/[entryId]" options={{ title: 'Edit entry' }} />
    </Stack>
  );
}
