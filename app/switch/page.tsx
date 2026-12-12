'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Check, FolderKanban, Inbox, PlusCircle } from 'lucide-react';
import { Skeleton } from '@neup/components/ui/skeleton';
import Link from 'next/link';
import { getAccessibleProjects } from '@/core/hooks/api';
import { withAppBasePathInUrl, withoutAppBasePath } from '@/core/helpers/app-path';
import { CardGroup, CardGroupItem } from '@/components/ui/card-group';

type Project = { id: string; name: string; roles: string[] };

// Return the requested destination with the selected project in its query string.
function buildProjectDestination(destination: string, projectId: string, origin: string) {
  const url = new URL(destination, origin);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return new URL('/', origin);
  }
  url.searchParams.delete('redirectsTo');
  url.searchParams.set('book', projectId);
  return url;
}

export default function SwitchPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadProjects() {
      try {
        const items = await getAccessibleProjects();
        if (active) setProjects(items);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Could not load projects.');
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadProjects();
    return () => { active = false; };
  }, []);

  const chooseProject = (projectId: string) => {
    const destination = searchParams.get('redirectsTo') || searchParams.get('returnTo') || '/';
    let url: URL;
    try {
      url = buildProjectDestination(destination, projectId, window.location.origin);
    } catch {
      url = buildProjectDestination('/', projectId, window.location.origin);
    }

    if (url.origin !== window.location.origin) {
      window.location.assign(withAppBasePathInUrl(url).toString());
      return;
    }

    router.push(`${withoutAppBasePath(url.pathname)}${url.search}${url.hash}`);
  };
  const selectedProjectId = searchParams.get('book');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Your Books</h1>
          <p className="text-sm text-muted-foreground">Choose a book to open or create a new one.</p>
        </div>
      </div>

      <div className="w-full space-y-3">
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        {isLoading ? (
          <CardGroup aria-label="Loading books" aria-busy="true">
            {[0, 1, 2, 3].map((item) => (
              <CardGroupItem key={item}>
                <div className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 rounded-lg" />
                  <div className="space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-24" /></div>
                  <Skeleton className="ml-auto h-5 w-5" />
                </div>
              </CardGroupItem>
            ))}
          </CardGroup>
        ) : (
          <CardGroup>
            <CardGroupItem>
              <Link href={`/switch/new${searchParams.toString() ? `?${searchParams.toString()}` : ''}`} className="flex items-center justify-between gap-4">
                <span className="flex min-w-0 items-center gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted"><PlusCircle className="h-5 w-5 text-muted-foreground" /></span>
                  <span className="min-w-0"><span className="block font-medium">Create Book</span><span className="block text-sm text-muted-foreground">Add a new book to organize your finance data.</span></span>
                </span>
                <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />
              </Link>
            </CardGroupItem>

            {projects.length > 0 ? projects.map((project) => {
              const isSelected = project.id === selectedProjectId;
              return (
                <CardGroupItem key={project.id} className={isSelected ? 'bg-primary/10 hover:bg-primary/15' : undefined}>
                  <button type="button" aria-current={isSelected ? 'true' : undefined} className="flex w-full items-center justify-between gap-4 text-left" onClick={() => chooseProject(project.id)}>
                    <span className="flex min-w-0 items-center gap-4">
                      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${isSelected ? 'bg-primary/15' : 'bg-muted'}`}><FolderKanban className={`h-5 w-5 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} /></span>
                      <span className="min-w-0"><span className="block font-medium">{project.name}</span><span className="block text-sm text-muted-foreground">{project.roles.join(', ')}</span></span>
                    </span>
                    {isSelected
                      ? <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary"><Check className="h-5 w-5" />Selected</span>
                      : <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground" />}
                  </button>
                </CardGroupItem>
              );
            }) : (
              <CardGroupItem>
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted"><Inbox className="h-5 w-5 text-muted-foreground" aria-hidden="true" /></span>
                  <span className="space-y-1 text-left"><span className="block font-semibold">No projects found</span><span className="block text-sm text-muted-foreground">Create your first project from the card above.</span></span>
                </div>
              </CardGroupItem>
            )}
          </CardGroup>
        )}
      </div>
    </div>
  );
}
