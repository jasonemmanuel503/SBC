import { useMemo, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { CompiledReportCard, ReportCardCustomization, School } from '@/types/domain';
import { getTemplateSpec, ROW_HEIGHT_PX } from '@/lib/reportTemplates';
import { buildQrCells } from '@/lib/qr';
import { cn } from '@/lib/cn';
import { SchoolCrest } from '@/components/ui/AccountOverlays';

function fmt(n: number | null): string {
  return n === null ? '-' : n.toFixed(2);
}

export function ReportCardSheet({
  card,
  school,
  customization,
}: {
  card: CompiledReportCard;
  school: School;
  customization: ReportCardCustomization;
}) {
  const tpl = getTemplateSpec(customization.templateId);
  const verifyPath = `/verify/${encodeURIComponent(card.reportNo)}`;
  const qrCells = useMemo(() => buildQrCells(verifyPath), [verifyPath]);

  const styleVars: Record<string, string> = {
    ...tpl.vars,
    '--rh': ROW_HEIGHT_PX[customization.rowHeight],
  };

  if (customization.accentOverride) {
    styleVars['--bar'] = customization.accentOverride;
    styleVars['--title'] = customization.accentOverride;
  }

  const rootClasses = cn(
    'rx',
    tpl.rootClass,
    !customization.showEvaluationSummary && 'noev',
    !customization.showAttendance && 'noat',
    !customization.showObservations && 'noob',
    !customization.showQr && 'noqr',
    !customization.showTeacherColumn && 'not',
    !customization.showRemarkColumn && 'nor'
  );

  const h = school.header;

  return (
    <div className={rootClasses} style={styleVars as CSSProperties}>
      {/* Official Bilingual Header: ENGLISH LEFT, FRENCH RIGHT, upright serif */}
      <div className="hd">
        <div>
          <div>{h.enCountry}</div>
          <div>{h.enMotto}</div>
          <span className="sep">*****</span>
          <div>{h.enRegion}</div>
          <span className="sep">*****</span>
          <div>{h.enDelegation}</div>
          <span className="sep">*****</span>
          <div>{h.enDivisional}</div>
          <span className="sep">*****</span>
          <div>{h.enSchoolName}</div>
          <div>
            P.O. BOX: <b>{h.enPoBox}</b>
          </div>
          <div>
            <span className="em">Email: {h.email}</span>
          </div>
          <div>
            <b>MATRICULE: {h.matricule}</b>
          </div>
        </div>

        <div className="md">
          <div className="lgo">
            <SchoolCrest school={school} size={72} />
          </div>
          <div className="mo">{school.motto}</div>
          <div className="yr">{card.academicYear} ACADEMIC YEAR</div>
        </div>

        <div>
          <div>{h.frCountry}</div>
          <div>{h.frMotto}</div>
          <span className="sep">*****</span>
          <div>{h.frRegion}</div>
          <span className="sep">*****</span>
          <div>{h.frDelegation}</div>
          <span className="sep">*****</span>
          <div>{h.frDivisional}</div>
          <span className="sep">*****</span>
          <div>{h.frSchoolName}</div>
          <div>
            B.P.: <b>{h.frPoBox}</b>
          </div>
          <div>
            <span className="em">Email: {h.email}</span>
          </div>
          <div>
            <b>MATRICULE: {h.matricule}</b>
          </div>
        </div>
      </div>

      <h1>TERM PROGRESS REPORT - Term {card.term}</h1>
      <div className="sub">
        Combined rank: {card.combinedRank} / {card.combinedTotal} | {card.combinedClassesLabel}
      </div>

      <div className="bn">Student information</div>
      <div className="inf">
        <div>
          Name: <b>{card.studentName}</b>
        </div>
        <div>Class: {card.className}</div>
        <div>
          School matricule: {card.studentMatricule} &nbsp; Government matricule: {card.govMatricule}
        </div>
        <div>Class master: {card.classMasterName}</div>
        <div>
          Date of birth: {card.dob} &nbsp; Place of birth: {card.pob}
        </div>
        <div>Enrolment: {card.enrolment}</div>
      </div>

      <div className="smm">
        <div>
          <small>Average</small>
          <span className={cn('avb', card.termAvg < 10 && 'r')}>{fmt(card.termAvg)}</span>{' '}
          <b style={{ fontSize: 12 }}>/20</b>
        </div>
        <div>
          <small>Position</small>
          <span className="big">
            <b className="big">{card.combinedRank}</b>
          </span>{' '}
          <b style={{ fontSize: 13 }}>/ {card.combinedTotal}</b>
        </div>
        <div>
          <span className="pill">{card.overallRemark}</span>
        </div>
        <div>
          <small>Highest</small>
          <b>{fmt(card.classHighest)}</b>
        </div>
        <div>
          <small>Class average</small>
          <b>{fmt(card.classAverage)}</b>
        </div>
        <div>
          <small>Lowest</small>
          <b>{fmt(card.classLowest)}</b>
        </div>
      </div>

      <table>
        <colgroup>
          <col style={{ width: 180 }} />
          <col style={{ width: 35 }} />
          <col style={{ width: 35 }} />
          <col style={{ width: 35 }} />
          <col style={{ width: 35 }} />
          <col style={{ width: 36 }} />
          <col style={{ width: 34 }} />
          <col style={{ width: 40 }} />
          <col style={{ width: 34 }} />
          <col style={{ width: 32 }} />
          <col style={{ width: 72 }} />
          <col style={{ width: 146 }} />
        </colgroup>
        <thead>
          <tr>
            <th rowSpan={2} style={{ verticalAlign: 'middle' }}>
              Subject
            </th>
            <th colSpan={2}>
              EVA 1<br />50%
            </th>
            <th colSpan={2}>
              EVA 2<br />50%
            </th>
            <th rowSpan={2}>
              Avg.<br />/20
            </th>
            <th rowSpan={2}>Coeff.</th>
            <th rowSpan={2}>Points</th>
            <th rowSpan={2}>Grade</th>
            <th rowSpan={2}>Rank</th>
            <th rowSpan={2} className="cR">
              Remark
            </th>
            <th rowSpan={2} className="cT">
              Teacher
            </th>
          </tr>
          <tr>
            <th>
              CA<small>/20</small>
              <small>20%</small>
            </th>
            <th>
              EXAM<small>/20</small>
              <small>80%</small>
            </th>
            <th>
              CA<small>/20</small>
              <small>20%</small>
            </th>
            <th>
              EXAM<small>/20</small>
              <small>80%</small>
            </th>
          </tr>
        </thead>
        <tbody>
          {card.groups.map((grp) => {
            const deptBar =
              tpl.deptColors && !customization.accentOverride
                ? tpl.deptColors[grp.group]
                : undefined;

            return (
              <FragmentGroup key={grp.group} grp={grp} deptBar={deptBar} />
            );
          })}
          <tr className="t">
            <td>TOTAL</td>
            <td />
            <td />
            <td />
            <td />
            <td className={cn('b', card.termAvg < 10 && 'r')}>{fmt(card.termAvg)}</td>
            <td className="b">{fmt(card.totalCoef)}</td>
            <td className="b" style={{ fontSize: 9.5 }}>
              {fmt(card.totalPoints)}
            </td>
            <td />
            <td />
            <td className="cR" />
            <td className="cT" />
          </tr>
        </tbody>
      </table>

      <div className="two">
        <div className="evb">
          <div className="bn2">Evaluation summary</div>
          <div className="ev">
            <div className="h">EVA 1 CA</div>
            <div className="h">EVA 1 EXAM</div>
            <div className="h">EVA 2 CA</div>
            <div className="h">EVA 2 EXAM</div>
            <div>{fmt(card.evalSummary.eva1Ca)}/20</div>
            <div>{fmt(card.evalSummary.eva1Exam)}/20</div>
            <div>{fmt(card.evalSummary.eva2Ca)}/20</div>
            <div>{fmt(card.evalSummary.eva2Exam)}/20</div>
            <div className="h" style={{ gridColumn: '1 / 5' }}>
              Term
            </div>
            <div style={{ gridColumn: '1 / 5' }}>{fmt(card.evalSummary.term)}/20</div>
          </div>
        </div>

        <div className="atb">
          <div className="bn2">Attendance</div>
          <div className="at">
            <div>
              Absences<b>{card.attendance.absencesHours} h</b>
            </div>
            <div>
              Justified<b>{card.attendance.justifiedHours} h</b>
            </div>
            <div>
              Unjustified<b>{card.attendance.unjustifiedHours} h</b>
            </div>
            <div>
              Assiduity<b>{card.attendance.assiduityPct.toFixed(2)}%</b>
            </div>
            <div>
              Late
              <b>
                {card.attendance.lateCount} ({card.attendance.lateMinutes} min)
              </b>
            </div>
          </div>
        </div>
      </div>

      <div className="ob">
        <div>
          <div className="hh">Class master&apos;s observation</div>
          <div className="bx">{card.classMasterObservation}</div>
          <div className="sgn">Signature: ____________ &nbsp; Date: ________</div>
        </div>
        <div>
          <div className="hh">Principal&apos;s observation</div>
          <div className="bx">{card.principalObservation}</div>
          <div className="sgn">Signature: ____________ &nbsp; Date: ________</div>
        </div>
        <Link to={verifyPath} className="qr" title="Open public report verification page">
          <div>
            <svg viewBox="0 0 21 21" style={{ width: '100%', height: '100%' }}>
              {qrCells.map((c) => (
                <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="1" height="1" fill="#111" />
              ))}
            </svg>
          </div>
          Verify report
        </Link>
      </div>

      <div className="ft">
        <span>
          Report no.: {card.reportNo}
          <br />
          Date: {card.generatedDate}
        </span>
        <span>
          {card.studentMatricule} | 1/1
        </span>
      </div>
    </div>
  );
}

function FragmentGroup({
  grp,
  deptBar,
}: {
  grp: CompiledReportCard['groups'][number];
  deptBar?: string;
}) {
  return (
    <>
      <tr className="g" style={deptBar ? ({ '--bar': deptBar } as CSSProperties) : undefined}>
        <td colSpan={4}>{grp.label}</td>
        <td colSpan={8}>
          Average: {fmt(grp.avg)} &nbsp; Coef.: {fmt(grp.coef)} &nbsp; Total: {fmt(grp.total)}
        </td>
      </tr>
      {grp.lines.map((line) => (
        <tr key={line.subjectId}>
          <td className="l">{line.subjectName}</td>
          <td className={cn(line.ca1 !== null && line.ca1 < 10 && 'r')}>{fmt(line.ca1)}</td>
          <td className={cn(line.ex1 !== null && line.ex1 < 10 && 'r')}>
            {line.ex1Absent ? 'ABS' : fmt(line.ex1)}
          </td>
          <td className={cn(line.ca2 !== null && line.ca2 < 10 && 'r')}>{fmt(line.ca2)}</td>
          <td className={cn(line.ex2 !== null && line.ex2 < 10 && 'r')}>
            {line.ex2Absent ? 'ABS' : fmt(line.ex2)}
          </td>
          <td className={cn('b', line.avg < 10 && 'r')}>{fmt(line.avg)}</td>
          <td>{fmt(line.coef)}</td>
          <td>{fmt(line.points)}</td>
          <td>{line.grade}</td>
          <td>{line.rank}</td>
          <td className="cR">{line.remark}</td>
          <td className="l cT">{line.teacherName}</td>
        </tr>
      ))}
    </>
  );
}
