import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/** Use the classes directly on links: `<a className={button({ variant: 'primary' })}>`. */
export const button = cva(
  'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap tracking-[-0.01em] transition-[transform,background,opacity,color] duration-150 active:scale-[0.975] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        primary: 'bg-primary font-semibold text-primary-foreground hover:opacity-90',
        secondary: 'bg-secondary font-semibold text-secondary-foreground hover:bg-border',
        text: 'font-medium text-muted-foreground hover:text-foreground',
        danger: 'font-medium text-destructive hover:opacity-80',
        /** On top of a photo or the match screen. */
        light: 'bg-white font-semibold text-black hover:opacity-90',
        glass: 'bg-white/16 font-semibold text-white hover:bg-white/24',
      },
      size: {
        lg: 'h-[50px] rounded-[14px] px-5 text-base',
        md: 'h-11 rounded-xl px-4 text-[15px]',
        sm: 'h-[38px] rounded-[11px] px-3.5 text-sm',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'lg' },
  },
);

export function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: ComponentProps<'button'> & VariantProps<typeof button>) {
  return <button type={type} className={cn(button({ variant, size }), className)} {...props} />;
}
