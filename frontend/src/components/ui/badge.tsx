import * as React from 'react';
import { cn } from '@/lib/utils';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning';
  size?: 'sm' | 'default' | 'lg';
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(({ className, variant, size = 'default', ...props }, ref) => {
  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center rounded-full border font-semibold',
        size === 'sm' && 'px-2 py-0.5 text-xs',
        size === 'default' && 'px-2.5 py-0.5 text-xs',
        size === 'lg' && 'px-3 py-1 text-sm',
        variant === 'default' && 'bg-primary text-primary-foreground',
        variant === 'secondary' && 'bg-secondary text-secondary-foreground',
        variant === 'destructive' && 'bg-red-500 text-white',
        variant === 'outline' && 'border border-input bg-background',
        variant === 'success' && 'bg-green-100 text-green-800 border-green-200',
        variant === 'warning' && 'bg-yellow-100 text-yellow-800 border-yellow-200',
        className
      )}
      {...props}
    />
  );
});

Badge.displayName = 'Badge';

export { Badge };