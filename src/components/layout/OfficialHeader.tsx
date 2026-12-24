import type { School } from '@/types/domain';
import { SchoolCrest } from '@/components/ui/AccountOverlays';

export function OfficialHeader({
  school,
  academicYear,
  compact = false,
}: {
  school: School;
  academicYear?: string;
  compact?: boolean;
}) {
  const h = school.header;
  const yr = academicYear || school.academicYear;

  return (
    <div className={compact ? 'oh-sheet scale-[0.95] origin-top' : 'oh-sheet'}>
      {/* ENGLISH block on LEFT */}
      <div>
        <div>{h.enCountry}</div>
        <div>{h.enMotto}</div>
        <span className="oh-sep">*****</span>
        <div>{h.enRegion}</div>
        <span className="oh-sep">*****</span>
        <div>{h.enDelegation}</div>
        <span className="oh-sep">*****</span>
        <div>{h.enDivisional}</div>
        <span className="oh-sep">*****</span>
        <div>{h.enSchoolName}</div>
        <div>
          P.O. BOX: <b>{h.enPoBox}</b>
        </div>
        <div>
          <span className="oh-em">Email: {h.email}</span>
        </div>
        <div>
          <b>MATRICULE: {h.matricule}</b>
        </div>
      </div>

      {/* CENTER crest + motto + academic year */}
      <div className="oh-md">
        <div className="w-[92px] h-[68px] mx-auto mb-1.5 flex items-center justify-center">
          <SchoolCrest school={school} size={66} />
        </div>
        <div className="oh-mo">{school.motto}</div>
        <div className="oh-yr">{yr} ACADEMIC YEAR</div>
      </div>

      {/* FRENCH block on RIGHT */}
      <div>
        <div>{h.frCountry}</div>
        <div>{h.frMotto}</div>
        <span className="oh-sep">*****</span>
        <div>{h.frRegion}</div>
        <span className="oh-sep">*****</span>
        <div>{h.frDelegation}</div>
        <span className="oh-sep">*****</span>
        <div>{h.frDivisional}</div>
        <span className="oh-sep">*****</span>
        <div>{h.frSchoolName}</div>
        <div>
          B.P.: <b>{h.frPoBox}</b>
        </div>
        <div>
          <span className="oh-em">Email: {h.email}</span>
        </div>
        <div>
          <b>MATRICULE: {h.matricule}</b>
        </div>
      </div>
    </div>
  );
}
