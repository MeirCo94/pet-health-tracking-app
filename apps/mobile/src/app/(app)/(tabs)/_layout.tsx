import { Tabs } from 'expo-router';
import { TabBar } from '../../../components/TabBar';
import { useTheme } from '../../../lib/theme';

/** The four main screens. Everything else is pushed on top of these and hides the tab bar. */
export default function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.background } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Track' }} />
      <Tabs.Screen name="vet" options={{ title: 'Vet' }} />
      <Tabs.Screen name="owners" options={{ title: 'Owners' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
