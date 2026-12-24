import { create } from 'zustand';
import type { AppSession, LanguageCode, PaletteKey, RoleKey, School, SectionKey } from '@/types/domain';
import { db } from '@/services/mock/db';
import i18n from '@/i18n';

interface AppState {
  session: AppSession | null;
  school: School;
  palette: PaletteKey;
  language: LanguageCode;
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  accountOverlayOpen: boolean;
  welcomeOpen: boolean;
  saveState: 'idle' | 'saving' | 'saved';
  toastMessage: string | null;
  login: (session: AppSession, showWelcome?: boolean) => void;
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
  school: structuredClone(db.schools[0]),
  palette: db.schools[0].palette,
  language: 'en',
  sidebarCollapsed: false,
  mobileDrawerOpen: false,
  accountOverlayOpen: false,
  welcomeOpen: false,
  saveState: 'saved',
  toastMessage: null,

  login: (session, showWelcome = true) =>
    set({
      session,
      welcomeOpen: showWelcome,
      mobileDrawerOpen: false,
      accountOverlayOpen: false,
    }),

  logout: () =>
    set({
      session: null,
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

  setSchool: (school) => set({ school, palette: school.palette }),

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
    }, 2800);
  },

  clearToast: () => set({ toastMessage: null }),
}));
