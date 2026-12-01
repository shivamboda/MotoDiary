# Moto Diary

A motorcycle logbook for Android: fuel and mileage, rides, service and accessory costs, a photo gallery, and maintenance reminders. Everything stays on the phone (no account, no ads), with a full backup/restore to move between phones.

*Formerly called SpeedTrack. The on-device database name and the backup file ID keep the old name on purpose, so old backups still restore. From version 2.1 the Android app ID is `com.shivamboda.motodiary` (the v2.0 APK used `com.speedtrack.app`; to move over, back up in the old app, install the new one, and restore).*

Privacy policy: [PRIVACY.md](PRIVACY.md)

## Features
- **Fuel log** with mileage worked out automatically, a mileage trend chart, and **receipt scanning** (offline OCR that crops to the receipt, handles sideways photos, and cross-checks amount = price × litres)
- **PDF import** of e-receipts and fuel / card / bank statements from any station
- **Expenses** (accessories and service), **rides**, and a **gallery**
- **Reminders**: chain lube (by distance) and monthly key switch
- **Backup & restore** of everything, including photos
- Light / dark / system theme

## Project layout
| Folder | What it is |
|---|---|
| `web/` | **The app**: React + TypeScript + Vite + Dexie (IndexedDB), packaged for Android with Capacitor (`web/android`) |
| `app/` | Separate, experimental Jetpack Compose project (not the shipped app) |

## Build
From `web/`:

```powershell
npm install
npm test            # receipt + statement parser tests
npm run dev         # run in the browser
```

Android APK: see [BUILD_INSTRUCTIONS.md](BUILD_INSTRUCTIONS.md). `npm run build` also copies the bundled OCR engine and English language data into `web/public/tesseract`.

Icons are generated from `web/assets/logo/` with `node assets/logo/build-icons.cjs` and `node assets/logo/build-notification-icons.cjs`, then `npx capacitor-assets generate --android`.
