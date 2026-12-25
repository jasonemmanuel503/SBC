import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--p)] text-[var(--on-p)] hover:bg-[var(--p2)] border border-transparent shadow-xs',
  secondary: 'bg-[var(--surface)] text-[var(--ink)] border border-[var(--line)] hover:bg-[var(--bg)]',
  ghost: 'bg-transparent text-[var(--mut)] hover:text-[var(--ink)] hover:bg-black/5 border border-transparent',
  danger: 'bg-[var(--roset)] text-[var(--rose)] border border-[#f5c2cd]/60 hover:opacity-90',
  soft: 'bg-[var(--tint)] text-[var(--p)] border border-[var(--tint2)] hover:bg-[var(--tint2)]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs rounded-[10px] gap-1.5',
  md: 'h-11 px-4 text-sm rounded-[12px] gap-2',
  lg: 'h-12 px-5 text-sm rounded-[12px] gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  fullWidth,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className
      )}
      {...props}
    >
      {icon}
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-white border border-[var(--line)] rounded-[16px] p-4 sm:p-5',
        onClick && 'cursor-pointer hover:border-[var(--p)]/40 transition-colors',
        className
      )}
    >
      {children}
    </div>
  );
}

export type BadgeTone = 'primary' | 'amber' | 'blue' | 'rose' | 'neutral';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-[var(--tint)] text-[var(--p)] border-[var(--tint2)]',
  amber: 'bg-[var(--ambt)] text-[var(--amb)] border-[var(--amb)]/30',
  blue: 'bg-[var(--blut)] text-[var(--blu)] border-[var(--blu)]/30',
  rose: 'bg-[var(--roset)] text-[var(--rose)] border-[var(--rose)]/30',
  neutral: 'bg-[var(--bg)] text-[var(--mut)] border-[var(--line)]',
};

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-semibold rounded-full border whitespace-nowrap',
        BADGE_CLASSES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function KpiCard({
  icon,
  iconTone = 'primary',
  value,
  label,
  sub,
  onClick,
}: {
  icon: ReactNode;
  iconTone?: 'primary' | 'blue' | 'amber' | 'rose';
  value: string | number;
  label: string;
  sub?: string;
  onClick?: () => void;
}) {
  const toneBg = {
    primary: 'bg-[var(--tint)] text-[var(--p)]',
    blue: 'bg-[var(--blut)] text-[var(--blu)]',
    amber: 'bg-[var(--ambt)] text-[var(--amb)]',
    rose: 'bg-[var(--roset)] text-[var(--rose)]',
  }[iconTone];

  return (
    <Card onClick={onClick} className="flex flex-col gap-3">
      <div className={cn('w-9 h-9 rounded-[11px] flex items-center justify-center', toneBg)}>{icon}</div>
      <div>
        <div className="text-[22px] font-extrabold tracking-tight text-[var(--ink)] tabular-nums leading-tight">
          {value}
        </div>
        <div className="text-xs text-[var(--mut)] font-medium mt-0.5">{label}</div>
        {sub && <div className="text-[11px] text-[var(--mut)] mt-1">{sub}</div>}
      </div>
    </Card>
  );
}

export function FilterChip({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'h-9 px-3.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap',
        active
          ? 'bg-[var(--p)] text-[var(--on-p)] border-[var(--p)]'
          : 'bg-[var(--surface)] text-[var(--mut)] border-[var(--line)] hover:border-[var(--p)]/40 hover:text-[var(--ink)]'
      )}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ value, max = 100, tone = 'primary' }: { value: number; max?: number; tone?: 'primary' | 'amber' | 'rose' }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const bar = tone === 'amber' ? 'bg-[var(--amb)]' : tone === 'rose' ? 'bg-[var(--rose)]' : 'bg-[var(--p)]';
  return (
    <div className="w-full h-2 rounded-full bg-[var(--line)] overflow-hidden">
      <div className={cn('h-full rounded-full transition-all', bar)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (next: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <div className="inline-flex bg-[#eaf0ee] p-1 rounded-[12px] gap-1 max-w-full overflow-x-auto">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={cn(
            'h-9 px-3.5 rounded-[9px] text-xs font-semibold transition-all cursor-pointer whitespace-nowrap',
            value === opt.value
              ? 'bg-white text-[var(--ink)] shadow-xs'
              : 'text-[var(--mut)] hover:text-[var(--ink)]'
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="bg-white border border-dashed border-[var(--line)] rounded-[16px] py-12 px-6 flex flex-col items-center text-center gap-2.5">
      <div className="w-11 h-11 rounded-[14px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
        {icon}
      </div>
      <div className="text-sm font-bold text-[var(--ink)]">{title}</div>
      {description && <div className="text-xs text-[var(--mut)] max-w-sm">{description}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
