'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@neup/components/ui/button';
import { Input } from '@neup/components/ui/input';
import { Label } from '@neup/components/ui/label';
import { LinkButton } from '@neup/components/ui/link-button';
import { Skeleton } from '@neup/components/ui/skeleton';
import { useToast } from '@neup/core/hooks/useToast';
import { saveProjectTaxes, useProjectTaxes, type ProjectTax } from '@/core/hooks/api';
import { CardGroup, CardGroupItem } from '@/components/ui/card-group';

// Create a uniquely identified blank tax rate row.
function createTaxRow(): ProjectTax {
  return { id: crypto.randomUUID(), name: '', rate: 0 };
}

// Manage the tax names and rates available to this project.
export default function BookTaxesPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('book')?.trim();
  const { data: savedTaxes, isLoading } = useProjectTaxes(projectId || undefined);
  const { toast } = useToast();
  const [draft, setDraft] = useState<ProjectTax[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const taxes = draft ?? savedTaxes ?? [];
  const canEdit = Boolean(projectId);
  const accountsHref = `/finaccounts${projectId ? `?book=${encodeURIComponent(projectId)}` : ''}`;

  // Update one tax definition field in the editable draft.
  const updateTax = (id: string, field: 'name' | 'rate', value: string) => {
    setDraft((current) => (current ?? savedTaxes ?? []).map((tax) => tax.id === id
      ? { ...tax, [field]: field === 'rate' ? Number(value) : value }
      : tax));
  };

  // Save project tax definitions through the authorized project API.
  const saveTaxes = async () => {
    setIsSaving(true);
    try {
      const saved = await saveProjectTaxes(taxes.map((tax) => ({ ...tax, name: tax.name.trim() })));
      setDraft(saved);
      toast({ name: 'app', title: 'Taxes saved', description: 'The project tax rates are ready to use.' });
    } catch (error) {
      toast({ name: 'app', state: 'error', title: 'Could not save taxes', description: error instanceof Error ? error.message : 'Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  const hasInvalidRows = useMemo(() => taxes.some((tax) => !tax.name.trim() || !Number.isFinite(tax.rate) || tax.rate < 0 || tax.rate > 100), [taxes]);

  return (
    <main className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-primary">Books</p>
          <h1 className="text-3xl font-bold tracking-tight">Taxes</h1>
          <p className="text-muted-foreground">Define the tax names and rates available on sales documents and customer payments.</p>
        </div>
        <LinkButton href={accountsHref} type="outlined" variant="primary">Back to accounts</LinkButton>
      </header>

      {!canEdit ? (
        <CardGroup>
          <CardGroupItem className="text-sm text-muted-foreground">Select a project to manage its tax rates.</CardGroupItem>
        </CardGroup>
      ) : (
        <CardGroup>
          <CardGroupItem>
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-semibold">Project tax rates</h2><p className="text-sm text-muted-foreground">Rates are percentages and can range from 0% to 100%.</p></div>
            <Button htmlType="button" type="outlined" variant="primary" onClick={() => setDraft((current) => [...(current ?? savedTaxes ?? []), createTaxRow()])}><Plus className="mr-2 h-4 w-4" />Add tax</Button>
          </div>

          {isLoading ? (
            <CardGroup aria-label="Loading tax rates" aria-busy="true">
              {[0, 1].map((row) => (
                <CardGroupItem key={row} className="grid gap-3 sm:grid-cols-[1fr_180px_40px] sm:items-end">
                  <div className="space-y-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-10 w-full" /></div>
                  <div className="space-y-2"><Skeleton className="h-4 w-16" /><Skeleton className="h-10 w-full" /></div>
                  <Skeleton className="h-10 w-10 justify-self-end" />
                </CardGroupItem>
              ))}
            </CardGroup>
          ) : taxes.length ? (
            <CardGroup>
              {taxes.map((tax) => <CardGroupItem key={tax.id} className="grid gap-3 sm:grid-cols-[1fr_180px_40px] sm:items-end">
                <div className="space-y-2"><Label htmlFor={`tax-name-${tax.id}`}>Tax name</Label><Input id={`tax-name-${tax.id}`} value={tax.name} onChange={(event) => updateTax(tax.id, 'name', event.target.value)} placeholder="e.g. VAT" /></div>
                <div className="space-y-2"><Label htmlFor={`tax-rate-${tax.id}`}>Rate (%)</Label><Input id={`tax-rate-${tax.id}`} type="number" min="0" max="100" step="0.01" value={tax.rate} onChange={(event) => updateTax(tax.id, 'rate', event.target.value)} /></div>
                <Button htmlType="button" type="ghost" variant="tertiary" size="icon" aria-label={`Remove ${tax.name || 'tax'}`} onClick={() => setDraft((current) => (current ?? savedTaxes ?? []).filter((item) => item.id !== tax.id))}><Trash2 className="h-4 w-4" /></Button>
              </CardGroupItem>)}
            </CardGroup>
          ) : (
            <CardGroup>
              <CardGroupItem className="text-center text-sm text-muted-foreground">No taxes defined yet. Add the rates this project uses.</CardGroupItem>
            </CardGroup>
          )}

          <div className="flex justify-end"><Button htmlType="button" disabled={isSaving || isLoading || hasInvalidRows} onClick={saveTaxes}>{isSaving ? 'Saving…' : <><Save className="mr-2 h-4 w-4" />Save tax rates</>}</Button></div>
        </section>
          </CardGroupItem>
        </CardGroup>
      )}
    </main>
  );
}
