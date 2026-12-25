import type { DemoAccount, PaletteKey, PalettePreset, RoleKey, SectionKey } from '@/types/domain';

export const PALETTE_PRESETS: Record<PaletteKey, PalettePreset> = {
  emerald: {
    key: 'emerald',
    label: 'Emerald',
    p: '#065f46',
    p2: '#064e3b',
    tint: '#ecfdf5',
    tint2: '#d1fae5',
  },
  navy: {
    key: 'navy',
    label: 'Navy',
    p: '#1e3a8a',
    p2: '#172554',
    tint: '#eff6ff',
    tint2: '#dbeafe',
  },
  burgundy: {
    key: 'burgundy',
    label: 'Burgundy',
    p: '#9f1239',
    p2: '#4c0519',
    tint: '#fff1f2',
    tint2: '#ffe4e6',
  },
  indigo: {
    key: 'indigo',
    label: 'Indigo',
    p: '#4338ca',
    p2: '#312e81',
    tint: '#eef2ff',
    tint2: '#e0e7ff',
  },
};

export const SECTION_ORDER: Array<{ key: SectionKey; labelKey: string; ready: boolean; subtitleKey: string }> = [
  { key: 'secondary', labelKey: 'sections.secondary', ready: true, subtitleKey: 'sections.secondaryDesc' },
  { key: 'primary', labelKey: 'sections.primary', ready: true, subtitleKey: 'sections.primaryDesc' },
  { key: 'nursery', labelKey: 'sections.nursery', ready: true, subtitleKey: 'sections.nurseryDesc' },
];

export const ROLE_LABELS: Record<RoleKey, { en: string; fr: string; pinLen: 4 | 6 }> = {
  principal: { en: 'Principal', fr: 'Principal', pinLen: 6 },
  vp: { en: 'Vice Principal', fr: 'Vice-Principal', pinLen: 6 },
  dm: { en: 'Discipline Master', fr: 'Surveillant Général', pinLen: 6 },
  adm: { en: 'Assistant DM', fr: 'Surveillant Adjoint', pinLen: 6 },
  secretary: { en: 'Secretary', fr: 'Secrétaire', pinLen: 6 },
  accountant: { en: 'Accountant', fr: 'Comptable', pinLen: 6 },
  teacher: { en: 'Teacher', fr: 'Enseignant', pinLen: 4 },
  sponsor: { en: 'Sponsor', fr: 'Promoteur', pinLen: 6 },
  treasury: { en: 'Treasury President', fr: 'Président de Trésorerie', pinLen: 6 },
  parent: { en: 'Parent', fr: 'Parent', pinLen: 4 },
  platform: { en: 'Platform Owner', fr: 'Propriétaire Plateforme', pinLen: 6 },
};

export interface NavItemConfig {
  path: string;
  labelKey: string;
  icon:
    | 'home'
    | 'marks'
    | 'attendance'
    | 'lessons'
    | 'stats'
    | 'wallet'
    | 'users'
    | 'students'
    | 'rates'
    | 'periods'
    | 'sheets'
    | 'reportCards'
    | 'design'
    | 'payroll'
    | 'roles'
    | 'reports'
    | 'settings'
    | 'absences'
    | 'discipline'
    | 'children'
    | 'history'
    | 'revenue'
    | 'schools'
    | 'announcements'
    | 'aiPrep';
  bottomTab?: boolean;
}

