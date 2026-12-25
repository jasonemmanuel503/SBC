import { apiFetch } from '@/lib/apiClient';
import type { PaymentRecord, School, Student } from '@/types/domain';

export async function downloadPaymentReceiptPdf(params: {
  school: School;
  payment: PaymentRecord;
  student?: Student;
  className: string;
  parentName?: string;
  balanceAfter: number;
}): Promise<{ ok: boolean; error?: string }> {
  const { school, payment, student, className, parentName, balanceAfter } = params;
  const payload = {
    school: {
      ...school.header,
      motto: school.motto,
      academicYear: school.academicYear,
    },
    receiptNo: payment.receiptNo,
    date: payment.date,
    studentName: student?.fullName || 'Student',
    studentMatricule: student?.matricule || payment.studentId,
    className,
    parentName,
    method: payment.method,
    reference: payment.reference,
    amount: payment.amount,
    balanceAfter,
    recordedBy: payment.recordedBy,
    status: payment.status,
  };

  const res = await apiFetch('/api/exports/receipt-pdf', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => null)) as { error?: string } | null;
    return { ok: false, error: err?.error || 'Could not generate PDF receipt.' };
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `receipt-${payment.receiptNo.replace(/[^a-zA-Z0-9-_]/g, '')}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return { ok: true };
}
