// Zero-crash web/Android bridge for Capacitor packaging (Phase 7.3).
// Works cleanly in browsers without requiring @capacitor/core installed in the web bundle.

import { resizeImageUnder1Mb } from '@/lib/imageUpload';

const BIOMETRIC_PREF_KEY = 'sbc_biometric_unlock_enabled';

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
    Plugins?: {
      App?: {
        addListener?: (event: string, cb: (info: { canGoBack?: boolean }) => void) => { remove?: () => void };
        exitApp?: () => void;
      };
      StatusBar?: {
        setBackgroundColor?: (opts: { color: string }) => Promise<void>;
        setStyle?: (opts: { style: 'DARK' | 'LIGHT' }) => Promise<void>;
      };
    };
  };
}

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as CapacitorWindow;
  return Boolean(w.Capacitor?.isNativePlatform?.() && w.Capacitor?.getPlatform?.() === 'android');
}

/** Handles Android hardware back button: navigates SPA history before exiting the app. */
export function attachAndroidBackButton(onNavigateBack: () => boolean): () => void {
  if (typeof window === 'undefined') return () => {};
  const w = window as CapacitorWindow;
  const appPlugin = w.Capacitor?.Plugins?.App;
  if (!appPlugin?.addListener) return () => {};

  const sub = appPlugin.addListener('backButton', ({ canGoBack }) => {
    const handled = onNavigateBack();
    if (!handled) {
      if (canGoBack || window.history.length > 1) {
        window.history.back();
      } else {
        appPlugin.exitApp?.();
      }
    }
  });

  return () => {
    sub?.remove?.();
  };
}

/** Syncs Android StatusBar background with the active school primary color. */
export async function syncNativeStatusBar(hexColor: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const w = window as CapacitorWindow;
  const sb = w.Capacitor?.Plugins?.StatusBar;
  if (!sb) return;
  try {
    await sb.setBackgroundColor?.({ color: hexColor });
    await sb.setStyle?.({ style: 'DARK' });
  } catch {
    // ignore on unsupported devices
  }
}

/** Opens native/browser image picker and compresses photo for low-bandwidth uploads. */
export async function pickAndCompressImage(maxWidth = 1024): Promise<{ file: File; previewUrl: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp';
    input.onchange = async () => {
      const selected = input.files?.[0];
      if (!selected) {
        resolve(null);
        return;
      }
      try {
        const blob = await resizeImageUnder1Mb(selected, maxWidth);
        const compressed = new File([blob], selected.name, { type: blob.type || selected.type });
        const previewUrl = URL.createObjectURL(compressed);
        resolve({ file: compressed, previewUrl });
      } catch {
        resolve({ file: selected, previewUrl: URL.createObjectURL(selected) });
      }
    };
    input.click();
  });
}

/** Checks whether returning-user biometric unlock is available on this device. */
export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    if (window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
  } catch {
    // ignore
  }
  return false;
}

export function getBiometricEnabled(): boolean {
  try {
    return localStorage.getItem(BIOMETRIC_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

export function setBiometricEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(BIOMETRIC_PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}
