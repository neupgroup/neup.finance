import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { runApi } from '@neup/core/infrastructure/api';
import { useAuthSession } from '@neup/auth/AuthSessionProvider';

const FINANCE_API_BASE_URL = 'https://neupgroup.com/finance';
const PROJECT_STORAGE_KEY = 'neup.finance.selected-project';

export type Project = { id: string; name: string; status: string; roles: string[] };
export type FinanceAccount = { id: string; name: string; type: string; bankName?: string | null; branch?: string | null; balance: number; currency: string | null; projectId: string };
export type FinanceParty = { id: string; name: string; type: string; totals: { received: Array<{ currency: string; amount: number }>; sent: Array<{ currency: string; amount: number }> } };

type ProjectContextValue = {
  projects: Project[];
  selectedProject: Project | null;
  selectedProjectId: string | null;
  loadingProjects: boolean;
  projectError: string | null;
  selectProject: (project: Project) => Promise<void>;
  reloadProjects: () => Promise<void>;
};

const ProjectContext = createContext<ProjectContextValue | null>(null);

// Read the saved project choice from secure storage on native devices.
async function readSelectedProjectId() {
  if (Platform.OS === 'web') return typeof window === 'undefined' ? null : window.localStorage.getItem(PROJECT_STORAGE_KEY);
  return SecureStore.getItemAsync(PROJECT_STORAGE_KEY);
}

// Persist the selected project choice for future app launches.
async function writeSelectedProjectId(projectId: string) {
  if (Platform.OS === 'web') window.localStorage.setItem(PROJECT_STORAGE_KEY, projectId);
  else await SecureStore.setItemAsync(PROJECT_STORAGE_KEY, projectId);
}

// Load one authenticated JSON resource from the Finance API.
export async function fetchFinanceResource<T>(token: string, path: string, projectId?: string | null, init?: { method?: 'GET' | 'POST' | 'PUT'; body?: string }): Promise<T> {
  const response = await runApi<T | { error?: string }>({
    baseUrl: FINANCE_API_BASE_URL,
    path,
    method: init?.method,
    body: init?.body,
    query: projectId ? { project: projectId } : {},
    headers: { 'x-auth-account': token, Accept: 'application/json' },
  });
  if (!response.ok) {
    const body = response.body as { error?: string };
    throw new Error(body?.error || `Request failed (${response.status}).`);
  }
  return response.body as T;
}

// Share the available and selected projects across Expo finance screens.
export function ProjectProvider({ children }: PropsWithChildren) {
  const { token, authenticated } = useAuthSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectError, setProjectError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const reloadProjects = useCallback(async () => {
    if (!authenticated || !token) {
      setProjects([]);
      setSelectedProjectId(null);
      setLoadingProjects(false);
      return;
    }
    setLoadingProjects(true);
    setProjectError(null);
    try {
      const [availableProjects, savedProjectId] = await Promise.all([
        fetchFinanceResource<Project[]>(token, '/bridge/api.v1/projects'),
        readSelectedProjectId(),
      ]);
      setProjects(availableProjects);
      const selected = availableProjects.find((project) => project.id === savedProjectId) ?? availableProjects[0] ?? null;
      setSelectedProjectId(selected?.id ?? null);
      if (selected && selected.id !== savedProjectId) await writeSelectedProjectId(selected.id);
    } catch (cause) {
      setProjectError(cause instanceof Error ? cause.message : 'Unable to load projects.');
    } finally {
      setLoadingProjects(false);
    }
  }, [authenticated, token]);

  useEffect(() => { void reloadProjects(); }, [reloadProjects, reloadKey]);

  const selectProject = useCallback(async (project: Project) => {
    setSelectedProjectId(project.id);
    await writeSelectedProjectId(project.id);
  }, []);

  const value = {
    projects,
    selectedProject: projects.find((project) => project.id === selectedProjectId) ?? null,
    selectedProjectId,
    loadingProjects,
    projectError,
    selectProject,
    reloadProjects: async () => { setReloadKey((key) => key + 1); },
  };
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}

// Read project selection and list state inside the provider.
export function useProjects() {
  const value = useContext(ProjectContext);
  if (!value) throw new Error('useProjects must be used inside ProjectProvider.');
  return value;
}
