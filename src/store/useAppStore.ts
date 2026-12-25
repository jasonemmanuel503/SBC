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
import i18n, {
  persistLanguageChoice,
  resolveInitialLanguage,
  syncDocumentLang,
} from '@/i18n';
import {
  loadAppearancePrefs,
  saveAppearancePrefs,
  SURFACE_THEMES,
  type IconTileId,
  type SurfaceThemeId,
} from '@/lib/themeCatalog';

const savedAppearance = loadAppearancePrefs();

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
  surfaceTheme: SurfaceThemeId;
  iconTile: IconTileId;
  language: LanguageCode;
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  accountOverlayOpen: boolean;
  welcomeOpen: boolean;
  saveState: 'idle' | 'saving' | 'saved';
  toastMessage: string | null;
  routeHistory: string[];
  pushRoute: (path: string) => void;
  popPreviousRoute: (fallbackPath: string) => string;
  login: (session: AppSession, showWelcome?: boolean, token?: string | null) => void;
  setAuthToken: (token: string | null) => void;
  logout: () => void;
  switchRole: (role: RoleKey) => void;
  setActiveSection: (section: SectionKey) => void;
  setPalette: (palette: PaletteKey) => void;
  setSurfaceTheme: (theme: SurfaceThemeId) => void;
  setIconTile: (tile: IconTileId) => void;
  resetAppearance: () => void;
  setLanguage: (lang: LanguageCode) => void;
  syncSystemLanguage: (lang: LanguageCode) => void;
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
  palette: savedAppearance?.palette ?? db.schools[0].palette,
  surfaceTheme: savedAppearance?.surfaceTheme ?? 'light',
  iconTile: savedAppearance?.iconTile ?? 'emerald',
  language: resolveInitialLanguage(),
  sidebarCollapsed: false,
  mobileDrawerOpen: false,
  accountOverlayOpen: false,
  welcomeOpen: false,
  saveState: 'saved',
  toastMessage: null,
  routeHistory: [],

  pushRoute: (path) =>
    set((state) => {
      const current = state.routeHistory;
      if (current[current.length - 1] === path) return state;
      const next = [...current, path];
      if (next.length > 40) next.splice(0, next.length - 40);
      return { routeHistory: next };
    }),

  popPreviousRoute: (fallbackPath) => {
    let target = fallbackPath;
    set((state) => {
      const copy = [...state.routeHistory];
      // Drop current route from the top
      copy.pop();
      // Skip auth/public routes so Back never accidentally kicks a signed-in user out
      while (copy.length > 0) {
        const candidate = copy[copy.length - 1];
        if (
          candidate === '/' ||
          candidate.startsWith('/login') ||
          candidate.startsWith('/activate') ||
          candidate.startsWith('/sections')
        ) {
          copy.pop();
          continue;
        }
        target = candidate;
        return { routeHistory: copy };
      }
      target = fallbackPath;
      return { routeHistory: [fallbackPath] };
    });
    return target;
  },

  login: (session, showWelcome = true, token = null) =>
    set({
      session,
      authToken: token,
      welcomeOpen: showWelcome,
      mobileDrawerOpen: false,
      accountOverlayOpen: false,
      routeHistory: [],
    }),

  setAuthToken: (authToken) => set({ authToken }),

  logout: () =>
    set({
      session: null,
      authToken: null,
      welcomeOpen: false,
      mobileDrawerOpen: false,
      accountOverlayOpen: false,
      routeHistory: [],
    }),

  switchRole: (role) =>
    set((state) => {
      if (!state.session || !state.session.roles.includes(role)) return state;
      return {
        session: { ...state.session, activeRole: role },
        accountOverlayOpen: false,
        mobileDrawerOpen: false,
        welcomeOpen: true,
        routeHistory: [],
      };
    }),

  setActiveSection: (section) =>
    set((state) => (state.session ? { session: { ...state.session, activeSection: section } } : state)),

  setPalette: (palette) => {
    db.schools[0].palette = palette;
    set((state) => {
      const nextSurface: SurfaceThemeId = 'light';
      saveAppearancePrefs({ surfaceTheme: nextSurface, iconTile: state.iconTile, palette });
      return { palette, surfaceTheme: nextSurface, school: { ...state.school, palette } };
    });
  },

  setSurfaceTheme: (surfaceTheme) =>
    set((state) => {
      const nextTile = SURFACE_THEMES[surfaceTheme].defaultTile;
      saveAppearancePrefs({ surfaceTheme, iconTile: nextTile, palette: state.palette });
      return { surfaceTheme, iconTile: nextTile };
    }),

  setIconTile: (iconTile) =>
    set((state) => {
      saveAppearancePrefs({ surfaceTheme: state.surfaceTheme, iconTile, palette: state.palette });
      return { iconTile };
    }),

  resetAppearance: () => {
    const defaultPalette = db.schools[0].palette || 'emerald';
    saveAppearancePrefs({ surfaceTheme: 'light', iconTile: 'emerald', palette: defaultPalette });
    set({ surfaceTheme: 'light', iconTile: 'emerald', palette: defaultPalette });
  },

  setLanguage: (language) => {
    persistLanguageChoice(language);
    void i18n.changeLanguage(language);
    set({ language });
  },

  syncSystemLanguage: (language) => {
    syncDocumentLang(language);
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
