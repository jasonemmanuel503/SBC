import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';

export interface PdfSchoolHeader {
  enCountry: string;
  enMotto: string;
  enRegion: string;
  enDelegation: string;
  enDivisional: string;
  enSchoolName: string;
  enPoBox: string;
  frCountry: string;
  frMotto: string;
  frRegion: string;
  frDelegation: string;
  frDivisional: string;
  frSchoolName: string;
  frPoBox: string;
  email: string;
  matricule: string;
  motto: string;
  academicYear: string;
}

export interface PdfTermReportPayload {
  mode: 'term' | 'annual';
  school: PdfSchoolHeader;
  reportNo: string;
  className: string;
  levelGroup: string;
  studentName: string;
  studentMatricule: string;
  govMatricule: string;
  dob: string;
  pob: string;
  enrolment: number;
  classMasterName: string;
  termLabel: string;
  groups: Array<{
    label: string;
    avg: number;
    coef: number;
    total: number;
    lines: Array<{
      subjectName: string;
      coef: number;
      ca1: number | null;
      ex1: number | null;
      ex1Absent: boolean;
      ca2: number | null;
      ex2: number | null;
      ex2Absent: boolean;
      avg: number;
      points: number;
      grade: string;
      remark: string;
      rank: number;
      term1Avg?: number;
      term2Avg?: number;
      term3Avg?: number;
    }>;
  }>;
  totalCoef: number;
  totalPoints: number;
  finalAvg: number;
  overallGrade: string;
  overallRemark: string;
  classRank: number;
  combinedRank: number;
  combinedTotal: number;
  classHighest: number;
  classAverage: number;
  classLowest: number;
  absencesHours: number;
  justifiedHours: number;
  unjustifiedHours: number;
  assiduityPct: number;
  classMasterObservation: string;
  principalObservation: string;
  promotionDecision?: string;
}

