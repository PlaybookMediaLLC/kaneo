# Mobile Release Runbook (iOS & Android)

This fork ships the mobile app from `apps/mobile` using a **zero-conflict seam architecture** so nightly syncs from `usekaneo/kaneo:main` merge cleanly without breaking fork branding, store identifiers, or release pipelines.

## 1. Upstream-Safe Ownership Model

- **Never edit** `apps/mobile/app.json`, `apps/mobile/assets/*`, `apps/mobile/src/lib/purchases.ts`, or `apps/docs/core/functional/mobile-app.mdx`.
- All fork-owned store identifiers, display name, slug, URL scheme, version numbers, and store URLs live in `branding/config.json` under `"mobile"`.
- `apps/mobile/app.config.js` dynamically applies `branding/config.json#mobile`, enforces `assertReleaseBrand()` and `assertMobileReleaseBrand()` on production/EAS builds, materializes approved native icons/splash screens via `scripts/branding/native-assets.mjs`, and attaches the fork-owned `apps/mobile/plugins/with-fork-mobile.js` plugin (which strips transitive `com.android.vending.BILLING` permissions so Google Play never flags IAP).
- All fork-owned mobile code lives under `apps/mobile/src/quills/` (with a 1-line re-export in `apps/mobile/src/components/brand.tsx`).
- All fork-owned paths and minimal upstream seams are registered in `scripts/quills-port/seams.json` and enforced by `node scripts/quills-port/check-upstream.mjs`.

## 2. Rebranding Cutover (e.g. Quills → Albus)

> **Important:** iOS `bundleIdentifier` and Android `applicationId` (`package`) are **permanent** once registered in App Store Connect and Google Play Console. Lock the final brand before creating store listings.

To switch mobile branding (for example when PR #352 `feat/albus-rebrand` lands), update only `branding/config.json#mobile`:

```json
"mobile": {
  "displayName": "Albus",
  "slug": "albus",
  "scheme": "albus",
  "iosBundleIdentifier": "app.usealbus.mobile",
  "androidPackage": "app.usealbus.mobile",
  "version": "1.0.0",
  "iosBuildNumber": "1",
  "androidVersionCode": 1,
  "easProjectId": "<your-eas-uuid>",
  "playStoreUrl": null
}
```

Then run:

```bash
pnpm branding:test
pnpm branding:check
pnpm branding:release
node scripts/mobile/verify-release-config.mjs --self-test
```

## 3. GitHub Actions Environments & Secrets

Create two protected environments in GitHub (**Settings → Environments**), each with **Deployment branches and tags** restricted strictly to `main`:

### `mobile-android-release`
| Secret | Purpose |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64-encoded Play upload keystore (`.keystore` / `.jks`). Keep an offline backup. |
| `ANDROID_KEYSTORE_PASSWORD` | Keystore password. |
| `ANDROID_KEY_ALIAS` | Upload key alias. |
| `ANDROID_KEY_PASSWORD` | Upload key password. |
| `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | Google Cloud service account JSON granted **Release Manager** on this app in Play Console. |

Generate a first upload keystore:

```bash
keytool -genkeypair -v -keystore mobile-upload.keystore -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 mobile-upload.keystore
```

### `mobile-ios-release`
| Secret | Backend | Purpose |
|---|---|---|
| `EXPO_TOKEN` | `eas` (default) | Expo access token for `eas build` and `eas submit` to TestFlight. |
| `IOS_DISTRIBUTION_CERT_BASE64` | `macos-runner` | Base64-encoded Apple Distribution `.p12` certificate. |
| `IOS_DISTRIBUTION_CERT_PASSWORD` | `macos-runner` | `.p12` export password. |
| `IOS_PROVISIONING_PROFILE_BASE64` | `macos-runner` | Base64-encoded App Store provisioning profile matching `iosBundleIdentifier`. |
| `APPLE_TEAM_ID` | `macos-runner` | 10-character Apple Developer Team ID. |
| `APPLE_API_KEY` | `macos-runner` | App Store Connect API Key ID (App Manager / Developer role). |
| `APPLE_API_ISSUER` | `macos-runner` | App Store Connect API Issuer UUID. |
| `APPLE_API_PRIVATE_KEY` | `macos-runner` | Contents of `AuthKey_<KEY>.p8`. |

**Never** set `EXPO_PUBLIC_REVENUECAT_IOS_KEY` or `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` in any fork environment — release gates fail closed if either is present.

## 4. Running a Release

1. Bump `mobile.version`, `mobile.iosBuildNumber`, and `mobile.androidVersionCode` in `branding/config.json` (never in `apps/mobile/app.json`).
2. Merge via PR into `staging`, then promote `staging` → `main` (which runs the `android-aab-dry-run` validation job automatically).
3. From **Actions → Mobile release**, dispatch on `main`:
   - `platform`: `all`, `android`, or `ios`
   - `ios_backend`: `eas` (recommended) or `macos-runner`
   - `submit`: `true` to upload directly to TestFlight and the Google Play Internal Testing track (`draft`).
4. Once both store listings are live, set `branding/config.json#appStoreUrl` and `branding/config.json#mobile.playStoreUrl` so the marketing site and docs publish store download links automatically.

## 5. Manual Physical Device QA Checklist

Verify on **one iOS device (TestFlight)** and **one Android device (Google Play Internal Track)**:

- [ ] App icon (including Android adaptive/monochrome layers), light & dark splash screens, display name, and sign-in logo show only the fork brand (zero Kaneo branding).
- [ ] Default server is the fork cloud (`branding/config.json#clientUrl`); password, email OTP, and **Continue in browser** sign-in succeed and return to the app.
- [ ] Connecting to a self-hosted server skips directly to sign-in with **no paywall / RevenueCat screen**.
- [ ] Opening a board, creating/editing a task, uploading a photo (branded photo permission prompt), and commenting work end-to-end.
- [ ] Background notification check surfaces a local notification with the fork brand title (not "Kaneo").
- [ ] Disposable test account deletion works from **Account → Delete account** (App Store Guideline 5.1.1(v)).
