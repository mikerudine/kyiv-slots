# App Store checklist — One Day in Kyiv

Bundle ID: `com.mikerudine.onedayinkyiv`  
Shell: `ios/OneDayInKyiv.xcodeproj`  
Live content: `https://mikerudine.github.io/kyiv-slots/`

**Privacy Policy on GitHub Pages — yes, it works.** Apple only needs a public HTTPS page (no login). Example: `https://mikerudine.github.io/kyiv-slots/privacy/` or a root `privacy.html`. Keep it online for as long as the app is on the Store.

Mark items `[x]` as you go.

---

## 0. Content ready (Pages)

- [ ] Latest games / audio / i18n fixes are on `main` (or whatever Pages deploys from)
- [ ] Root [`cache-manifest.json`](../cache-manifest.json) is current (now **v30**)
- [ ] Bundled copy matches: [`OneDayInKyiv/Resources/cache-manifest.json`](OneDayInKyiv/Resources/cache-manifest.json)
- [ ] Smoke-test live site: [menu](https://mikerudine.github.io/kyiv-slots/menu/) opens, 2–3 games play, mute works
- [ ] No Goatcounter / third-party analytics on shipped HTML

---

## 1. Privacy Policy (GitHub Pages)

- [x] Policy page: [`kyiv-slots/privacy/index.html`](../privacy/index.html) (UA/EN)
- [x] States: **no account**, **no tracking**, **no analytics**, donate → external Safari; offline cache on-device
- [ ] Publish to Pages and open in a private window (no auth wall)
- [ ] ASC Privacy Policy URL: **`https://mikerudine.github.io/kyiv-slots/privacy/`**

---

## 2. Apple account & identifiers

- [ ] Active [Apple Developer Program](https://developer.apple.com/programs/) ($99/yr)
- [ ] App ID registered: `com.mikerudine.onedayinkyiv` (Certificates, Identifiers & Profiles)
- [ ] [App Store Connect](https://appstoreconnect.apple.com) access works

---

## 3. App Store Connect — create app

- [ ] My Apps → **+** → New App
- [ ] Platforms: iOS
- [ ] Name: **One Day in Kyiv**
- [ ] Primary language: Ukrainian or English
- [ ] Bundle ID: `com.mikerudine.onedayinkyiv`
- [ ] SKU: e.g. `onedayinkyiv`
- [ ] User Access: Full Access

---

## 4. Store listing metadata

- [ ] Subtitle (optional, ≤30 chars)
- [ ] Description (UA and/or EN) — mini-game collection about daily life in Kyiv
- [ ] Keywords
- [ ] Category: Games → Casual / Puzzle (pick primary + secondary)
- [ ] Support URL (can be the same Pages site or a GitHub Issues/Pages contact page)
- [ ] Marketing URL (optional)
- [ ] **Privacy Policy URL** → Pages URL from §1
- [ ] Age rating questionnaire completed
- [ ] App Privacy (“nutrition label”): **Data Not Collected** (unless you add analytics later)
- [ ] Copyright string
- [ ] Screenshots:
  - [ ] iPhone 6.7" (required set)
  - [ ] Additional sizes Apple asks for your target devices
- [ ] App Review Information: contact email + phone
- [ ] Review Notes: charity/donate link opens **system Safari** (not IAP); content loads from GitHub Pages with on-device offline cache

---

## 5. Xcode signing (local)

- [ ] Open `ios/OneDayInKyiv.xcodeproj` (Xcode 15+)
- [ ] Target **OneDayInKyiv** → Signing & Capabilities → select **Team**
- [ ] Bundle Identifier stays `com.mikerudine.onedayinkyiv`
- [ ] Automatically manage signing = On
- [ ] Run on a physical iPhone once **online** (⌘R) — verify menu, games, mute, donate → Safari
- [ ] Airplane Mode still opens cached games after that first online launch

---

## 6. Upload build

Pick one path.

### A. Xcode Archive (first release — recommended)

- [ ] Scheme **OneDayInKyiv** → destination **Any iOS Device (arm64)**
- [ ] Version / build: Marketing `1.0.0` (or bump); Build number unique (ASC rejects duplicates)
- [ ] **Product → Archive**
- [ ] Organizer → **Distribute App** → App Store Connect → Upload
- [ ] Wait until build is **Ready to Submit** in TestFlight / App Store (processing 5–30+ min)

### B. GitHub Actions → TestFlight

Workflow: [`.github/workflows/ios-testflight.yml`](../.github/workflows/ios-testflight.yml)

- [ ] Repo secrets set:
  - [ ] `APP_STORE_CONNECT_KEY_ID`
  - [ ] `APP_STORE_CONNECT_ISSUER_ID`
  - [ ] `APP_STORE_CONNECT_API_KEY` (full `.p8` PEM)
  - [ ] `APP_STORE_CONNECT_TEAM_ID`
- [ ] Actions → **iOS TestFlight** → Run workflow
- [ ] Build appears in TestFlight

---

## 7. TestFlight QA

- [ ] Install via TestFlight on a real device
- [ ] First launch online → games load
- [ ] Mute / SFX persist across games
- [ ] Offline / Airplane after one online session
- [ ] Donate → opens Safari (not in-webview browser)
- [ ] Hard minesweeper scrolls; dice hold-to-roll feels right
- [ ] No analytics network calls to goatcounter / similar
- [ ] (Optional) External TestFlight group + Beta App Review

---

## 8. Submit for App Review

- [ ] App Store tab → version **1.0.0** (or current)
- [ ] Select the processed build
- [ ] Export compliance: encryption **No** / exempt (project has `ITSAppUsesNonExemptEncryption = false`)
- [ ] Content rights / advertising ID answers truthful (no ATT / no ads today)
- [ ] **Add for Review** → **Submit to App Review**
- [ ] Watch Resolution Center for questions (typical 24–48h)

---

## 9. After approval

- [ ] Release manually or automatic (your choice in ASC)
- [ ] Spot-check Store listing + install from App Store
- [ ] Keep Privacy Policy URL alive on Pages forever

### Later updates

| Change | New App Store build? |
| --- | --- |
| Games, copy, audio, `cache-manifest.json` on Pages | **No** — publish Pages; app refreshes online |
| Native shell, icon, PrivacyInfo, bundle id, permissions | **Yes** — new archive / workflow |

---

## Quick links

| What | URL / path |
| --- | --- |
| Live menu | https://mikerudine.github.io/kyiv-slots/menu/ |
| Live manifest | https://mikerudine.github.io/kyiv-slots/cache-manifest.json |
| Privacy Policy | https://mikerudine.github.io/kyiv-slots/privacy/ |
| ASC | https://appstoreconnect.apple.com |
| iOS README | [README.md](README.md) |
