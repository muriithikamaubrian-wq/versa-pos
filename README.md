# Versa POS

Offline-first point-of-sale app for Android, built with Expo. All data lives
in a local SQLite database on the device — no backend, no sync. Stock can be
exported to Excel and handed to the PC admin app separately.

## Features in this build

- **Checkout** — multiple sale tabs at once (serve two customers without
  losing either order), search or scan a barcode/QR code to add items,
  adjust quantities, and on charge pick how it was paid: **Cash Sale**,
  **Mobile Money**, or **Debt** (debt sales require picking a customer and
  add straight to their owed balance).
- **Inventory** — categories are now user-defined (tap the `+` chip to add
  one; they automatically show up in Reports too), search, add product
  manually or by scanning an unrecognized barcode, tap any product to see
  its remaining stock and add more (logged with date/quantity in that
  product's stock history), import/export stock as `.xlsx`, and a
  **Backup All Data** / **Restore Backup** pair that saves/restores every
  table as a JSON file — the "don't lose everything" safety net.
- **Reports** — a stacked sales bar chart by Daily/Weekly/Monthly/Yearly
  period, color-coded by payment type (cash/mobile money/debt); a pie
  chart of transactions by payment type; a category sales pie chart; and
  an editable order list so you can adjust quantities for returns or
  added items.
- **Customers** — track deposits and amounts owed (hire purchase / debt),
  full transaction history, and an **Add Transaction** button on each
  customer to record a new deposit, debt, or payment at any time (not
  just when the customer is first created).
- **Notifications** — bell icon shows a live count of low-stock products
  and customers with outstanding debts.

## Branding

App icon, adaptive icon, and splash screen are in `assets/` (`icon.png`,
`adaptive-icon.png`, `splash.png`), wired up in `app.json`. This is the
checkmark-style "V" mark (coffee brown + forest green strokes, lime
accent dot) on the same sage-to-cream gradient used throughout the app,
so the icon now matches the in-app theme. The vector source is
`assets/icon-mark-source.svg` if you want to touch it up in a real
vector editor — the PNGs were rasterized with matplotlib since no SVG
renderer was available in the build environment, so re-exporting from
the SVG in Figma/Inkscape later will give cleaner edges than these
matplotlib renders.

## Setup

```bash
npm install
npx expo install --fix
```

The second command is important — it re-checks every Expo/React Native
package against whatever the current Expo SDK actually requires and
corrects versions automatically. Package versions drift fast in this
ecosystem, so always run this after `npm install` rather than trusting
pinned numbers to still be current.

## Running in Expo Go

1. Install the **Expo Go** app on your Android phone (Play Store).
2. On your PC, from the project folder:
   ```bash
   npx expo start
   ```
3. A QR code appears in the terminal (and at `localhost:8081` in a browser).
4. Open Expo Go on your phone and scan the QR code (Android: use the
   in-app scanner; if that doesn't launch it, scan with your regular
   camera app — it'll offer to open in Expo Go).
5. The app bundles and loads on your phone. First load takes a bit
   longer while Metro bundles everything; subsequent reloads are fast.

**Important:** Expo Go only supports whatever the *current* Expo SDK
version is — it does not support older SDKs. If `npx expo start` warns
about a version mismatch with your installed Expo Go app, update Expo Go
from the Play Store, or run `npx expo install --fix` again to realign
the project.

**Your phone and PC must be on the same WiFi network** for the QR scan
to connect directly. If they're on separate networks (e.g. phone on
mobile data), run `npx expo start --tunnel` instead — slower, but works
across networks.

## Project structure

```
App.js                        Navigation shell + database init
src/
  db/database.js              SQLite schema + all queries
  theme/theme.js               Colors, fonts, formatKsh()
  utils/excel.js               Export/import stock as .xlsx
  screens/
    CheckoutScreen.js
    InventoryScreen.js
    ReportsScreen.js
    CustomersScreen.js
    BarcodeScanScreen.js
  components/
    NotificationBell.js
```

## Notes / next steps

- The category breakdown pie chart on Reports is an approximation right now
  (order_items doesn't yet store category). To make it exact, either store
  `category` directly on `order_items` at checkout time, or join against
  `products.code`/`name` when computing the chart.
- Excel export currently ships stock only (Name, Code, Category, Price,
  Quantity). If the PC admin app should also receive orders/customers, we can
  add extra sheets to the same workbook.
- No login/auth yet — add if multiple staff need separate accountability.
