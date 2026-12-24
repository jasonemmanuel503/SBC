import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LuArrowLeft, LuCircleAlert, LuCircleCheck, LuSearch, LuShieldCheck } from 'react-icons/lu';
import { Button, Card, Badge } from '@/components/ui/primitives';
import { Field, TextInput } from '@/components/ui/forms';
import { useAppStore } from '@/store/useAppStore';

interface VerifiedReportPayload {
  valid: boolean;
  reportNo: string;
  studentName: string;
  studentMatricule: string;
  className: string;
  schoolName: string;
  schoolAbbr: string;
  academicYear: string;
  term: number;
  termAvg: number;
  overallRemark: string;
  issuedDate: string;
}

export function VerifyReportPage() {
  const { reportNo: routeReportNo } = useParams<{ reportNo?: string }>();
  const navigate = useNavigate();
  const { school } = useAppStore();
  const [query, setQuery] = useState(routeReportNo ?? '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedReportPayload | null>(null);
  const [error, setError] = useState('');

  const runLookup = async (rawNo: string) => {
    const clean = rawNo.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(`/api/public/verify/${encodeURIComponent(clean)}`);
      const json = (await res.json().catch(() => null)) as
        | (VerifiedReportPayload & { error?: string })
        | null;
      if (!res.ok || !json?.valid) {
        setError(json?.error || 'No verified report card matches this report number.');
        return;
      }
      setResult(json);
    } catch {
      setError('Unable to reach the verification server right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (routeReportNo) {
      setQuery(routeReportNo);
      void runLookup(routeReportNo);
    }
  }, [routeReportNo]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clean = query.trim().toUpperCase();
    if (!clean) {
      setError('Enter the report number printed at the bottom-left of the card.');
      return;
    }
    navigate(`/verify/${encodeURIComponent(clean)}`);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-[540px] flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--mut)] hover:text-[var(--ink)]"
          >
            <LuArrowLeft size={14} /> Back to {school.shortName}
          </Link>
          <Badge tone="primary">
            <LuShieldCheck size={13} className="mr-1" /> Official verification
          </Badge>
        </div>

        <Card className="p-6 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-[12px] bg-[var(--tint)] text-[var(--p)] flex items-center justify-center shrink-0">
              <LuShieldCheck size={22} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-[var(--ink)]">Verify Report Card</h1>
              <p className="text-sm text-[var(--mut)] mt-0.5">
                Confirm that a printed or PDF term progress report was issued by the school.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1">
              <Field label="Report number">
                <TextInput
                  icon={<LuSearch size={15} />}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. SBC-RC-T1-26-0001"
                />
              </Field>
            </div>
            <div className="sm:self-end">
              <Button type="submit" disabled={loading}>
                {loading ? 'Checking…' : 'Verify'}
              </Button>
            </div>
          </form>

          {error && (
            <div className="rounded-[12px] border border-[#f5c2cd] bg-[#fde8ec] px-4 py-3 flex items-start gap-2.5 text-sm text-[#9f1239]">
              <LuCircleAlert size={18} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="rounded-[14px] border border-[#aee1c8] bg-[#ecfdf5] p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-2 text-[#065f46] font-extrabold text-sm">
                  <LuCircleCheck size={18} /> Genuine report card confirmed
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-[#065f46] border border-[#aee1c8]">
                  {result.reportNo}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 bg-white rounded-[10px] border border-[#d1fae5] p-3.5 text-xs">
                <div>
                  <div className="text-[var(--mut)] font-medium">Student name</div>
                  <div className="font-bold text-[var(--ink)] text-sm mt-0.5">{result.studentName}</div>
                </div>
                <div>
                  <div className="text-[var(--mut)] font-medium">Class</div>
                  <div className="font-bold text-[var(--ink)] text-sm mt-0.5">{result.className}</div>
                </div>
                <div>
                  <div className="text-[var(--mut)] font-medium">Term & year</div>
                  <div className="font-semibold text-[var(--ink)] mt-0.5">
                    Term {result.term} · {result.academicYear}
                  </div>
                </div>
                <div>
                  <div className="text-[var(--mut)] font-medium">Term average</div>
                  <div className="font-extrabold text-[#065f46] text-base tabular-nums mt-0.5">
                    {result.termAvg.toFixed(2)} / 20
                  </div>
                </div>
                <div>
                  <div className="text-[var(--mut)] font-medium">School matricule</div>
                  <div className="font-semibold text-[var(--ink)] mt-0.5">{result.studentMatricule}</div>
                </div>
                <div>
                  <div className="text-[var(--mut)] font-medium">Overall remark</div>
                  <div className="font-semibold text-[var(--ink)] mt-0.5">{result.overallRemark}</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] text-[#065f46]/80">
                <span>
                  {result.schoolName} ({result.schoolAbbr})
                </span>
                <span>Issued {result.issuedDate}</span>
              </div>
            </div>
          )}

          {!routeReportNo && !result && !error && (
            <div className="text-xs text-[var(--mut)] border-t border-[var(--line)] pt-3">
              Tip: Try sample report number{' '}
              <button
                type="button"
                onClick={() => navigate('/verify/SBC-RC-T1-26-0001')}
                className="font-bold text-[var(--p)] hover:underline cursor-pointer"
              >
                SBC-RC-T1-26-0001
              </button>
              .
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
