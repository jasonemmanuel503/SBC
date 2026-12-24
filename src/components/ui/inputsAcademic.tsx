import { LuCheck, LuLoader } from 'react-icons/lu';
import { getMarkTintStyle } from '@/lib/marks';
import { cn } from '@/lib/cn';

export function SaveIndicator({ state }: { state: 'idle' | 'saving' | 'saved' }) {
  if (state === 'idle') return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--mut)] whitespace-nowrap">
      {state === 'saving' ? (
        <>
          <LuLoader size={12} className="animate-spin text-[var(--p)]" /> Saving…
        </>
      ) : (
        <>
          <LuCheck size={12} className="text-[var(--p)]" /> All changes saved
        </>
      )}
    </span>
  );
}

export function MarkBox({
  value,
  onChange,
  disabled,
  absent,
  readOnly,
}: {
  value: number | null;
  onChange?: (next: number | null) => void;
  disabled?: boolean;
  absent?: boolean;
  readOnly?: boolean;
}) {
  const tint = absent ? null : getMarkTintStyle(value);

  if (absent) {
    return (
      <div className="w-[76px] sm:w-[84px] h-[44px] rounded-[12px] border border-[#f5c2cd] bg-[var(--g-red-bg)] text-[var(--g-red-tx)] flex items-center justify-center text-xs font-extrabold tracking-wide">
        ABS
      </div>
    );
  }

  return (
    <div
      className={cn(
        'w-[76px] sm:w-[84px] h-[44px] rounded-[12px] border flex items-center justify-center px-1.5 transition-colors tabular-nums',
        !tint && 'bg-white border-[var(--line)]'
      )}
      style={
        tint
          ? { backgroundColor: tint.bg, borderColor: tint.border, color: tint.text }
          : undefined
      }
    >
      {readOnly ? (
        <span className="text-sm font-extrabold">{value === null ? '—' : value}</span>
      ) : (
        <input
          type="number"
          min={0}
          max={20}
          step="0.5"
          disabled={disabled}
          value={value === null ? '' : value}
          onChange={(e) => {
            if (!onChange) return;
            const raw = e.target.value;
            if (raw === '') {
              onChange(null);
              return;
            }
            const num = Number(raw);
            if (!Number.isNaN(num) && num >= 0 && num <= 20) {
              onChange(num);
            }
          }}
          className="w-full h-full bg-transparent text-center text-sm font-extrabold focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
          placeholder="—"
        />
      )}
      <span className="text-[10px] font-semibold opacity-60 ml-0.5">/20</span>
    </div>
  );
}

export function AttendanceBox({
  present,
  onToggle,
}: {
  present: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => !present && onToggle()}
        className={cn(
          'w-11 h-11 rounded-[12px] border text-xs font-extrabold flex items-center justify-center gap-0.5 cursor-pointer transition-colors',
          present
            ? 'bg-[var(--present)] border-[var(--present)] text-white'
            : 'bg-white border-[var(--line)] text-[var(--mut)] hover:border-[var(--present)]/40'
        )}
        aria-label="Present"
      >
        {present ? <LuCheck size={16} strokeWidth={3} /> : 'P'}
      </button>
      <button
        type="button"
        onClick={() => present && onToggle()}
        className={cn(
          'w-11 h-11 rounded-[12px] border text-xs font-extrabold flex items-center justify-center gap-0.5 cursor-pointer transition-colors',
          !present
            ? 'bg-[var(--absent)] border-[var(--absent)] text-white'
            : 'bg-white border-[var(--line)] text-[var(--mut)] hover:border-[var(--absent)]/40'
        )}
        aria-label="Absent"
      >
        {!present ? <LuCheck size={16} strokeWidth={3} /> : 'A'}
      </button>
    </div>
  );
}
