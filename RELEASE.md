# Release and Store Publishing

This project uses Electron + electron-builder.

## 1) One-time setup

- Replace `build.appId` in `package.json` with your real identifier.
- If you use GitHub Releases, ensure the repository is hosted on GitHub.
- For code signing, configure certificates and secrets in CI.

Recommended CI secrets:

- `CSC_LINK`: Base64 or URL to your code-signing certificate.
- `CSC_KEY_PASSWORD`: Certificate password.
- `APPLE_ID`: Apple developer account (for notarization).
- `APPLE_APP_SPECIFIC_PASSWORD`: App-specific password.
- `APPLE_TEAM_ID`: Apple team ID.

## 2) Automated release flow (already configured)

- Create a version/tag:

  ```bash
  chmod +x scripts/release-tag.sh
  ./scripts/release-tag.sh 1.0.0
  git push origin HEAD --tags
  ```

- The workflow `.github/workflows/release.yml` runs automatically on tag push:
  - macOS build (`dmg`, `zip`)
  - Windows build (`nsis`)
  - Publish artifacts to GitHub Release

## 3) Local manual build

- macOS: `npm run dist:mac`
- Windows: `npm run dist:win`
- All: `npm run dist`

## 4) Store publishing

### Mac App Store

Mac App Store requires a dedicated MAS build target, sandbox entitlements, and App Store Connect submission.

High-level steps:

1. Add `mas` target and entitlements in electron-builder config.
2. Build signed `.pkg` for MAS.
3. Upload with Transporter or `xcrun altool`/`notarytool`-based flow.
4. Submit in App Store Connect.

### Microsoft Store

Microsoft Store requires MSIX package and Partner Center submission.

High-level steps:

1. Add `appx`/`msix` target in electron-builder config.
2. Sign package with trusted certificate.
3. Upload in Partner Center or automate using Store submission API.

Because store credentials and compliance checks are strict, most teams automate build/signing in CI, then keep final submission/review steps in store consoles.
