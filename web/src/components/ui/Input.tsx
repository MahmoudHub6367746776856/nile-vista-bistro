import { forwardRef, useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '../lib/cn';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftSlot?: ReactNode;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, leftSlot, rightSlot, className, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="w-full">
      {label ? (
        <label htmlFor={inputId} className="field-label">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {leftSlot ? (
          <div className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-ink-faint">
            {leftSlot}
          </div>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            'h-11 w-full rounded-2xl border border-line bg-paper px-4 text-sm text-ink placeholder:text-ink-faint/60 outline-none transition-colors focus:border-azure focus:ring-2 focus:ring-azure/20',
            leftSlot ? 'pl-10' : '',
            rightSlot ? 'pr-24' : '',
            error ? 'border-red-500/60' : '',
            className,
          )}
          {...rest}
        />
        {rightSlot ? <div className="absolute inset-y-0 right-3 flex items-center">{rightSlot}</div> : null}
      </div>
      {error ? <p className="mt-1.5 text-xs text-red-700">{error}</p> : null}
      {!error && hint ? <p className="mt-1.5 text-xs text-ink-faint">{hint}</p> : null}
    </div>
  );
});