export function buildReportCardPdfBuffer(payload: PdfTermReportPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 30 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const h = payload.school;
    const pageW = doc.page.width - 60;
    const leftX = 30;
    const colW = 200;
    const rightX = leftX + pageW - colW;

    // Official Bilingual Header (EN LEFT, CENTER crest box, FR RIGHT)
    doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#111827');
    const enLines = [
      h.enCountry,
      h.enMotto,
      '*****',
      h.enRegion,
      h.enDelegation,
      h.enDivisional,
      h.enSchoolName,
      `P.O. BOX: ${h.enPoBox}`,
      `Email: ${h.email}`,
      `MATRICULE: ${h.matricule}`,
    ];
    let y = 30;
    enLines.forEach((line) => {
      doc.text(line, leftX, y, { width: colW, align: 'center' });
      y += 9;
    });

    const frLines = [
      h.frCountry,
      h.frMotto,
      '*****',
      h.frRegion,
      h.frDelegation,
      h.frDivisional,
      h.frSchoolName,
      `B.P.: ${h.frPoBox}`,
      `Email: ${h.email}`,
      `MATRICULE: ${h.matricule}`,
    ];
    let fy = 30;
    frLines.forEach((line) => {
      doc.text(line, rightX, fy, { width: colW, align: 'center' });
      fy += 9;
    });

    const centerX = leftX + pageW / 2;
    doc.save();
    doc.roundedRect(centerX - 30, 32, 60, 44, 6).fillAndStroke('#ecfdf5', '#065f46');
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#065f46');
    doc.text('SBC', centerX - 30, 47, { width: 60, align: 'center' });
    doc.restore();
    doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#065f46');
    doc.text(h.motto, centerX - 65, 81, { width: 130, align: 'center' });
    doc.fontSize(6.5).fillColor('#111827');
    doc.text(`${h.academicYear} ACADEMIC YEAR`, centerX - 65, 91, { width: 130, align: 'center' });

    // Title Banner
    y = Math.max(y, fy) + 12;
    doc.rect(leftX, y, pageW, 24).fill('#065f46');
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#ffffff');
    const bannerTitle =
      payload.mode === 'annual'
        ? `ANNUAL 3-TERM REPORT CARD — ${payload.termLabel.toUpperCase()}`
        : `TERM REPORT CARD — ${payload.termLabel.toUpperCase()}`;
    doc.text(bannerTitle, leftX, y + 7, { width: pageW, align: 'center' });
    y += 32;

    // Student Metadata Box
    doc.rect(leftX, y, pageW, 46).fillAndStroke('#f4f7f6', '#d1d5db');
    doc.fillColor('#111827').fontSize(8).font('Helvetica-Bold');
    doc.text(`Student: ${payload.studentName}`, leftX + 8, y + 7);
    doc.text(`Class: ${payload.className} (${payload.enrolment})`, leftX + 290, y + 7);
    doc.font('Helvetica').fontSize(7.5);
    doc.text(`Matricule: ${payload.studentMatricule}   |   Gov ID: ${payload.govMatricule}`, leftX + 8, y + 20);
    doc.text(`Report No: ${payload.reportNo}`, leftX + 290, y + 20);
    doc.text(`Born: ${payload.dob} at ${payload.pob}`, leftX + 8, y + 32);
    doc.text(`Class master: ${payload.classMasterName}`, leftX + 290, y + 32);
    y += 54;

    // Subjects Table Header
    const drawTableHeader = () => {
      doc.rect(leftX, y, pageW, 18).fill('#e6efec');
      doc.fillColor('#064e3b').fontSize(6.5).font('Helvetica-Bold');
      doc.text('SUBJECT', leftX + 5, y + 6, { width: 155 });
      if (payload.mode === 'annual') {
        doc.text('COEF', leftX + 165, y + 6, { width: 32, align: 'center' });
        doc.text('TERM 1', leftX + 200, y + 6, { width: 48, align: 'center' });
        doc.text('TERM 2', leftX + 250, y + 6, { width: 48, align: 'center' });
        doc.text('TERM 3', leftX + 300, y + 6, { width: 48, align: 'center' });
        doc.text('ANNUAL', leftX + 350, y + 6, { width: 48, align: 'center' });
        doc.text('PTS', leftX + 400, y + 6, { width: 40, align: 'center' });
        doc.text('GRD', leftX + 442, y + 6, { width: 28, align: 'center' });
        doc.text('REMARK', leftX + 472, y + 6, { width: 60 });
      } else {
        doc.text('COEF', leftX + 160, y + 6, { width: 28, align: 'center' });
        doc.text('CA1', leftX + 190, y + 6, { width: 32, align: 'center' });
        doc.text('EX1', leftX + 224, y + 6, { width: 32, align: 'center' });
        doc.text('CA2', leftX + 258, y + 6, { width: 32, align: 'center' });
        doc.text('EX2', leftX + 292, y + 6, { width: 32, align: 'center' });
        doc.text('AVG/20', leftX + 328, y + 6, { width: 40, align: 'center' });
        doc.text('PTS', leftX + 370, y + 6, { width: 38, align: 'center' });
        doc.text('RK', leftX + 410, y + 6, { width: 24, align: 'center' });
        doc.text('GRD', leftX + 436, y + 6, { width: 26, align: 'center' });
        doc.text('REMARK', leftX + 464, y + 6, { width: 68 });
      }
      y += 18;
    };

    drawTableHeader();

    const fmtScore = (val: number | null | undefined, abs?: boolean) =>
      abs ? 'ABS' : val === null || val === undefined ? '-' : val.toFixed(2);

    for (const grp of payload.groups) {
      if (y > 700) {
        doc.addPage();
        y = 30;
        drawTableHeader();
      }
      doc.rect(leftX, y, pageW, 15).fill('#f3f4f6');
      doc.fillColor('#111827').fontSize(7).font('Helvetica-Bold');
      doc.text(`${grp.label.toUpperCase()}  (Avg: ${grp.avg.toFixed(2)}/20 · Coef: ${grp.coef})`, leftX + 5, y + 4);
      y += 15;

      for (const line of grp.lines) {
        if (y > 720) {
          doc.addPage();
          y = 30;
          drawTableHeader();
        }
        doc.rect(leftX, y, pageW, 15).strokeColor('#e5e7eb').stroke();
        doc.fillColor('#111827').fontSize(6.8).font('Helvetica');
        doc.text(line.subjectName, leftX + 5, y + 4, { width: 154, ellipsis: true });
        if (payload.mode === 'annual') {
          doc.text(String(line.coef), leftX + 165, y + 4, { width: 32, align: 'center' });
          doc.text(fmtScore(line.term1Avg), leftX + 200, y + 4, { width: 48, align: 'center' });
          doc.text(fmtScore(line.term2Avg), leftX + 250, y + 4, { width: 48, align: 'center' });
          doc.text(fmtScore(line.term3Avg), leftX + 300, y + 4, { width: 48, align: 'center' });
          doc.font('Helvetica-Bold').fillColor(line.avg < 10 ? '#b91c1c' : '#111827');
          doc.text(line.avg.toFixed(2), leftX + 350, y + 4, { width: 48, align: 'center' });
          doc.font('Helvetica').fillColor('#111827');
          doc.text(line.points.toFixed(2), leftX + 400, y + 4, { width: 40, align: 'center' });
          doc.text(line.grade, leftX + 442, y + 4, { width: 28, align: 'center' });
          doc.text(line.remark, leftX + 472, y + 4, { width: 60, ellipsis: true });
        } else {
          doc.text(String(line.coef), leftX + 160, y + 4, { width: 28, align: 'center' });
          doc.text(fmtScore(line.ca1), leftX + 190, y + 4, { width: 32, align: 'center' });
          doc.text(fmtScore(line.ex1, line.ex1Absent), leftX + 224, y + 4, { width: 32, align: 'center' });
          doc.text(fmtScore(line.ca2), leftX + 258, y + 4, { width: 32, align: 'center' });
          doc.text(fmtScore(line.ex2, line.ex2Absent), leftX + 292, y + 4, { width: 32, align: 'center' });
          doc.font('Helvetica-Bold').fillColor(line.avg < 10 ? '#b91c1c' : '#111827');
          doc.text(line.avg.toFixed(2), leftX + 328, y + 4, { width: 40, align: 'center' });
          doc.font('Helvetica').fillColor('#111827');
          doc.text(line.points.toFixed(2), leftX + 370, y + 4, { width: 38, align: 'center' });
          doc.text(String(line.rank), leftX + 410, y + 4, { width: 24, align: 'center' });
          doc.text(line.grade, leftX + 436, y + 4, { width: 26, align: 'center' });
          doc.text(line.remark, leftX + 464, y + 4, { width: 68, ellipsis: true });
        }
        y += 15;
      }
    }

    // Summary Box
    y += 10;
    doc.rect(leftX, y, pageW, 56).fillAndStroke('#ecfdf5', '#065f46');
    doc.fillColor('#064e3b').fontSize(9).font('Helvetica-Bold');
    doc.text(
      `AVERAGE: ${payload.finalAvg.toFixed(2)} / 20   (${payload.overallGrade} · ${payload.overallRemark})`,
      leftX + 10,
      y + 10
    );
    doc.text(
      `Total Coef: ${payload.totalCoef}   |   Total Points: ${payload.totalPoints.toFixed(2)}`,
      leftX + 10,
      y + 25
    );
    doc.fontSize(8).font('Helvetica');
    doc.text(
      `Class Rank: ${payload.classRank}/${payload.enrolment}   |   Combined Rank: ${payload.combinedRank}/${payload.combinedTotal}`,
      leftX + 10,
      y + 39
    );
    doc.text(
      `Class High: ${payload.classHighest.toFixed(2)}  ·  Avg: ${payload.classAverage.toFixed(2)}  ·  Low: ${payload.classLowest.toFixed(2)}`,
      leftX + 290,
      y + 10
    );
    doc.text(
      `Absences: ${payload.absencesHours}h (J: ${payload.justifiedHours}h / U: ${payload.unjustifiedHours}h)`,
      leftX + 290,
      y + 25
    );
    doc.text(`Assiduity: ${payload.assiduityPct.toFixed(1)}%`, leftX + 290, y + 39);
    y += 66;

    if (payload.promotionDecision) {
      doc.rect(leftX, y, pageW, 24).fillAndStroke('#fffbeb', '#d97706');
      doc.fillColor('#92400e').fontSize(9).font('Helvetica-Bold');
      doc.text(`ANNUAL DECISION: ${payload.promotionDecision}`, leftX + 10, y + 7);
      y += 32;
    }

    // Observations & Signatures
    doc.fillColor('#111827').fontSize(8).font('Helvetica-Bold');
    doc.text("Class master's observation:", leftX, y);
    doc.font('Helvetica').fontSize(7.5);
    doc.text(payload.classMasterObservation || '—', leftX, y + 12, { width: 250 });

    doc.fontSize(8).font('Helvetica-Bold');
    doc.text("Principal's observation:", leftX + 280, y);
    doc.font('Helvetica').fontSize(7.5);
    doc.text(payload.principalObservation || '—', leftX + 280, y + 12, { width: 250 });

    const sigY = Math.max(y + 55, 735);
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#374151');
    doc.text('Class Master Signature', leftX + 10, sigY);
    doc.text('Parent / Guardian Signature', leftX + 200, sigY);
    doc.text("Principal's Signature & Stamp", leftX + 385, sigY);

    doc.end();
  });
}

