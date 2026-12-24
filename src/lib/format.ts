export const PERIOD_HOURS = 0.75; // 1 period = 45 minutes

export function formatFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} FCFA`;
}

export function formatNum(n: number, decimals = 2): string {
  return n.toFixed(decimals);
}

export function formatDateShort(iso: string): string {
  if (!iso) return '-';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateLong(iso: string, lang: 'en' | 'fr' = 'en'): string {
  const d = new Date(iso.includes('T') ? iso : `${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function periodsToHours(periods: number): string {
  const hrs = periods * PERIOD_HOURS;
  return Number.isInteger(hrs) ? `${hrs} h` : `${hrs.toFixed(2).replace(/\.?0+$/, '')} h`;
}

export function normalizeCmPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('237') && local.length >= 12) {
    local = local.slice(3);
  }
  local = local.slice(0, 9);
  if (local.length === 9) {
    return `+237 ${local[0]} ${local.slice(1, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }
  if (local.length > 0) {
    return `+237 ${local}`;
  }
  return '';
}

export function phoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('237') && digits.length >= 12) return digits.slice(3);
  return digits;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isWeekday(isoDate: string): boolean {
  const d = new Date(`${isoDate.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(d.getTime())) return true;
  const day = d.getDay();
  return day !== 0 && day !== 6;
}

export function todayIso(): string {
  return '2026-12-17';
}

export function validatePinRule(pin: string, requiredLength: 4 | 6): string | null {
  if (!/^\d+$/.test(pin)) return 'PIN must contain digits only.';
  if (pin.length !== requiredLength) return `PIN must be exactly ${requiredLength} digits.`;
  const blocked = ['1234', '0000', '123456', '000000', '654321', '4321'];
  if (blocked.includes(pin)) return 'This PIN is too easy to guess. Choose another.';
  if (/^(\d)\1+$/.test(pin)) return 'PIN cannot repeat the same digit.';
  return null;
}

export function formatMonthLabel(monthKey: string, lang: 'en' | 'fr' = 'en'): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    month: 'long',
    year: 'numeric',
  });
}

export function autoBulletize(text: string): string {
  return text
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '';
      return trimmed.startsWith('• ') ? trimmed : `• ${trimmed.replace(/^[-*]\s*/, '')}`;
    })
    .join('\n');
}
