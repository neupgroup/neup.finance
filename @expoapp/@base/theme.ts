import theme from './theme.json';

export const Colors = {
  light: {
    background: theme.colors.light.background,
    surface: theme.colors.light.surface,
    navigation: theme.colors.light.navigation,
    text: theme.colors.light.text,
    muted: theme.colors.light.muted,
    border: theme.colors.light.border,
    subtle: theme.colors.light.subtle,
    accent: theme.colors.light.accent,
  },
  dark: {
    background: theme.colors.dark.background,
    surface: theme.colors.dark.surface,
    navigation: theme.colors.dark.navigation,
    text: theme.colors.dark.text,
    muted: theme.colors.dark.muted,
    border: theme.colors.dark.border,
    subtle: theme.colors.dark.subtle,
    accent: theme.colors.dark.accent,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;
