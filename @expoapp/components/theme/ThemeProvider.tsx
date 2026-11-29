import { createContext, PropsWithChildren, useContext } from 'react';
import { useColorScheme } from 'react-native';
import theme from '@base/theme.json';

type Palette = (typeof theme.colors)['light'];
type ThemeContextValue = { colors: Palette; isDark: boolean };
const ThemeContext = createContext<ThemeContextValue | null>(null);

// Choose the light or dark NeupEstate palette from the current system setting.
export function ThemeProvider({ children }: PropsWithChildren) {
  const isDark = useColorScheme() === 'dark';
  const colors = isDark ? theme.colors.dark : theme.colors.light;

  return <ThemeContext.Provider value={{ colors, isDark }}>{children}</ThemeContext.Provider>;
}

// Read the active palette from a component inside ThemeProvider.
export function useAppTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useAppTheme must be used inside ThemeProvider');
  return context;
}
