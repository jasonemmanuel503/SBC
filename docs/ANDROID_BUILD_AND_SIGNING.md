# Capacitor Android Build & Signed AAB Guide

This guide packages the Savannah School Platform (`cm.savannah.school`) into a signed Android App Bundle (`.aab`) ready for Google Play closed testing and production.

## 1. Prerequisites
- Node.js 20+
- Android Studio (latest stable) with Android SDK API **35+** (or Google Play's current required target API level)
- Java JDK 17+ (`keytool` available on `PATH`)

## 2. Install Capacitor & Native Plugins
Run in the project root:

```bash
npm install @capacitor/core @capacitor/android @capacitor/app @capacitor/splash-screen @capacitor/status-bar
npm install -D @capacitor/cli @capacitor/assets
```

## 3. Initialize Android Project & Generate Icons/Splash
```bash
npx cap add android
npx capacitor-assets generate --android
```

Place source assets in `resources/`:
- `resources/icon-only.png` (`1024x1024`, no transparency)
- `resources/icon-foreground.png` (`1024x1024`, safe-zone padded 15%)
- `resources/icon-background.png` (`#064e3b` solid)
- `resources/splash.png` (`2732x2732`, `#064e3b` background with centered SBC emblem)

## 4. Build Web Bundle & Sync to Android
```bash
npm run build
node scripts/verify-bundle-budget.mjs
npx cap sync android
```

## 5. Create Upload Keystore (Keep Secret — NEVER Commit)
```bash
keytool -genkey -v \
  -keystore android/upload-keystore.jks \
  -alias savannah-upload \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Add `android/upload-keystore.jks` and `android/keystore.properties` to `.gitignore`. Store a backup copy of the keystore and passwords in a secure password manager.

## 6. Configure Signing in `android/app/build.gradle`
```gradle
def keystoreProperties = new Properties()
def keystorePropertiesFile = rootProject.file("keystore.properties")
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    compileSdk 35
    defaultConfig {
        applicationId "cm.savannah.school"
        minSdk 23
        targetSdk 35
        versionCode 1
        versionName "1.0.0"
    }
    signingConfigs {
        release {
            storeFile file("../upload-keystore.jks")
            storePassword keystoreProperties["storePassword"]
            keyAlias keystoreProperties["keyAlias"]
            keyPassword keystoreProperties["keyPassword"]
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            shrinkResources true
        }
    }
}
```

## 7. Build Signed Android App Bundle (`.aab`)
```bash
cd android
./gradlew bundleRelease
```

Output bundle: `android/app/build/outputs/bundle/release/app-release.aab`.

## 8. Smoke-Test on a Low-End Android Device
1. Verify cold launch, splash screen hide, and status bar color (`#065f46`).
2. Test Android hardware back button navigates within the app before exiting.
3. Enable Airplane Mode → record marks, attendance, and lesson drafts → close and reopen app → verify drafts persist.
4. Re-enable network → verify `OfflineIndicator` syncs automatically and updates **Last synced**.
5. Test camera/file picker for photo/logo upload (compressed under 1 MB).
