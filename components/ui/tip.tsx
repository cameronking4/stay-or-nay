'use client';

import * as Tooltip from '@radix-ui/react-tooltip';
import type { ComponentProps, ReactElement, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function TipProvider({ children }: { children: ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={350} skipDelayDuration={200}>
      {children}
    </Tooltip.Provider>
  );
}

export function Tip({ label, children, side = 'bottom' }: { label: string; children: ReactElement; side?: 'top' | 'bottom' }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          sideOffset={6}
          collisionPadding={8}
          className="z-60 rounded-lg bg-primary px-2.5 py-1.5 text-[13px] font-medium text-primary-foreground"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** An icon on its own, named by its tooltip. */
export function IconButton({ label, className, side, ...props }: ComponentProps<'button'> & { label: string; side?: 'top' | 'bottom' }) {
  return (
    <Tip label={label} side={side}>
      <button type="button" aria-label={label} className={cn(iconClass, className)} {...props} />
    </Tip>
  );
}

export const iconClass =
  'grid size-10 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40';
