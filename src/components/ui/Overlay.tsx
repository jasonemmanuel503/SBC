import { useEffect, useState, type ReactNode } from 'react';
import { LuCheck, LuChevronDown, LuSearch, LuX } from 'react-icons/lu';
import { cn } from '@/lib/cn';

export function Overlay({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
  hideHeader = false,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
  hideHeader?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0b1f1a]/35 backdrop-blur-[5px] no-print"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'w-full bg-white border border-[var(--line)] rounded-[18px] shadow-2xl max-h-[88vh] flex flex-col overflow-hidden',
          maxWidth
        )}
      >
        {!hideHeader && (
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--line)] shrink-0">
            <div className="min-w-0">
              {title && <h3 className="text-base font-bold text-[var(--ink)] leading-snug">{title}</h3>}
              {subtitle && <p className="text-xs text-[var(--mut)] mt-0.5">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[var(--mut)] hover:text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer shrink-0"
            >
              <LuX size={18} />
            </button>
          </div>
        )}
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export interface PickerOption {
  value: string;
  label: string;
  sub?: string;
  badge?: string;
}

export function OptionPicker({
  label,
  title,
  value,
  options,
  onChange,
  placeholder = 'Select…',
  searchable = false,
  className,
  disabled,
}: {
  label?: string;
  title?: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  className?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const selected = options.find((o) => o.value === value);

  const filtered = searchable && q.trim()
    ? options.filter(
        (o) =>
          o.label.toLowerCase().includes(q.toLowerCase()) ||
          (o.sub?.toLowerCase().includes(q.toLowerCase()) ?? false)
      )
    : options;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && <span className="text-xs font-semibold text-[var(--ink)]">{label}</span>}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          setQ('');
          setOpen(true);
        }}
        className={cn(
          'h-11 px-3.5 rounded-[12px] border border-[var(--line)] bg-white text-left flex items-center justify-between gap-2 text-sm transition-colors cursor-pointer hover:border-[var(--p)]/50 disabled:opacity-50 disabled:cursor-not-allowed',
          !selected && 'text-[var(--mut)]'
        )}
      >
        <span className="truncate font-medium">{selected ? selected.label : placeholder}</span>
        <LuChevronDown size={16} className="text-[var(--mut)] shrink-0" />
      </button>

      <Overlay
        open={open}
        onClose={() => setOpen(false)}
        title={title || label || 'Choose an option'}
        maxWidth="max-w-md"
      >
        <div className="flex flex-col gap-2">
          {searchable && (
            <div className="relative mb-1">
              <LuSearch size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--mut)]" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search…"
                autoFocus
                className="w-full h-10 pl-9 pr-3 rounded-[10px] border border-[var(--line)] text-sm focus:outline-none focus:border-[var(--p)]"
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5 max-h-[55vh] overflow-y-auto">
            {filtered.map((opt) => {
              const isActive = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full px-3.5 py-3 rounded-[12px] border text-left flex items-center justify-between gap-3 cursor-pointer transition-colors',
                    isActive
                      ? 'bg-[var(--tint)] border-[var(--p)] text-[var(--p)]'
                      : 'bg-white border-[var(--line)] hover:bg-[var(--bg)] text-[var(--ink)]'
                  )}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{opt.label}</div>
                    {opt.sub && <div className="text-xs text-[var(--mut)] truncate mt-0.5">{opt.sub}</div>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {opt.badge && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#f1f5f4] text-[var(--mut)]">
                        {opt.badge}
                      </span>
                    )}
                    {isActive && <LuCheck size={16} className="text-[var(--p)]" />}
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-6 text-center text-xs text-[var(--mut)]">No matching options.</div>
            )}
          </div>
        </div>
      </Overlay>
    </div>
  );
}

export function ConfirmOverlay({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Overlay open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
      <p className="text-sm text-[var(--mut)] leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-2 mt-5">
        <button
          type="button"
          onClick={onClose}
          className="h-10 px-4 rounded-[12px] border border-[var(--line)] bg-white text-sm font-semibold text-[var(--ink)] cursor-pointer hover:bg-[var(--bg)]"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={cn(
            'h-10 px-4 rounded-[12px] text-sm font-semibold cursor-pointer',
            danger
              ? 'bg-[var(--rose)] text-white hover:opacity-90'
              : 'bg-[var(--p)] text-white hover:bg-[var(--p2)]'
          )}
        >
          {confirmLabel}
        </button>
      </div>
    </Overlay>
  );
}
