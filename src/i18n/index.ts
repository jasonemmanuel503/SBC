import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { LanguageCode } from '@/types/domain';
import { en } from '@/i18n/en';
import { fr } from '@/i18n/fr';

export const LANGUAGE_STORAGE_KEY = 'sbc:ui_language_override';

function normalizeSupportedLanguage(raw: string | null | undefined): LanguageCode | null {
  if (!raw) return null;
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith('fr')) return 'fr';
  if (lower.startsWith('en')) return 'en';
  return null;
}

export function detectDeviceLanguage(): LanguageCode {
  if (typeof navigator === 'undefined') return 'en';
  const candidates = Array.isArray(navigator.languages) && navigator.languages.length > 0
    ? navigator.languages
    : [navigator.language];
  for (const tag of candidates) {
    const match = normalizeSupportedLanguage(tag);
    if (match) return match;
  }
  return 'en';
}

export function getSavedLanguageOverride(): LanguageCode | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeSupportedLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function resolveInitialLanguage(): LanguageCode {
  return getSavedLanguageOverride() ?? detectDeviceLanguage();
}

export function syncDocumentLang(lang: LanguageCode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
}

export function persistLanguageChoice(lang: LanguageCode): void {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }
  syncDocumentLang(lang);
}

const initialLanguage = resolveInitialLanguage();
syncDocumentLang(initialLanguage);

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
  },
  lng: initialLanguage,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
