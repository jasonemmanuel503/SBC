import type { CapacitorConfig } from './capacitor-types';

// Ready for Capacitor Android packaging (Phase 7):
// npm install -D @capacitor/cli && npm install @capacitor/core @capacitor/android
// npx cap add android && npm run build && npx cap sync android && npx cap open android
const config: CapacitorConfig = {
  appId: 'cm.savannah.school',
  appName: 'Savannah School',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    backgroundColor: '#064e3b',
  },
};

export default config;
