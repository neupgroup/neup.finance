'use client';

/*
::neup.documentation::transactions-list-page
::function TransactionsPage()

Renders the main transaction list with one summary row per transaction and
shows any saved line items directly underneath each transaction row.

::end
*/

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, Inbox, PlusCircle } from 'lucide-react';
import { Badge } from '@neup/components/ui/badge';
import { Skeleton } from '@neup/components/ui/skeleton';
import { cn } from '@neup/core/utils';
import { useTransactionsList } from '@/core/hooks/api';
import { CardGroup, CardGroupItem } from '@/components/ui/card-group';

export default function TransactionsPage() {
  const searchParams = useSearchParams();
  const { data: transactions, isLoading } = useTransactionsList();
  const items = transactions ?? [];
  const isCredit = (type: string) => ['sale', 'refund', 'income'].includes(type);
  const formatCurrency = (amount: number, currency: string) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
    }).format(amount);
  const withProject = (href: string) => {
    const url = new URL(href, 'https://transactions.local');
    const projectId = searchParams.get('book')?.trim();
    if (projectId) url.searchParams.set('book', projectId);
    return `${url.pathname}${url.search}${url.hash}`;
  };

  // Render a transaction summary and its saved line items as one grouped card.
  const renderTransactionRow = (transaction: typeof items[number]) => {
    const credit = isCredit(transaction.transaction_type);

    return (
      <CardGroupItem key={transaction.id}>
        <Link href={withProject(`/transactions/${transaction.id}`)} className="block">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', credit ? 'bg-chart-2/20' : 'bg-destructive/20')}>
                {credit ? (
                  <ArrowUpRight className="h-5 w-5 text-chart-2" />
                ) : (
                  <ArrowDownLeft className="h-5 w-5 text-destructive" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{transaction.title}</p>
                  <Badge variant="outline">{transaction.status}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {new Date(transaction.date).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}{' '}
                  [{transaction.accountId}]
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className={cn('font-semibold', credit ? 'text-chart-2' : 'text-foreground')}>
                  {credit ? '+' : ''}
                  {formatCurrency(transaction.total_amount, transaction.currency)}
                </p>
              </div>
              <ArrowUpRight className="h-5 w-5 text-muted-foreground" />
            </div>
          </div>
        </Link>
        {transaction.lines?.length ? (
          <div className="ml-14 mt-3 space-y-2">
            {transaction.lines.map((line) => (
              <div key={line.id ?? `${transaction.id}-${line.line_title}`} className="rounded-md border bg-muted/30 px-3 py-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{line.line_title}</p>
                    <p className="text-xs text-muted-foreground">
                      {line.account} [{line.category}]
                    </p>
                    {line.description ? (
                      <p className="mt-1 text-xs text-muted-foreground">{line.description}</p>
                    ) : null}
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {formatCurrency(line.debit > 0 ? line.debit : line.credit, line.currency)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </CardGroupItem>
    );
  };

  return (

      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">All Transactions</h1>
          <p className="text-sm text-muted-foreground">
            Review every transaction and jump into the add flow from the first card.
          </p>
        </div>
        <div className="w-full">
          {isLoading ? (
            <CardGroup aria-label="Loading transactions" aria-busy="true">
                <CardGroupItem>
                  <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-56" />
                    </div>
                  </div>
                  <Skeleton className="h-9 w-9 rounded-md" />
                  </div>
                </CardGroupItem>
                <CardGroupItem>
                  <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-24" />
                  </div>
                </CardGroupItem>
                <CardGroupItem>
                  <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-52" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-28" />
                  </div>
                </CardGroupItem>
                <CardGroupItem>
                  <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <Skeleton className="h-10 w-10 rounded-lg" />
                    <div className="space-y-2">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-20" />
                  </div>
                </CardGroupItem>
            </CardGroup>
          ) : items.length > 0 ? (
            <CardGroup>
              <CardGroupItem>
                <Link href={withProject('/transactions/new')} className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <PlusCircle className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium">Add Transaction</p>
                      <p className="text-sm text-muted-foreground">
                        Record incoming or outgoing money.
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-5 w-5 text-muted-foreground" />
              </Link>
              </CardGroupItem>
              {items.map((transaction) => renderTransactionRow(transaction))}
            </CardGroup>
          ) : (
            <CardGroup>
              <CardGroupItem>
                <Link href={withProject('/transactions/new')} className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <PlusCircle className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium">Add Transaction</p>
                      <p className="text-sm text-muted-foreground">
                        Record incoming or outgoing money.
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="h-5 w-5 text-muted-foreground" />
              </Link>
              </CardGroupItem>
              <CardGroupItem>
                <div className="flex items-center gap-4">
                  <div className="rounded-full bg-muted p-2"><Inbox className="h-5 w-5 text-muted-foreground" aria-hidden="true" /></div>
                  <div className="space-y-1 text-left">
                    <p className="font-semibold text-foreground">No transactions found</p>
                    <p className="text-sm text-muted-foreground">Create your first transaction from the card above.</p>
                  </div>
                </div>
              </CardGroupItem>
            </CardGroup>
          )}
          </div>
        </div>

  );
}
