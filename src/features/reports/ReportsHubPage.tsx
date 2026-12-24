import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LuDownload, LuFileSpreadsheet, LuPrinter } from 'react-icons/lu';
import { downloadBlobFromApi } from '@/lib/apiClient';
import { directoryService } from '@/services/schoolApi';
import { attendanceService, marksService } from '@/services/academicApi';
import { financeService } from '@/services/financeApi';
import { useAppStore } from '@/store/useAppStore';
import { AppShell } from '@/components/layout/AppShell';
import { PaperPreview } from '@/components/layout/PaperPreview';
import { Badge, Button, Card } from '@/components/ui/primitives';

const SHEETS = [
  { id: 'marks', title: 'Class Mark Sheet (A4)', orientation: 'portrait' as const, desc: 'Student CA, Exam, Average, Grade & Pass/Fail summary.' },
  { id: 'master', title: 'Master Evaluation Sheet (Landscape)', orientation: 'landscape' as const, desc: 'All subjects across a class with ranks and combined averages.' },
  { id: 'absences', title: 'Student Absences Report', orientation: 'portrait' as const, desc: 'Monthly absences in periods and hours with justified split.' },
  { id: 'periods', title: 'Teacher Periods Log', orientation: 'portrait' as const, desc: 'Verified teaching periods and lessons submitted per teacher.' },
  { id: 'payroll', title: 'Monthly Payroll Sheet (Landscape)', orientation: 'landscape' as const, desc: 'Base salary, extra periods, deductions, and net payable.' },
  { id: 'fees', title: 'Fee Collection Ledger', orientation: 'landscape' as const, desc: 'Installment payments, MTN MoMo / Orange Money / AFG Bank references, balances.' },
];

