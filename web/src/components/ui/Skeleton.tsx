import { cn } from '../lib/cn';

interface SkeletonProps {
  className?: string;
  variant?: 'block' | 'line' | 'circle';
}

export function Skeleton({ className, variant = 'block' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'shimmer-surface rounded-xl',
        variant === 'circle' ? 'rounded-full' : '',
        variant === 'line' ? 'h-3 rounded-full' : 'h-6',
        className,
      )}
    />
  );
}

export function SkeletonFrame({ className }: { className?: string }) {
  return (
    <div className={cn('space-y-4', className)}>
      <Skeleton variant="line" className="w-2/3" />
      <Skeleton variant="line" className="w-full" />
      <div className="flex gap-3">
        <Skeleton variant="block" className="h-16 w-full" />
        <Skeleton variant="block" className="h-16 w-full" />
        <Skeleton variant="block" className="h-16 w-full" />
      </div>
    </div>
  );
}