export const ROLE_MENUS: Record<RoleKey, NavItemConfig[]> = {
  teacher: [
    { path: '/app/teacher', labelKey: 'nav.home', icon: 'home', bottomTab: true },
    { path: '/app/teacher/marks', labelKey: 'nav.marks', icon: 'marks', bottomTab: true },
    { path: '/app/teacher/attendance', labelKey: 'nav.attendance', icon: 'attendance', bottomTab: true },
    { path: '/app/teacher/lessons', labelKey: 'nav.lessons', icon: 'lessons', bottomTab: true },
    { path: '/app/teacher/ai-prep', labelKey: 'nav.aiLessonPrep', icon: 'aiPrep' },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements' },
    { path: '/app/teacher/statistics', labelKey: 'nav.statistics', icon: 'stats' },
    { path: '/app/teacher/pay', labelKey: 'nav.myPay', icon: 'wallet' },
  ],
  principal: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements' },
    { path: '/app/staff', labelKey: 'nav.staff', icon: 'users', bottomTab: true },
    { path: '/app/students', labelKey: 'nav.students', icon: 'students', bottomTab: true },
    { path: '/app/pay-rates', labelKey: 'nav.payRates', icon: 'rates' },
    { path: '/app/teacher-periods', labelKey: 'nav.teacherPeriods', icon: 'periods' },
    { path: '/app/mark-sheets', labelKey: 'nav.markSheets', icon: 'sheets' },
    { path: '/app/report-cards', labelKey: 'nav.reportCards', icon: 'reportCards', bottomTab: true },
    { path: '/app/report-card-design', labelKey: 'nav.reportCardDesign', icon: 'design' },
    { path: '/app/fees', labelKey: 'nav.fees', icon: 'wallet' },
    { path: '/app/payroll', labelKey: 'nav.payroll', icon: 'payroll' },
    { path: '/app/roles', labelKey: 'nav.roles', icon: 'roles' },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports' },
    { path: '/app/settings', labelKey: 'nav.settings', icon: 'settings' },
  ],
  vp: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements' },
    { path: '/app/students', labelKey: 'nav.students', icon: 'students', bottomTab: true },
    { path: '/app/teacher-periods', labelKey: 'nav.teacherPeriods', icon: 'periods' },
    { path: '/app/mark-sheets', labelKey: 'nav.marksStats', icon: 'sheets', bottomTab: true },
    { path: '/app/report-cards', labelKey: 'nav.reportCards', icon: 'reportCards', bottomTab: true },
    { path: '/app/report-card-design', labelKey: 'nav.reportCardDesign', icon: 'design' },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports' },
  ],
  dm: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements' },
    { path: '/app/teacher-periods', labelKey: 'nav.teacherPeriods', icon: 'periods', bottomTab: true },
    { path: '/app/absences', labelKey: 'nav.absences', icon: 'absences', bottomTab: true },
    { path: '/app/report-cards', labelKey: 'nav.reportCards', icon: 'reportCards' },
    { path: '/app/discipline', labelKey: 'nav.discipline', icon: 'discipline', bottomTab: true },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports' },
  ],
  adm: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements' },
    { path: '/app/teacher-periods', labelKey: 'nav.teacherPeriods', icon: 'periods', bottomTab: true },
    { path: '/app/absences', labelKey: 'nav.absences', icon: 'absences', bottomTab: true },
    { path: '/app/discipline', labelKey: 'nav.discipline', icon: 'discipline', bottomTab: true },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports' },
  ],
  secretary: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements' },
    { path: '/app/students', labelKey: 'nav.students', icon: 'students', bottomTab: true },
    { path: '/app/staff', labelKey: 'nav.staffFiles', icon: 'users', bottomTab: true },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports', bottomTab: true },
  ],
  accountant: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/fees', labelKey: 'nav.fees', icon: 'wallet', bottomTab: true },
    { path: '/app/payroll', labelKey: 'nav.payroll', icon: 'payroll', bottomTab: true },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports', bottomTab: true },
  ],
  sponsor: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/revenue', labelKey: 'nav.revenue', icon: 'revenue', bottomTab: true },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports', bottomTab: true },
  ],
  treasury: [
    { path: '/app/overview', labelKey: 'nav.overview', icon: 'home', bottomTab: true },
    { path: '/app/revenue', labelKey: 'nav.revenue', icon: 'revenue', bottomTab: true },
    { path: '/app/payroll', labelKey: 'nav.approvePayroll', icon: 'payroll', bottomTab: true },
    { path: '/app/reports', labelKey: 'nav.reports', icon: 'reports', bottomTab: true },
  ],
  parent: [
    { path: '/app/parent/fees', labelKey: 'nav.fees', icon: 'wallet', bottomTab: true },
    { path: '/app/parent/children', labelKey: 'nav.children', icon: 'children', bottomTab: true },
    { path: '/app/parent/history', labelKey: 'nav.history', icon: 'history', bottomTab: true },
    { path: '/app/announcements', labelKey: 'nav.announcements', icon: 'announcements', bottomTab: true },
  ],
  platform: [
    { path: '/platform', labelKey: 'nav.schools', icon: 'schools', bottomTab: true },
  ],
};

export type PortalKey = 'teacher' | 'admin' | 'parent' | 'sponsor' | 'platform';

export const PORTAL_LABELS: Record<PortalKey, { en: string; fr: string }> = {
  teacher: { en: 'Teacher portal', fr: 'Portail enseignant' },
  admin: { en: 'Administration portal', fr: 'Portail administration' },
  parent: { en: 'Parent & fees portal', fr: 'Portail parents et frais' },
  sponsor: { en: 'Sponsors portal', fr: 'Portail promoteurs' },
  platform: { en: 'Platform Owner portal', fr: 'Portail propriétaire plateforme' },
};

