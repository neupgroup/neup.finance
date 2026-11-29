import { Tabs } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { useAppTheme } from '@/components/theme/ThemeProvider';

type TabGlyphProps = { symbol: string; color: string };

// Render a lightweight icon that works in Expo Go without extra native modules.
function TabGlyph({ symbol, color }: TabGlyphProps) {
  return <Text style={[styles.glyph, { color }]}>{symbol}</Text>;
}

// Keep the tab bar colors, labels, and spacing aligned with NeupEstate.
export default function TabLayout() {
  const { colors } = useAppTheme();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.navigation, borderTopColor: colors.border, paddingTop: 7 },
        tabBarLabelStyle: { fontFamily: 'Outfit_500Medium', fontSize: 11, marginTop: 2 },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: ({ color }) => <TabGlyph symbol="⌂" color={color} /> }} />
      <Tabs.Screen name="accounts" options={{ title: 'Accounts', tabBarIcon: ({ color }) => <TabGlyph symbol="▤" color={color} /> }} />
      <Tabs.Screen name="finaccounts" options={{ href: null }} />
      <Tabs.Screen name="parties" options={{ title: 'Parties', tabBarIcon: ({ color }) => <TabGlyph symbol="♙" color={color} /> }} />
      <Tabs.Screen name="documents" options={{ title: 'Documents', tabBarIcon: ({ color }) => <TabGlyph symbol="▧" color={color} /> }} />
      <Tabs.Screen name="projects" options={{ title: 'Projects', tabBarIcon: ({ color }) => <TabGlyph symbol="▦" color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color }) => <TabGlyph symbol="◉" color={color} /> }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  glyph: { fontSize: 22, lineHeight: 24, textAlign: 'center', fontFamily: 'Outfit_500Medium' },
});