export function ReportsHubPage() {
  const { t } = useTranslation();
  const { school, showToast } = useAppStore();
  const [previewSheet, setPreviewSheet] = useState<(typeof SHEETS)[number] | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const handleExcelDownload = async (sheet: (typeof SHEETS)[number]) => {
    setExportingId(sheet.id);
    try {
      const [students, staff, classes, subjects, absences, sheets, payroll, payments] = await Promise.all([
        directoryService.listStudents(),
        directoryService.listStaff(),
        directoryService.listClasses(),
        directoryService.listSubjects(),
        attendanceService.listAbsences(),
        marksService.listSheets(),
        financeService.listPayroll(),
        financeService.listPayments(),
      ]);

      const className = (id: string) => classes.find((c) => c.id === id)?.name ?? id;
      const studentName = (id: string) => students.find((s) => s.id === id)?.fullName ?? id;
      const staffName = (id: string) => staff.find((s) => s.id === id)?.fullName ?? id;
      const subjName = (id: string) => subjects.find((s) => s.id === id)?.name ?? id;

      let columns: Array<{ header: string; key: string; width?: number }> = [];
      let rows: Array<Record<string, string | number | boolean | null>> = [];

      if (sheet.id === 'marks' || sheet.id === 'master') {
        columns = [
          { header: 'Class', key: 'className', width: 16 },
          { header: 'Subject', key: 'subjectName', width: 22 },
          { header: 'Eval', key: 'eval', width: 8 },
          { header: 'Student', key: 'studentName', width: 24 },
          { header: 'CA (/20)', key: 'ca', width: 10 },
          { header: 'Exam (/20)', key: 'exam', width: 12 },
          { header: 'Absent', key: 'absent', width: 10 },
        ];
        rows = sheets.flatMap((sh) =>
          sh.entries.map((en) => ({
            className: className(sh.classId),
            subjectName: subjName(sh.subjectId),
            eval: `EVA ${sh.evaluation}`,
            studentName: studentName(en.studentId),
            ca: en.ca,
            exam: en.examAbsent ? 'ABS' : en.exam,
            absent: en.examAbsent ? 'Yes' : 'No',
          }))
        );
      } else if (sheet.id === 'absences') {
        columns = [
          { header: 'Date', key: 'date', width: 14 },
          { header: 'Student', key: 'student', width: 24 },
          { header: 'Class', key: 'className', width: 16 },
          { header: 'Periods', key: 'periods', width: 10 },
          { header: 'Justified', key: 'justified', width: 12 },
          { header: 'Reason', key: 'reason', width: 28 },
        ];
        rows = absences.map((a) => ({
          date: a.date,
          student: studentName(a.studentId),
          className: className(a.classId),
          periods: a.periodsCount,
          justified: a.justified ? 'Yes' : 'No',
          reason: a.reason ?? '',
        }));
      } else if (sheet.id === 'periods') {
        columns = [
          { header: 'Staff Code', key: 'code', width: 14 },
          { header: 'Teacher', key: 'teacher', width: 24 },
          { header: 'Contract', key: 'contract', width: 14 },
          { header: 'Periods Taught', key: 'taught', width: 14 },
          { header: 'Contract Periods', key: 'contractP', width: 16 },
          { header: 'Extra Periods', key: 'extra', width: 14 },
        ];
        rows = payroll.map((p) => {
          const st = staff.find((s) => s.id === p.staffId);
          return {
            code: st?.code ?? p.staffId,
            teacher: staffName(p.staffId),
            contract: st?.contractType ?? '',
            taught: p.periodsTaught,
            contractP: p.contractPeriods,
            extra: p.extraPeriods,
          };
        });
      } else if (sheet.id === 'payroll') {
        columns = [
          { header: 'Staff', key: 'staff', width: 24 },
          { header: 'Month', key: 'month', width: 12 },
          { header: 'Base Salary', key: 'base', width: 14 },
          { header: 'Extra Pay', key: 'extraPay', width: 14 },
          { header: 'Deductions', key: 'deductions', width: 14 },
          { header: 'Net Pay (FCFA)', key: 'net', width: 16 },
          { header: 'Status', key: 'status', width: 18 },
        ];
        rows = payroll.map((p) => ({
          staff: staffName(p.staffId),
          month: p.month,
          base: p.baseSalary,
          extraPay: p.extraPay,
          deductions: p.deductions,
          net: p.netPay,
          status: p.status,
        }));
      } else {
        columns = [
          { header: 'Receipt No', key: 'receipt', width: 18 },
          { header: 'Date', key: 'date', width: 14 },
          { header: 'Student', key: 'student', width: 24 },
          { header: 'Amount (FCFA)', key: 'amount', width: 16 },
          { header: 'Method', key: 'method', width: 16 },
          { header: 'Reference', key: 'reference', width: 20 },
          { header: 'Status', key: 'status', width: 12 },
        ];
        rows = payments.map((p) => ({
          receipt: p.receiptNo,
          date: p.date,
          student: studentName(p.studentId),
          amount: p.amount,
          method: p.method,
          reference: p.reference,
          status: p.status,
        }));
      }

      await downloadBlobFromApi(
        '/api/exports/excel',
        {
          sheetType: sheet.id,
          schoolName: school.name,
          academicYear: school.academicYear,
          title: sheet.title,
          columns,
          rows,
        },
        `${school.abbr.toLowerCase()}-${sheet.id}.xlsx`
      );
      showToast(`Downloaded ${sheet.title} (.xlsx).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Excel export failed. Sign in and retry.');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <AppShell title={t('nav.reports')}>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {SHEETS.map((sheet) => (
          <Card key={sheet.id} className="flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-[11px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center">
                  <LuFileSpreadsheet size={19} />
                </div>
                <Badge tone="neutral">{sheet.orientation === 'landscape' ? 'Landscape' : 'Portrait'}</Badge>
              </div>
              <div className="text-sm font-extrabold text-[var(--ink)]">{sheet.title}</div>
              <p className="text-xs text-[var(--mut)] mt-1 leading-relaxed">{sheet.desc}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" icon={<LuPrinter size={13} />} onClick={() => setPreviewSheet(sheet)}>
                Preview
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<LuDownload size={13} />}
                disabled={exportingId === sheet.id}
                onClick={() => void handleExcelDownload(sheet)}
              >
                {exportingId === sheet.id ? 'Exporting…' : 'Excel'}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <PaperPreview
        open={Boolean(previewSheet)}
        onClose={() => setPreviewSheet(null)}
        title={previewSheet?.title ?? ''}
        orientation={previewSheet?.orientation}
        subtitle={`Official bilingual preview · ${school.academicYear}`}
      >
        <div className="text-xs text-[#333] leading-relaxed">
          <p className="mb-3">Official print layout uses the bilingual Cameroon header above (English on the left, French on the right).</p>
          <table className="w-full border-collapse border border-[#ccc] text-xs">
            <thead>
              <tr className="bg-[#eef3f1]">
                <th className="border border-[#ccc] p-2 text-left">Ref</th>
                <th className="border border-[#ccc] p-2 text-left">Item</th>
                <th className="border border-[#ccc] p-2 text-left">Detail</th>
                <th className="border border-[#ccc] p-2 text-right">Value</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="border border-[#ccc] p-2">01</td><td className="border border-[#ccc] p-2 font-semibold">Form 4 Arts</td><td className="border border-[#ccc] p-2">15 students · Term 1</td><td className="border border-[#ccc] p-2 text-right">13.51/20</td></tr>
              <tr><td className="border border-[#ccc] p-2">02</td><td className="border border-[#ccc] p-2 font-semibold">Form 4 Science</td><td className="border border-[#ccc] p-2">28 students · Term 1</td><td className="border border-[#ccc] p-2 text-right">14.08/20</td></tr>
              <tr><td className="border border-[#ccc] p-2">03</td><td className="border border-[#ccc] p-2 font-semibold">December Payroll</td><td className="border border-[#ccc] p-2">10 staff lines</td><td className="border border-[#ccc] p-2 text-right">1,494,100 FCFA</td></tr>
            </tbody>
          </table>
        </div>
      </PaperPreview>
    </AppShell>
  );
}