export interface ExcelExportPayload {
  sheetType: string;
  schoolName: string;
  academicYear: string;
  title: string;
  columns: Array<{ header: string; key: string; width?: number }>;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

export async function buildExcelWorkbookBuffer(payload: ExcelExportPayload): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = payload.schoolName;
  wb.created = new Date();

  const ws = wb.addWorksheet(payload.title.slice(0, 31));

  // Bilingual title banner
  ws.mergeCells(1, 1, 1, Math.max(1, payload.columns.length));
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${payload.schoolName.toUpperCase()} — ${payload.title}`;
  titleCell.font = { bold: true, size: 13, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 28;

  ws.mergeCells(2, 1, 2, Math.max(1, payload.columns.length));
  const subCell = ws.getCell(2, 1);
  subCell.value = `Academic Year: ${payload.academicYear} · Generated: ${new Date().toISOString().slice(0, 10)}`;
  subCell.font = { italic: true, size: 10, color: { argb: 'FF064E3B' } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } };
  subCell.alignment = { horizontal: 'center' };
  ws.getRow(2).height = 20;

  // Header row (Row 4)
  const headerRow = ws.getRow(4);
  payload.columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { bold: true, color: { argb: 'FF111827' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6EFEC' } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      bottom: { style: 'thin', color: { argb: 'FF065F46' } },
      left: { style: 'thin', color: { argb: 'FFD1D5DB' } },
      right: { style: 'thin', color: { argb: 'FFD1D5DB' } },
    };
    ws.getColumn(i + 1).width = col.width || 18;
  });
  headerRow.height = 22;

  payload.rows.forEach((rowData, rIdx) => {
    const row = ws.getRow(5 + rIdx);
    payload.columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const val = rowData[col.key];
      if (typeof val === 'string' && /^[=+\-@\t\r]/.test(val)) {
        cell.value = `'${val}`;
      } else {
        cell.value = val === undefined || val === null ? '' : val;
      }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      };
    });
  });

  const buffer = await wb.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export interface PdfPaymentReceiptPayload {
  school: PdfSchoolHeader;
  receiptNo: string;
  date: string;
  studentName: string;
  studentMatricule: string;
  className: string;
  parentName?: string;
  method: string;
  reference: string;
  amount: number;
  balanceAfter: number;
  recordedBy?: string;
  status: string;
}

