'use client';

import { Children, cloneElement, isValidElement, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@neup/core/utils';

type CardGroupProps = HTMLAttributes<HTMLDivElement> & { children: ReactNode };
type CardGroupItemProps = HTMLAttributes<HTMLDivElement> & { children: ReactNode };

// Arrange related cards with the spacing and segment corners defined by the card guide.
export function CardGroup({ children, className, ...props }: CardGroupProps) {
  const visibleChildren = Children.toArray(children).filter(child => child !== null && child !== false);
  return (
    <div className={cn('flex w-full flex-col gap-1', className)} {...props}>
      {visibleChildren.map((child, index) => {
        if (!isValidElement<CardGroupItemProps>(child) || child.type !== CardGroupItem) return child;
        const itemIndex = visibleChildren.slice(0, index).filter(item => isValidElement<CardGroupItemProps>(item) && item.type === CardGroupItem).length;
        const itemCount = visibleChildren.filter(item => isValidElement<CardGroupItemProps>(item) && item.type === CardGroupItem).length;
        const position = itemCount === 1 ? 'standalone' : itemIndex === 0 ? 'first' : itemIndex === itemCount - 1 ? 'last' : 'middle';
        return cloneElement(child, { 'data-card-position': position, key: child.key ?? index });
      })}
    </div>
  );
}

// Render one independent surface inside a CardGroup.
export function CardGroupItem({ children, className, ...props }: CardGroupItemProps) {
  return (
    <div
      className={cn(
        'w-full rounded-[6px] bg-card p-4 text-card-foreground transition-[border-radius,background-color] duration-200',
        'data-[card-position=first]:rounded-t-3xl data-[card-position=last]:rounded-b-3xl data-[card-position=standalone]:rounded-3xl',
        'active:bg-muted focus-within:outline-none focus-within:ring-2 focus-within:ring-ring',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
