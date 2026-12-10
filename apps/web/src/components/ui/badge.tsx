import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'brand';
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
        {
          'border-transparent bg-primary text-primary-foreground hover:bg-primary/80': variant === 'default',
          'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80': variant === 'secondary',
          'border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80': variant === 'destructive',
          'text-foreground': variant === 'outline',
          'border-transparent bg-green-500 text-white hover:bg-green-600': variant === 'success',
          'border-2 border-background bg-primary font-mono text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-primary-foreground shadow-[2px_2px_0_rgba(0,0,0,0.5)] hover:bg-primary/90':
            variant === 'brand',
        },
        className
      )}
      {...props}
    />
  );
}

export { Badge };