import type { RateCard, School, StaffMember } from '@/types/domain';
import { formatFcfa } from '@/lib/format';

export interface TeacherPayBreakdown {
  contractType: 'Permanent' | 'Part-time' | 'Admin' | 'Sponsor';
  rateCardName: string;
  baseSalary: number;
  contractPeriods: number;
  taughtPeriods: number;
  periodRate: number;
  extraPeriods: number;
  extraPeriodRate: number;
  extraPay: number;
  netPay: number;
  formulaLabel: string;
  isOverride: boolean;
}

/**
 * Computes a teacher's live monthly pay estimate from their assigned rate card
 * (or per-teacher override) and taught lesson periods.
 *
 * - Permanent: base + extraPeriods × extraPeriodRate (respecting school.extraPeriodRule)
 * - Part-time: taughtPeriods × periodRate
 */
export function computeTeacherPayEstimate(params: {
  teacher: StaffMember | null;
  rateCards: RateCard[];
  taughtPeriods: number;
  extraPeriodRule?: School['extraPeriodRule'];
  defaultExtraRate?: number;
}): TeacherPayBreakdown {
  const {
    teacher,
    rateCards,
    taughtPeriods,
    extraPeriodRule = 'above_contract',
    defaultExtraRate = 2500,
  } = params;

  const contractType = teacher?.contractType ?? 'Permanent';
  const assignedCard =
    rateCards.find((rc) => rc.id === teacher?.rateCardId) ??
    rateCards.find(
      (rc) => rc.contractType === (contractType === 'Part-time' ? 'Part-time' : 'Permanent')
    ) ??
    rateCards[0] ??
    null;

  const isPartTime = contractType === 'Part-time';
  const isOverride = Boolean(
    (teacher?.overrideBaseSalary !== null && teacher?.overrideBaseSalary !== undefined) ||
      (teacher?.overridePeriodRate !== null && teacher?.overridePeriodRate !== undefined) ||
      (teacher?.overrideExtraRate !== null && teacher?.overrideExtraRate !== undefined)
  );

  if (isPartTime) {
    const periodRate =
      teacher?.overridePeriodRate ?? assignedCard?.periodRate ?? defaultExtraRate;
    const netPay = taughtPeriods * periodRate;
    return {
      contractType,
      rateCardName: assignedCard?.name ?? 'Part-time hourly rate',
      baseSalary: 0,
      contractPeriods: 0,
      taughtPeriods,
      periodRate,
      extraPeriods: 0,
      extraPeriodRate: periodRate,
      extraPay: 0,
      netPay,
      formulaLabel: `${taughtPeriods} periods × ${formatFcfa(periodRate)}`,
      isOverride,
    };
  }

  const baseSalary = teacher?.overrideBaseSalary ?? assignedCard?.baseSalary ?? 180000;
  const contractPeriods =
    teacher?.monthlyContractPeriods ?? assignedCard?.contractPeriodsPerMonth ?? 36;
  const extraPeriodRate =
    teacher?.overrideExtraRate ?? assignedCard?.extraPeriodRate ?? defaultExtraRate;

  const extraPeriods =
    extraPeriodRule === 'never'
      ? 0
      : extraPeriodRule === 'always'
      ? taughtPeriods
      : Math.max(0, taughtPeriods - contractPeriods);

  const extraPay = extraPeriods * extraPeriodRate;
  const netPay = baseSalary + extraPay;

  return {
    contractType,
    rateCardName: assignedCard?.name ?? 'Permanent teacher rate',
    baseSalary,
    contractPeriods,
    taughtPeriods,
    periodRate: assignedCard?.periodRate ?? extraPeriodRate,
    extraPeriods,
    extraPeriodRate,
    extraPay,
    netPay,
    formulaLabel:
      extraPeriods > 0
        ? `${formatFcfa(baseSalary)} base + ${extraPeriods} extra period${extraPeriods === 1 ? '' : 's'} × ${formatFcfa(extraPeriodRate)}`
        : `${formatFcfa(baseSalary)} base (${taughtPeriods}/${contractPeriods}P taught)`,
    isOverride,
  };
}