export function buildPaymentReceiptPdfBuffer(payload: PdfPaymentReceiptPayload): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A5', layout: 'landscape', margin: 28 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const h = payload.school;
    const pageW = doc.page.width - 56;
    const leftX = 28;
    const colW = 195;
    const rightX = leftX + pageW - colW;

    const fmtXaf = (n: number) => `${Math.round(n).toLocaleString('en-US')} FCFA`;

    // Official Bilingual Header
    doc.fontSize(6).font('Helvetica-Bold').fillColor('#111827');
    let y = 26;
    [h.enCountry, h.enRegion, h.enSchoolName, `P.O. BOX: ${h.enPoBox}`].forEach((line) => {
      doc.text(line, leftX, y, { width: colW, align: 'center' });
      y += 8;
    });

    let fy = 26;
    [h.frCountry, h.frRegion, h.frSchoolName, `B.P.: ${h.frPoBox}`].forEach((line) => {
      doc.text(line, rightX, fy, { width: colW, align: 'center' });
      fy += 8;
    });

    const centerX = leftX + pageW / 2;
    doc.save();
    doc.roundedRect(centerX - 24, 24, 48, 30, 5).fillAndStroke('#ecfdf5', '#065f46');
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#065f46');
    doc.text('SBC', centerX - 24, 34, { width: 48, align: 'center' });
    doc.restore();

    y = Math.max(y, fy) + 8;
    doc.rect(leftX, y, pageW, 24).fill('#065f46');
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#ffffff');
    doc.text(`OFFICIAL FEE RECEIPT / REÇU OFFICIEL — ${payload.receiptNo}`, leftX, y + 7, {
      width: pageW,
      align: 'center',
    });
    y += 34;

    // Student & Payment Metadata Grid
    doc.rect(leftX, y, pageW, 86).fillAndStroke('#f8faf9', '#d1d5db');
    doc.fillColor('#111827').fontSize(8.5).font('Helvetica-Bold');
    doc.text(`Student / Élève: ${payload.studentName}`, leftX + 12, y + 10);
    doc.text(`Date: ${payload.date}`, leftX + 340, y + 10);
    doc.font('Helvetica').fontSize(8);
    doc.text(`Matricule: ${payload.studentMatricule}`, leftX + 12, y + 26);
    doc.text(`Class / Classe: ${payload.className}`, leftX + 200, y + 26);
    doc.text(`Status: ${payload.status}`, leftX + 340, y + 26);
    doc.text(`Parent / Guardian: ${payload.parentName || '—'}`, leftX + 12, y + 42);
    doc.text(`Method / Mode: ${payload.method}`, leftX + 200, y + 42);
    doc.text(`Ref: ${payload.reference}`, leftX + 340, y + 42);
    doc.text(`Recorded by: ${payload.recordedBy || 'Automated / Webhook'}`, leftX + 12, y + 58);
    y += 98;

    // Amount & Balance highlight bar
    doc.rect(leftX, y, pageW, 44).fillAndStroke('#ecfdf5', '#065f46');
    doc.fillColor('#064e3b').fontSize(8).font('Helvetica-Bold');
    doc.text('AMOUNT PAID / MONTANT PAYÉ', leftX + 14, y + 8);
    doc.fontSize(15).text(fmtXaf(payload.amount), leftX + 14, y + 20);

    doc.fontSize(8).font('Helvetica-Bold').fillColor('#374151');
    doc.text('BALANCE AFTER PAYMENT / SOLDE RESTANT', leftX + 300, y + 8, { width: 215, align: 'right' });
    doc.fontSize(14).fillColor(payload.balanceAfter <= 0 ? '#065f46' : '#b45309');
    doc.text(fmtXaf(Math.max(0, payload.balanceAfter)), leftX + 300, y + 20, { width: 215, align: 'right' });
    y += 60;

    // Signatures
    doc.fillColor('#374151').fontSize(7.5).font('Helvetica-Bold');
    doc.text('Parent / Payer Signature', leftX + 14, y);
    doc.text('Bursar / Accountant Signature & Stamp', leftX + pageW - 210, y);
    doc.moveTo(leftX + 14, y + 28).lineTo(leftX + 180, y + 28).strokeColor('#9ca3af').stroke();
    doc.moveTo(leftX + pageW - 210, y + 28).lineTo(leftX + pageW - 14, y + 28).strokeColor('#9ca3af').stroke();

    doc.fontSize(6.5).font('Helvetica').fillColor('#6b7280');
    doc.text(
      'Append-only official school receipt. Keep for your records. / Reçu officiel à conserver.',
      leftX,
      doc.page.height - 34,
      { width: pageW, align: 'center' }
    );

    doc.end();
  });
}

