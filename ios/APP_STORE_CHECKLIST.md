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
- [x] Published to Pages (`main` @ `0f52901`)
- [ ] Open in a private window once to confirm (no auth wall)
- [ ] ASC Privacy Policy URL: **`https://mikerudine.github.io/kyiv-slots/privacy/`**

---

## 2. Apple account & identifiers

- [x] Active [Apple Developer Program](https://developer.apple.com/programs/) ($99/yr)
- [x] App ID registered: `com.mikerudine.onedayinkyiv` (Certificates, Identifiers & Profiles)
- [x] [App Store Connect](https://appstoreconnect.apple.com) access works

---

## 3. App Store Connect — create app

- [x] My Apps → **+** → New App
- [x] Platforms: iOS
- [x] Name: **One Day in Kyiv**
- [x] Primary language: Ukrainian or English
- [x] Bundle ID: `com.mikerudine.onedayinkyiv`
- [x] SKU: e.g. `onedayinkyiv`
- [x] User Access: Full Access

---

## 4. Store listing metadata

Где: [App Store Connect](https://appstoreconnect.apple.com) → **One Day in Kyiv** → вкладка **App Store** → версия **1.0 Prepare for Submission** (или текущая).  
Черновики для копипаста — в конце файла, § «Drafts for §4».

### Порядок заполнения

- [ ] **Privacy Policy URL** → `https://mikerudine.github.io/kyiv-slots/privacy/`
- [ ] **Support URL** → `https://mikerudine.github.io/kyiv-slots/privacy/` (или Issues / свой контакт)
- [ ] Marketing URL — пропустить (optional)
- [ ] Category: Primary **Games**, Secondary **Casual** (или Puzzle)
- [ ] Subtitle (≤30 chars) — вставить из Drafts
- [ ] Description UA и/или EN — вставить из Drafts
- [ ] Keywords — вставить из Drafts (без пробелов после запятых, ≤100 символов)
- [ ] Copyright: `2026 Mike Rudine` (или твоё юр. имя)
- [ ] Age Rating → Start → отвечать честно; для нас обычно без насилия/азартных денег/чата
- [ ] App Privacy → **Get Started** → **Data Not Collected**
- [ ] Screenshots (см. ниже)
- [ ] App Review Information: email + телефон
- [ ] Review Notes — вставить из Drafts
- [ ] Сохранить (Save) — билд ещё не обязателен для сохранения текстов

### Screenshots — что сделать руками

Нужен минимум набор для **iPhone 6.7"** (iPhone 15 Pro Max / 16 Plus класс). Обычно 3–5 кадров.

1. Запусти апп на симуляторе или телефоне (после §5) **или** открой live web в Safari с размером под скрин.
2. Сними:
   - меню со всеми плитками игр
   - 2–3 яркие игры (dogwalk / commute / tetris / merge — на вкус)
3. В ASC перетащи PNG/JPEG в слоты **6.7" Display**.
4. Если ASC просит ещё размеры — Scale / Export из тех же кадров или сделай доп. скрины.

Быстрый путь без устройства: Safari → https://mikerudine.github.io/kyiv-slots/menu/ → Responsive Design Mode под 1290×2796 → скриншоты.

---

## Drafts for §4 (copy-paste)

### Subtitle

**UA (≤30):** `Міні-ігри про Київ`  
**EN (≤30):** `Kyiv mini-games`

### Description — UA

```
Один день у Києві — набір коротких міні-ігор про повсякденне життя міста: відключення світла, тривоги, дорога через місто, прогулянка з собакою та дрібні домашні квести.

Обери гру в меню:
• Прогулянка — крути «бандит» і гуляй двором
• Самокат — їдь крізь блекаути
• Стирка, посудомийка, кості світла
• Дорога на Осокорки до комендантської
• Карта тривог, сапер графіка, тетріс відключень, злиття кіловат

Українська / English. Музика й ефекти вимикаються окремо. Після першого онлайн-запуску багато контенту працює офлайн.

Донат на підтримку ЗСУ відкривається в Safari — це зовнішнє посилання, не внутрішня покупка.
```

### Description — EN

```
One Day in Kyiv is a pack of short mini-games about everyday life in the city: power cuts, air alerts, getting across town, walking the dog, and small household quests.

Pick a game from the menu:
• Dog walk — spin the bandit, then walk the courtyard
• Scooter — ride through blackouts
• Laundry, dishwasher, power dice
• Road to Osokorky before curfew
• Alert map, schedule minesweeper, outage Tetris, kilowatt merge

Ukrainian / English. Music and SFX mute separately. After the first online launch, much of the content works offline.

The AFU support button opens in Safari — an external link, not an in-app purchase.
```

### Keywords (EN locale, ≤100 chars)

```
kyiv,ukraine,minigame,casual,puzzle,blackout,tetris,minesweeper,scooter,offline
```

### Keywords (UA locale, якщо окремо)

```
київ,україна,мінігра,казуал,головоломка,блекаут,тетріс,сапер,самокат,офлайн
```

### Review Notes

```
One Day in Kyiv loads mini-game content from GitHub Pages (https://mikerudine.github.io/kyiv-slots/) and keeps an on-device offline cache after the first online launch.

There are no accounts, ads, analytics, or In-App Purchases.

The “Support the AFU” / “Підтримати ЗСУ” button opens an external charity donation page in the system Safari app (not SFSafariViewController / not IAP).

Privacy Policy: https://mikerudine.github.io/kyiv-slots/privacy/

No login required to review. Start at the menu, tap any game tile.
```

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

### B. GitHub Actions → TestFlight (manual only)

Workflow: [`.github/workflows/ios-testflight.yml`](../.github/workflows/ios-testflight.yml)

Pushes to `main` do not start this workflow. Use it only if a local archive is unavailable.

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
| Native shell, icon, PrivacyInfo, bundle id, permissions | **Yes** — new local archive |

---

## Quick links

| What | URL / path |
| --- | --- |
| Live menu | https://mikerudine.github.io/kyiv-slots/menu/ |
| Live manifest | https://mikerudine.github.io/kyiv-slots/cache-manifest.json |
| Privacy Policy | https://mikerudine.github.io/kyiv-slots/privacy/ |
| ASC | https://appstoreconnect.apple.com |
| iOS README | [README.md](README.md) |
