import { cn } from '../lib/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'px-4 py-2 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3 text-sm',
};

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-outline',
  ghost: 'rounded-full px-5 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-ink/[0.05] hover:text-ink',
  danger: 'rounded-full bg-red-600/10 px-5 py-2.5 text-sm font-medium text-red-700 ring-1 ring-inset ring-red-600/25 transition-colors hover:bg-red-600/15',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  fullWidth = false,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(SIZES[size], VARIANTS[variant], fullWidth ? 'w-full' : '', 'inline-flex items-center justify-center gap-2', className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : null}
      <span className="inline-flex items-center gap-2">{children}</span>
    </button>
  );
}