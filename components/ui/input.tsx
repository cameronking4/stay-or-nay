import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      // 16px, or iPhones zoom in when you tap it.
      className={cn(
        'h-[50px] w-full min-w-0 rounded-[14px] border border-input bg-background px-4 text-base placeholder:text-faint focus-visible:outline-offset-0',
        className,
      )}
      {...props}
    />
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