export const PORTAL_ALLOWED_ROLES: Record<PortalKey, RoleKey[]> = {
  teacher: ['teacher'],
  admin: ['principal', 'vp', 'dm', 'adm', 'secretary', 'accountant'],
  parent: ['parent'],
  sponsor: ['sponsor', 'treasury', 'platform', 'principal'],
  platform: ['platform'],
};

export function normalizePortalKey(raw?: string | null): PortalKey {
  if (raw === 'admin' || raw === 'parent' || raw === 'sponsor' || raw === 'platform' || raw === 'teacher') {
    return raw;
  }
  return 'teacher';
}

export function isRoleAllowedInPortal(role: RoleKey, portal: PortalKey): boolean {
  return PORTAL_ALLOWED_ROLES[portal].includes(role);
}

export function getDefaultPortalForRole(role: RoleKey): PortalKey {
  if (role === 'parent') return 'parent';
  if (role === 'sponsor' || role === 'treasury') return 'sponsor';
  if (role === 'platform') return 'platform';
  if (role === 'teacher') return 'teacher';
  return 'admin';
}

export function getPortalHomePath(role: RoleKey, portal: PortalKey): string {
  if (portal === 'sponsor') return '/app/revenue';
  return getHomePathForRole(role);
}

export function getHomePathForRole(role: RoleKey): string {
  return ROLE_MENUS[role][0]?.path ?? '/app/overview';
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { id: 'd-teacher', label: 'Teacher', role: 'teacher', userId: 'st-01', name: 'Tabe Michael', phone: '+237 6 70 12 34 56', pin: '2468', code: 'SBC-ST-0001', initials: 'TM' },
  { id: 'd-principal', label: 'Principal', role: 'principal', userId: 'st-00', name: 'Dr. Ngassa Paul', phone: '+237 6 77 10 20 30', pin: '482910', code: 'SBC-ST-0000', initials: 'NP' },
  { id: 'd-vp', label: 'Vice Principal', role: 'vp', userId: 'st-02', name: 'Mrs. Ngu Beatrice', phone: '+237 6 71 22 33 44', pin: '519283', code: 'SBC-ST-0002', initials: 'NB' },
  { id: 'd-dm', label: 'Discipline Master', role: 'dm', userId: 'st-03', name: 'Mr. Eko Samuel', phone: '+237 6 72 44 55 66', pin: '637192', code: 'SBC-ST-0003', initials: 'ES' },
  { id: 'd-secretary', label: 'Secretary', role: 'secretary', userId: 'st-04', name: 'Ms. Fon Clarisse', phone: '+237 6 73 55 66 77', pin: '748201', code: 'SBC-ST-0004', initials: 'FC' },
  { id: 'd-accountant', label: 'Accountant', role: 'accountant', userId: 'st-05', name: 'Mr. Bate Richard', phone: '+237 6 74 66 77 88', pin: '859312', code: 'SBC-ST-0005', initials: 'BR' },
  { id: 'd-sponsor', label: 'Sponsor', role: 'sponsor', userId: 'sp-01', name: 'Mme. Amadou Amina', phone: '+237 6 99 11 22 33', pin: '391827', code: 'SBC-SP-0001', initials: 'AA' },
  { id: 'd-treasury', label: 'Treasury President', role: 'treasury', userId: 'sp-02', name: 'Alhaji Bello Usman', phone: '+237 6 99 44 55 66', pin: '492817', code: 'SBC-SP-0002', initials: 'BU' },
  { id: 'd-parent', label: 'Parent', role: 'parent', userId: 'pa-01', name: 'Mme. Lawan Fatima', phone: '+237 6 75 88 99 00', pin: '5739', code: 'SBC-PA-0001', initials: 'LF' },
  { id: 'd-platform', label: 'Platform Owner', role: 'platform', userId: 'pl-01', name: 'Platform Admin', phone: '+237 6 90 00 00 01', pin: '918273', code: 'PLT-0001', initials: 'PA' },
];

export function getDemoAccountsForPortal(portal: PortalKey): DemoAccount[] {
  const allowed = PORTAL_ALLOWED_ROLES[portal];
  return DEMO_ACCOUNTS.filter((acc) => allowed.includes(acc.role)).sort(
    (a, b) => allowed.indexOf(a.role) - allowed.indexOf(b.role)
  );
}
