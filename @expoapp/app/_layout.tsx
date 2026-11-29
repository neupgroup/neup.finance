import { Outfit_400Regular, Outfit_500Medium, Outfit_600SemiBold, Outfit_700Bold, useFonts } from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AuthSessionProvider } from '@neup/auth/AuthSessionProvider';
import { AuthDatabaseSync } from '@neup/auth/AuthDatabaseSync';
import { initializeEstateDatabase } from '@neup/core/database/estate';
import { ThemeProvider } from '@/components/theme/ThemeProvider';
import { ProjectProvider } from '@/components/finance/ProjectData';

void SplashScreen.preventAutoHideAsync();

// Load the reference app's Outfit typography before showing the first route.
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    'outfit.regular.ttf': Outfit_400Regular,
    'outfit.medium.ttf': Outfit_500Medium,
    'outfit.semibold.ttf': Outfit_600SemiBold,
    'outfit.bold.ttf': Outfit_700Bold,
  });

  useEffect(() => {
    initializeEstateDatabase();
    if (fontsLoaded) void SplashScreen.hideAsync();
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider>
      <AuthSessionProvider successRoute="/(tabs)/home">
        <ProjectProvider>
          <AuthDatabaseSync />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FFFFFF' } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="auth" />
            <Stack.Screen name="(tabs)" />
          </Stack>
        </ProjectProvider>
      </AuthSessionProvider>
    </ThemeProvider>
  );
}
