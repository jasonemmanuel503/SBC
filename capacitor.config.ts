// Ready for Capacitor Android packaging (Phase 7):
// npm install -D @capacitor/cli @capacitor/assets && npm install @capacitor/core @capacitor/android @capacitor/splash-screen @capacitor/status-bar @capacitor/app
// npx cap add android && npm run build && npx cap sync android && npx cap open android

const config = {
  appId: 'cm.savannah.school',
  appName: 'Savannah School',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    backgroundColor: '#064e3b',
    buildOptions: {
      keystorePath: 'android/upload-keystore.jks',
      keystoreAlias: 'savannah-upload',
      releaseType: 'AAB',
    },
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1800,
      launchAutoHide: true,
      backgroundColor: '#064e3b',
      androidSplashResourceName: 'splash',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: '#065f46',
      style: 'DARK',
    },
    Keyboard: {
      resize: 'body',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
