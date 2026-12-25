import type { PayrollLine, School, StaffMember } from '@/types/domain';

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) in exported CSV cells.
 */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface PayrollBankExporter {
  id: 'afg_bank' | 'generic_csv';
  label: string;
  fileExtension: string;
  exportCsv(params: {
    school: School;
    month: string;
    lines: PayrollLine[];
    staff: StaffMember[];
  }): string;
}

/**
 * Pluggable bank payroll exporters.
 * Note: AFG Bank batch column spec is provisional and can be swapped in one place
 * once the bank confirms their exact file specification.
 */
export const afgBankExporter: PayrollBankExporter = {
  id: 'afg_bank',
  label: 'AFG Bank Payroll CSV',
  fileExtension: 'csv',
  exportCsv({ school, month, lines, staff }) {
    const header = [
      'SCHOOL_CODE',
      'PAYROLL_MONTH',
      'STAFF_CODE',
      'BENEFICIARY_NAME',
      'PHONE',
      'CONTRACT_TYPE',
      'BASE_SALARY_FCFA',
      'EXTRA_PERIODS',
      'EXTRA_PAY_FCFA',
      'DEDUCTIONS_FCFA',
      'NET_PAY_FCFA',
      'CURRENCY',
      'STATUS',
    ];
    const rows = lines.map((line) => {
      const person = staff.find((s) => s.id === line.staffId);
      return [
        school.abbr,
        month,
        person?.code ?? line.staffId,
        person?.fullName ?? line.staffId,
        person?.phone ?? '',
        person?.contractType ?? '',
        line.baseSalary,
        line.extraPeriods,
        line.extraPay,
        line.deductions,
        line.netPay,
        'XAF',
        line.status,
      ]
        .map(sanitizeCsvCell)
        .join(',');
    });
    return [header.join(','), ...rows].join('\n');
  },
};

export const genericCsvExporter: PayrollBankExporter = {
  id: 'generic_csv',
  label: 'Generic Payroll CSV',
  fileExtension: 'csv',
  exportCsv(params) {
    return afgBankExporter.exportCsv(params);
  },
};

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
