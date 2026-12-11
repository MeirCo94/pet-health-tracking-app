import { Ionicons } from '@expo/vector-icons';
import type { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { useTheme } from '../lib/theme';
import { textLabel } from '../lib/typography';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

/** The four main screens, in order. `route` is the file name under `app/(app)/(tabs)/`. Profile is the My Pets screen (`index`), the app's home. */
const TABS = [
  { route: 'track', label: 'Track', icon: 'trending-up' },
  { route: 'vet', label: 'Vet', icon: 'paw' },
  { route: 'owners', label: 'Owners', icon: 'chatbubble' },
  { route: 'index', label: 'Profile', icon: 'person' },
] as const;

/** Bottom tab bar from the design system: solid icon over a label, active tab in `primary` with a bar on top. */
export function TabBar({ state, emitter, navigateToTab, insets }: TabBarProps) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { backgroundColor: theme.bar, paddingBottom: insets.bottom }]}>
      {TABS.map((tab) => {
        const index = state.routes.findIndex((r) => r.name === tab.route);
        if (index < 0) return null;
        const route = state.routes[index];
        const active = state.index === index;
        const color = active ? theme.primary : theme.muted;
        function onPress() {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!active && !event.defaultPrevented) navigateToTab(route.key);
        }
        return (
          <Pressable
            key={tab.route}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={tab.label}
            onPress={onPress}
            style={styles.tab}
          >
            {active ? <View style={[styles.indicator, { backgroundColor: theme.primary }]} /> : null}
            <Ionicons name={tab.icon} size={24} color={color} />
            <Text style={[textLabel, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 4 },
  indicator: { position: 'absolute', top: 0, left: 16, right: 16, height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
});
