import { Fragment } from 'react';
import type { CompiledAnnualReportCard, School } from '@/types/domain';
import { OfficialHeader } from '@/components/layout/OfficialHeader';

export function AnnualReportCardSheet({
  card,
  school,
}: {
  card: CompiledAnnualReportCard;
  school: School;
}) {
  return (
    <div className="bg-white text-[#111827] w-[794px] min-h-[1123px] p-[28px] shadow-md border border-[#d1d5db] flex flex-col gap-3 font-sans text-[11px]">
      <OfficialHeader school={school} academicYear={card.academicYear} />

      <div className="bg-[var(--p)] text-white text-center py-2 px-3 font-extrabold text-sm tracking-wide rounded-[4px]">
        ANNUAL 3-TERM REPORT CARD / BULLETIN ANNUEL — {card.academicYear}
      </div>

      {/* Student info */}
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 bg-[#f4f7f6] border border-[#d1d5db] rounded-[4px] px-3 py-2 text-[10.5px]">
        <div><strong>Student:</strong> {card.studentName}</div>
        <div><strong>Class:</strong> {card.className} ({card.enrolment} students)</div>
        <div><strong>Matricule:</strong> {card.studentMatricule} &nbsp;|&nbsp; <strong>Gov ID:</strong> {card.govMatricule}</div>
        <div><strong>Report No:</strong> {card.reportNo}</div>
        <div><strong>Born:</strong> {card.dob} at {card.pob}</div>
        <div><strong>Class master:</strong> {card.classMasterName}</div>
      </div>

      {/* Subject table */}
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-[#e6efec] text-[#064e3b]">
            <th className="border border-[#cbd5e1] py-1.5 px-2 text-left">Subject</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-10">Coef</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-14">Term 1</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-14">Term 2</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-14">Term 3</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-16">Annual</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-14">Points</th>
            <th className="border border-[#cbd5e1] py-1.5 px-1 text-center w-11">Grade</th>
            <th className="border border-[#cbd5e1] py-1.5 px-2 text-left w-28">Remark</th>
          </tr>
        </thead>
        <tbody>
          {card.groups.map((grp) => (
            <Fragment key={`group-${grp.group}`}>
              <tr className="bg-[#f3f4f6] font-bold">
                <td colSpan={9} className="border border-[#cbd5e1] py-1 px-2 uppercase text-[9.5px] tracking-wide">
                  {grp.label} — Avg: {grp.avg.toFixed(2)}/20 · Coef: {grp.coef} · Total: {grp.total.toFixed(2)}
                </td>
              </tr>
              {grp.lines.map((line) => (
                <tr key={line.subjectId}>
                  <td className="border border-[#cbd5e1] py-1 px-2 font-semibold">{line.subjectName}</td>
                  <td className="border border-[#cbd5e1] py-1 px-1 text-center tabular-nums">{line.coef}</td>
                  <td className="border border-[#cbd5e1] py-1 px-1 text-center tabular-nums">{line.term1Avg.toFixed(2)}</td>
                  <td className="border border-[#cbd5e1] py-1 px-1 text-center tabular-nums">{line.term2Avg.toFixed(2)}</td>
                  <td className="border border-[#cbd5e1] py-1 px-1 text-center tabular-nums">{line.term3Avg.toFixed(2)}</td>
                  <td
                    className={`border border-[#cbd5e1] py-1 px-1 text-center font-extrabold tabular-nums ${
                      line.annualAvg < 10 ? 'text-[#b91c1c]' : 'text-[#065f46]'
                    }`}
                  >
                    {line.annualAvg.toFixed(2)}
                  </td>
                  <td className="border border-[#cbd5e1] py-1 px-1 text-center tabular-nums">{line.points.toFixed(2)}</td>
                  <td className="border border-[#cbd5e1] py-1 px-1 text-center font-bold">{line.grade}</td>
                  <td className="border border-[#cbd5e1] py-1 px-2 text-[9.5px]">{line.remark}</td>
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>

      {/* Summary & Decision */}
      <div className="grid grid-cols-3 gap-2.5 text-[10.5px]">
        <div className="border border-[#065f46] bg-[#ecfdf5] rounded-[4px] p-2.5">
          <div className="text-[9px] font-bold uppercase text-[#064e3b]">Term Averages</div>
          <div className="mt-1 flex justify-between"><span>Term 1</span><strong>{card.term1Avg.toFixed(2)}/20</strong></div>
          <div className="flex justify-between"><span>Term 2</span><strong>{card.term2Avg.toFixed(2)}/20</strong></div>
          <div className="flex justify-between"><span>Term 3</span><strong>{card.term3Avg.toFixed(2)}/20</strong></div>
        </div>

        <div className="border border-[#065f46] bg-[#ecfdf5] rounded-[4px] p-2.5">
          <div className="text-[9px] font-bold uppercase text-[#064e3b]">Annual Result</div>
          <div className="text-xl font-extrabold text-[#065f46] tabular-nums mt-0.5">{card.annualAvg.toFixed(2)}/20</div>
          <div className="text-[10px] font-semibold">
            {card.overallGrade} · {card.overallRemark} · Rank {card.classRank}/{card.enrolment}
          </div>
          <div className="text-[9.5px] text-[#374151]">
            Pts {card.totalPoints.toFixed(2)} / Coef {card.totalCoef}
          </div>
        </div>

        <div className="border border-[#d1d5db] bg-[#f9fafb] rounded-[4px] p-2.5">
          <div className="text-[9px] font-bold uppercase text-[#374151]">Class & Attendance</div>
          <div className="mt-1 flex justify-between"><span>High / Avg / Low</span><strong>{card.classHighest.toFixed(1)} / {card.classAverage.toFixed(1)} / {card.classLowest.toFixed(1)}</strong></div>
          <div className="flex justify-between"><span>Absences</span><strong>{card.absencesHours}h</strong></div>
          <div className="flex justify-between"><span>Assiduity</span><strong>{card.assiduityPct.toFixed(1)}%</strong></div>
        </div>
      </div>

      <div className="border border-[#d97706] bg-[#fffbeb] rounded-[4px] px-3 py-2 flex items-center justify-between text-xs">
        <span className="font-bold text-[#92400e] uppercase tracking-wide">Annual Council Decision</span>
        <span className="font-extrabold text-[#92400e]">{card.promotionDecision}</span>
      </div>

      {/* Observations */}
      <div className="grid grid-cols-2 gap-3 text-[10px]">
        <div className="border border-[#d1d5db] rounded-[4px] p-2.5 min-h-[70px]">
          <div className="font-bold text-[#374151] mb-1">Class master’s observation</div>
          <div>{card.classMasterObservation || '—'}</div>
        </div>
        <div className="border border-[#d1d5db] rounded-[4px] p-2.5 min-h-[70px]">
          <div className="font-bold text-[#374151] mb-1">Principal’s observation</div>
          <div>{card.principalObservation || '—'}</div>
        </div>
      </div>

      <div className="mt-auto pt-8 grid grid-cols-3 text-center text-[10px] font-bold text-[#374151]">
        <div>Class Master Signature</div>
        <div>Parent / Guardian Signature</div>
        <div>Principal’s Signature & Stamp</div>
      </div>
    </div>
  );
}
