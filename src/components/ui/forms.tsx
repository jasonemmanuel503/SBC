import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { LuLock, LuPlus, LuSearch, LuTrash2 } from 'react-icons/lu';
import type { CoveredSection } from '@/types/domain';
import { autoBulletize } from '@/lib/format';
import { cn } from '@/lib/cn';

export function Field({
  label,
  hint,
  error,
  locked,
  children,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  locked?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-[var(--ink)]">{label}</label>
        {locked && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--mut)]">
            <LuLock size={11} /> Locked
          </span>
        )}
      </div>
      {children}
      {hint && !error && <div className="text-[11px] text-[var(--mut)]">{hint}</div>}
      {error && <div className="text-[11px] font-semibold text-[var(--rose)]">{error}</div>}
    </div>
  );
}

export function TextInput({
  icon,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { icon?: ReactNode }) {
  return (
    <div className="relative flex items-center">
      {icon && <span className="absolute left-3.5 text-[var(--mut)] pointer-events-none">{icon}</span>}
      <input
        className={cn(
          'w-full h-11 rounded-[12px] border border-[var(--line)] bg-white text-sm text-[var(--ink)] placeholder:text-[var(--mut)]/70 focus:outline-none focus:border-[var(--p)] focus:ring-2 focus:ring-[var(--p)]/10 disabled:bg-[#f2f5f4] disabled:text-[var(--mut)]',
          icon ? 'pl-10 pr-3.5' : 'px-3.5',
          className
        )}
        {...props}
      />
    </div>
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-[12px] border border-[var(--line)] bg-white px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--mut)]/70 focus:outline-none focus:border-[var(--p)] focus:ring-2 focus:ring-[var(--p)]/10',
        className
      )}
      {...props}
    />
  );
}

export function BulletTextarea({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <TextArea
      rows={rows}
      value={value}
      placeholder={placeholder || '• First objective\n• Second objective'}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const target = e.currentTarget;
          const pos = target.selectionStart ?? value.length;
          const next = `${value.slice(0, pos)}\n• ${value.slice(pos)}`;
          onChange(next);
          requestAnimationFrame(() => {
            target.selectionStart = pos + 3;
            target.selectionEnd = pos + 3;
          });
        }
      }}
      onBlur={() => {
        if (value.trim()) onChange(autoBulletize(value));
      }}
    />
  );
}

export function SectionNotes({
  sections,
  onChange,
  addLabel = '+ Add subtitle',
}: {
  sections: CoveredSection[];
  onChange: (next: CoveredSection[]) => void;
  addLabel?: string;
}) {
  const update = (id: string, patch: Partial<CoveredSection>) => {
    onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  return (
    <div className="flex flex-col gap-2.5">
      {sections.map((sec) => (
        <div key={sec.id} className="rounded-[12px] border border-[var(--line)] bg-[var(--bg)]/60 p-3 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <input
              value={sec.subtitle}
              onChange={(e) => update(sec.id, { subtitle: e.target.value })}
              placeholder="Subtitle (e.g. Guided Practice)"
              className="flex-1 h-9 px-3 rounded-[9px] border border-[var(--line)] bg-white text-xs font-semibold focus:outline-none focus:border-[var(--p)]"
            />
            {sections.length > 1 && (
              <button
                type="button"
                onClick={() => onChange(sections.filter((s) => s.id !== sec.id))}
                className="w-9 h-9 rounded-[9px] flex items-center justify-center text-[var(--mut)] hover:text-[var(--rose)] hover:bg-[var(--roset)] cursor-pointer"
                aria-label="Remove section"
              >
                <LuTrash2 size={14} />
              </button>
            )}
          </div>
          <textarea
            rows={2}
            value={sec.notes}
            onChange={(e) => update(sec.id, { notes: e.target.value })}
            placeholder="Brief notes on what was covered…"
            className="w-full px-3 py-2 rounded-[9px] border border-[var(--line)] bg-white text-xs focus:outline-none focus:border-[var(--p)]"
          />
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([
            ...sections,
            { id: `cs-${Date.now()}`, subtitle: '', notes: '' },
          ])
        }
        className="self-start inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--p)] hover:underline cursor-pointer"
      >
        <LuPlus size={14} /> {addLabel.replace(/^\+\s*/, '')}
      </button>
    </div>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = 'Search…',
  className,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <TextInput
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      icon={<LuSearch size={16} />}
      className={className}
    />
  );
}
