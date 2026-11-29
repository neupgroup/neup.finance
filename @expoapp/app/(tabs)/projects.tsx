import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { FinanceEmptyState, FinancePage } from '@/components/finance/FinanceUI';
import { useAppTheme } from '@/components/theme/ThemeProvider';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';
import { runApi } from '@neup/core/infrastructure/api';

type Project = { id: string; name: string; status: string; roles: string[] };

// Load projects the signed-in account can access from the finance API.
async function getProjects(token: string): Promise<Project[]> {
  const response = await runApi<Project[] | { error?: string }>({
    baseUrl: (process.env.EXPO_PUBLIC_API_BASE_URL || 'https://neupgroup.com/estate').replace(/\/$/, ''),
    path: '/bridge/api.v1/projects',
    headers: { 'x-auth-account': token, Accept: 'application/json' },
  });
  if (!response.ok) {
    const body = response.body as { error?: string };
    throw new Error(body?.error || `Unable to load projects (${response.status}).`);
  }
  if (!Array.isArray(response.body)) throw new Error('The projects response was invalid.');
  return response.body;
}

// Show accessible projects and allow a user to retry a failed request.
export default function ProjectsScreen() {
  const { colors } = useAppTheme();
  const { token, authenticated } = useAuthSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const loadProjects = useCallback(async () => {
    if (!authenticated || !token) {
      setProjects([]);
      setError('Sign in to view your projects.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setProjects(await getProjects(token));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load projects.');
    } finally {
      setLoading(false);
    }
  }, [authenticated, token]);

  useEffect(() => { void loadProjects(); }, [loadProjects, reloadKey]);

  return (
    <FinancePage title="Projects" subtitle="Keep budgets and project costs on track.">
      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.accent} />
          <Text style={[styles.stateText, { color: colors.muted }]}>Loading projects…</Text>
        </View>
      ) : error ? (
        <View style={[styles.messageCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.messageTitle, { color: colors.text }]}>Projects could not be loaded</Text>
          <Text style={[styles.messageText, { color: colors.muted }]}>{error}</Text>
          {authenticated ? (
            <Pressable accessibilityRole="button" onPress={() => setReloadKey((value) => value + 1)} style={[styles.retry, { backgroundColor: colors.accent }]}>
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          ) : null}
        </View>
      ) : projects.length === 0 ? (
        <FinanceEmptyState title="No projects found" message="Projects shared with your account will appear here." />
      ) : (
        <View style={styles.projectList}>
          {projects.map((project) => (
            <View key={project.id} style={[styles.projectCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.projectMark, { backgroundColor: colors.subtle }]}>
                <Text style={[styles.projectMarkText, { color: colors.accent }]}>{project.name.trim().charAt(0).toUpperCase() || 'P'}</Text>
              </View>
              <View style={styles.projectCopy}>
                <Text style={[styles.projectName, { color: colors.text }]}>{project.name}</Text>
                <Text style={[styles.projectMeta, { color: colors.muted }]}>{project.roles.join(' · ') || 'Project member'}</Text>
              </View>
              <View style={[styles.status, { backgroundColor: colors.subtle }]}>
                <Text style={[styles.statusText, { color: colors.accent }]}>{project.status}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
    </FinancePage>
  );
}

const styles = StyleSheet.create({
  state: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12 },
  stateText: { fontFamily: 'Outfit_400Regular', fontSize: 14 },
  messageCard: { borderWidth: 1, borderRadius: 20, padding: 22, alignItems: 'center' },
  messageTitle: { fontFamily: 'Outfit_600SemiBold', fontSize: 17, textAlign: 'center' },
  messageText: { fontFamily: 'Outfit_400Regular', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 6 },
  retry: { marginTop: 18, paddingHorizontal: 18, paddingVertical: 11, borderRadius: 12 },
  retryText: { color: '#FFFFFF', fontFamily: 'Outfit_600SemiBold', fontSize: 14 },
  projectList: { gap: 12 },
  projectCard: { minHeight: 82, borderWidth: 1, borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 13 },
  projectMark: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  projectMarkText: { fontFamily: 'Outfit_700Bold', fontSize: 20 },
  projectCopy: { flex: 1, gap: 4 },
  projectName: { fontFamily: 'Outfit_600SemiBold', fontSize: 15 },
  projectMeta: { fontFamily: 'Outfit_400Regular', fontSize: 12 },
  status: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 9 },
  statusText: { fontFamily: 'Outfit_500Medium', fontSize: 11, textTransform: 'capitalize' },
});
