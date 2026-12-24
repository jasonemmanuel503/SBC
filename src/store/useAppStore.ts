import { create } from 'zustand';
import type {
  AcademicPolicyConfig,
  AppSession,
  LanguageCode,
  PaletteKey,
  RoleKey,
  School,
  SectionKey,
} from '@/types/domain';
import { db } from '@/services/mock/db';
import { queueSyncMutation, saveCachedValue } from '@/lib/offlineDb';
import i18n from '@/i18n';

export const DEFAULT_ACADEMIC_POLICY: AcademicPolicyConfig = {
  gradeELabel: 'Fair',
  cbaLabels: {
    excellent: 'Excellent',
    acquired: 'Acquired',
    nearlyAcquired: 'Nearly acquired',
    notAcquired: 'Not acquired',
  },
  reportPublishRoles: ['principal', 'vp'],
  payRateApprovalScope: 'payroll_only',
  examAbsentDisplay: 'excluded',
  scheduledHoursByLevel: {
    'Form 1': 672,
    'Form 2': 672,
    'Form 3': 672,
    'Form 4': 672,
    'Form 5': 672,
    'Lower Sixth': 672,
    'Upper Sixth': 672,
  },
  annualPromotionThreshold: 10,
  primaryHeader: {
    enDelegation: 'DELEGATION OF BASIC EDUCATION',
    frDelegation: 'DÉLÉGATION DE L’ÉDUCATION DE BASE',
    enSchoolName: 'SAVANNAH BILINGUAL PRIMARY SCHOOL',
    frSchoolName: 'ÉCOLE PRIMAIRE BILINGUE SAVANNAH',
  },
  nurseryHeader: {
    enDelegation: 'DELEGATION OF BASIC EDUCATION (NURSERY)',
    frDelegation: 'DÉLÉGATION DE L’ÉDUCATION DE BASE (MATERNELLE)',
    enSchoolName: 'SAVANNAH BILINGUAL NURSERY SCHOOL',
    frSchoolName: 'ÉCOLE MATERNELLE BILINGUE SAVANNAH',
  },
};

function withDefaultPolicy(school: School): School {
  return {
    ...school,
    policy: school.policy ? { ...DEFAULT_ACADEMIC_POLICY, ...school.policy } : structuredClone(DEFAULT_ACADEMIC_POLICY),
  };
}

interface AppState {
  session: AppSession | null;
  authToken: string | null;
  school: School;
  palette: PaletteKey;
  language: LanguageCode;
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  accountOverlayOpen: boolean;
  welcomeOpen: boolean;
  saveState: 'idle' | 'saving' | 'saved';
  toastMessage: string | null;
  login: (session: AppSession, showWelcome?: boolean, token?: string | null) => void;
  setAuthToken: (token: string | null) => void;
  logout: () => void;
  switchRole: (role: RoleKey) => void;
  setActiveSection: (section: SectionKey) => void;
  setPalette: (palette: PaletteKey) => void;
  setLanguage: (lang: LanguageCode) => void;
  setSchool: (school: School) => void;
  toggleSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setAccountOverlayOpen: (open: boolean) => void;
  setWelcomeOpen: (open: boolean) => void;
  triggerSaveIndicator: () => void;
  showToast: (msg: string) => void;
  clearToast: () => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set) => ({
  session: null,
  authToken: null,
  school: withDefaultPolicy(structuredClone(db.schools[0])),
  palette: db.schools[0].palette,
  language: 'en',
  sidebarCollapsed: false,
  mobileDrawerOpen: false,
  accountOverlayOpen: false,
  welcomeOpen: false,
  saveState: 'saved',
  toastMessage: null,

  login: (session, showWelcome = true, token = null) =>
    set({
      session,
      authToken: token,
      welcomeOpen: showWelcome,
      mobileDrawerOpen: false,
      accountOverlayOpen: false,
    }),

  setAuthToken: (authToken) => set({ authToken }),

  logout: () =>
    set({
      session: null,
      authToken: null,
      welcomeOpen: false,
      mobileDrawerOpen: false,
      accountOverlayOpen: false,
    }),

  switchRole: (role) =>
    set((state) => {
      if (!state.session) return state;
      return {
        session: { ...state.session, activeRole: role },
        accountOverlayOpen: false,
        mobileDrawerOpen: false,
        welcomeOpen: true,
      };
    }),

  setActiveSection: (section) =>
    set((state) => (state.session ? { session: { ...state.session, activeSection: section } } : state)),

  setPalette: (palette) => {
    db.schools[0].palette = palette;
    set((state) => ({ palette, school: { ...state.school, palette } }));
  },

  setLanguage: (language) => {
    void i18n.changeLanguage(language);
    set({ language });
  },

  setSchool: (school) => {
    const normalized = withDefaultPolicy(school);
    db.schools[0] = structuredClone(normalized);
    void saveCachedValue('school_settings', normalized);
    void queueSyncMutation('school', normalized.id, 'upsert', normalized);
    set({ school: normalized, palette: normalized.palette });
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setMobileDrawerOpen: (mobileDrawerOpen) => set({ mobileDrawerOpen }),
  setAccountOverlayOpen: (accountOverlayOpen) => set({ accountOverlayOpen }),
  setWelcomeOpen: (welcomeOpen) => set({ welcomeOpen }),

  triggerSaveIndicator: () => {
    set({ saveState: 'saving' });
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      set({ saveState: 'saved' });
    }, 650);
  },

  showToast: (toastMessage) => {
    set({ toastMessage });
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      set({ toastMessage: null });
    }, 3000);
  },

  clearToast: () => set({ toastMessage: null }),
}));
