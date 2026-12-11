# Haven — Build Handoff for Claude Code

> **What you're building:** a working, demo-able prototype of **Haven**, a mental-health teleconsultation app for Indonesian university students and young workers. It is a **React Native + Expo** app with a **simple local backend** (REST API + SQLite). It is **not deployed**. Every external integration (payments, OTP, Google login, video, real-time chat) is **simulated**.
>
> **Where the design comes from:** two decks made by the same team (ITB, class K02):
> 1. **`K02_T06_M4_Haven.pdf`** (II3131 Interaksi Manusia Komputer, Milestones 1–4) covers research, personas, user tasks, low-fi to hi-fi screens, and the **design system**. Together with Figma, this is the **UI source of truth**.
> 2. **`K02_T05_Deliv2_Presentasi_Haven.pdf`** (II3120 Layanan Sistem & Teknologi Informasi, Deliverables 1–2) covers service decomposition, service candidates SC-01…SC-13, SoaML service contracts S1–S6, and sequence diagrams. This is the **behavior/business-rule source of truth**.
>
> **Figma (hi-fi):** https://www.figma.com/design/Kc2HLkoteXoZwBK2BgCGtk/Haven---IMK?node-id=655-9
> **The user will connect a Figma MCP server for the frontend work. Figma is the primary visual source.** The design descriptions in §4 and §6 tell you *what each screen must do* and give you a fallback when a frame is unclear or missing. See "Working with Figma MCP" in §0.

---

## Build status: read this first (updated after Phase 6)

> **Phases 0–6 are DONE.** Every screen in the inventory exists: auth, assessment, Beranda, catalog + filters, expert detail, booking, student verification, payment, the session flow (Ruang Konsultasi, waiting room, video call, chat, Sesi Selesai, history), Profil, Pengaturan with its sub-pages, and the `/dev` demo menu. **Next: Phase 7 (acceptance run on a real phone).** Everything below this box describes what exists, how it was built, and the traps already hit, so you do not repeat them. The rest of this document is still the spec.

### What is done

| Phase | State | Notes |
|---|---|---|
| 0 Foundations | ✅ | Expo app, Figma tokens, fonts (Qanelas Soft + Figtree), component library, assets, server skeleton |
| 1 Server core | ✅ | All of §7–§11 is implemented and tested (**102 vitest tests** as of Tes Awal, run `npm test` in `server/`) |
| 2 Auth + assessment | ✅ | L81.1–5, L41.1–5 (incl. animated splashes), route guard, session restore |
| 3 Discover | ✅ | L42 Beranda, L52 Katalog + Filter sheet, L51 Detail Psikolog (About / Appointment / Review) |
| 4 Book and pay | ✅ | L82 Pemesanan, L31 Verifikasi (form, pending, verified state, success sheet), L83.1 Pembayaran, L83.2 Menunggu (QRIS + VA/transfer/e-wallet), L83.3 Berhasil (splash + PDF receipt) |
| 5 Attend | ✅ | L22.1 Ruang Konsultasi (+ cancel / Ganti Jadwal), L22.2 Ruang Tunggu, L22.3 Video Call, L91.1 Pesan, L91.2 Chat Room (+ inactivity sheet), L53.1 Sesi Selesai + ulasan, L53.2 Detail, Riwayat Konsultasi |
| 6 Account + polish | ✅ | L84 Profil (stats, FAQ, helpdesk/report form), L71 Pengaturan (+ Edit Informasi Personal, Ganti Kata Sandi, Notifikasi, Pusat Bantuan, Tentang Haven, Privasi dan Keamanan with Hapus Akun, Aktivitas Akun), all Figma modals, `/dev` menu |
| 7 Acceptance run | ⬜ **next** | The 7 M3 scenarios on a real phone |

**Not verified on a real phone yet.** Everything was checked in a browser (Expo web at a 393×852 viewport) against the Figma frames, plus lint, `tsc`, an Android bundle export and the server tests. Keyboard behavior, safe areas, camera and animation timing still need a device pass (Expo Go).

### Repo map (what actually exists)

```
app/src/app/                      expo-router routes (template convention: routes live in src/app, not app/app)
  _layout.tsx                     fonts, QueryClient, ToastProvider, Stack.Protected route guard
  (auth)/  index login register otp name password        L81.1–5   (index just redirects to /login)
  assessment/  index age occupation concerns done        L41.1–5   (index + done are the animated splashes)
  (tabs)/  index search sessions messages profile        Beranda + Cari are REAL; sessions/messages/profile are placeholders
  experts/[id].tsx                L51 Detail Psikolog
  booking/[expertId].tsx          L82 Pemesanan (params { expertId, slotId?, date? })
  student-verification.tsx        L31 (param from=booking changes the CTA to "Kembali ke Halaman Pemesanan")
  payment/[bookingId]/            index = L83.1, pending?ref= = L83.2, success?ref= = L83.3
  dev/components.tsx              component gallery (demo mode). Not updated with the newest components
app/src/components/               design system (one RN component per Figma component, variants as props)
  Text Button Chip(+ChipGroup, SpecialtyChip) TextField(+SearchField) Toggle Radio Checkbox Card Label Badge
  SegmentedTabs ProgressDashes Toast(+ToastProvider/useToast) DateNavigator/WeekStrip/DateSelector/SlotChip
  BottomNavbar Header Avatar StatTile Accordion BottomSheet Mascot FeatureIcon Backdrop AuthLayouts OtpInput
  SplashScene States(Skeleton/EmptyState/ErrorState) ExpertCards(ExpertCard/ExpertMiniCard/ExpertPhoto/RatingLine)
  RangeSlider Placeholder
app/src/features/                 auth (store, GoogleSignIn sheet), assessment, catalog (filters store + FilterSheet), home, experts, booking (BookingParts: section title, expert/order cards, toggle card, student banner + promo card, price breakdown, payment method card)
app/src/api/                      typed API functions + react-query hooks (auth.ts, me.ts incl. student verification, experts.ts, bookings.ts incl. invoices/polling/receipt)
app/src/lib/                      api.ts (fetch client), format.ts (Rp/dates/WIB), validators.ts, routes.ts, config.ts,
                                  art.ts + ui-icons.ts (GENERATED, see "Assets"), storage.ts (secure-store token)
app/src/theme/                    tokens.ts (Figma variables), typography.ts, gradients.ts
app/scripts/                      gen-art.mjs, gen-icons.mjs (npm run gen:art / gen:icons)
app/assets/                       fonts/ mascot/*.svg icons/ icons/ui/*.svg images/ logos/*.png (payment logos)
server/                           complete. See "Server" below
```

### Run it

```
# server (from server/)   needs a .env: copy .env.example (DATABASE_URL, PORT, DEMO_MODE=1)
npm install && npx prisma generate && npx prisma migrate deploy && npm run db:seed && npm run dev

# app (from app/)
npm install
$env:EXPO_PUBLIC_API_URL="http://<LAN-IP>:3000"; $env:EXPO_PUBLIC_DEMO_MODE="1"; npx expo start -c
```
Demo login: `choso@haven.id` / `haven123`. OTP is always `1234`. A phone cannot reach `localhost`: use the machine's real LAN IP (`ipconfig`, the Wi-Fi adapter). If the app says "Server belum terjangkau", the usual cause is the literal text `<LAN-IP>` or a campus Wi-Fi that isolates devices (use a phone hotspot).

### Server (finished): what you can rely on

- Every endpoint in §9 exists, plus `GET /auth/google/accounts`, `GET /sessions/:id/state` (expert connected? last message times, `unresponsiveAfterSec`), `GET /payments/:ref` (poll) and `/dev/*` (demo mode only: clock, reset, gateway pay/fail, verify student, start a session in 10 min, expert-end, silence expert). Read `server/src/routes/index.ts` and `routes/dev.ts` for the exact shapes; errors are always `{ error: { code, message, fields? } }` with warm Indonesian messages: show `message` as-is.
- Business rules live in `server/src/flows/*` (task services SC-11/12/13) and `services/*`, with BR/SC/FA ids in comments. **Do not re-implement rules in the app**: the app only displays what the server decides (join window, prices, hold expiry, penalties, masking). Use `serverNow` (also the `x-server-now` header) for countdowns, never the device clock.
- Booking → payment: `POST /bookings` (201 | 409 `SLOT_CONFLICT` | 422 with `fields`) → `GET /bookings/:id/payment-summary` → `POST /bookings/:id/invoice {method}` → poll `GET /payments/:invoiceRef` every 3 s → (demo) `POST /dev/gateway/:ref/pay {outcome}` → status `PAID`. Switching method cancels the previous invoice. An expired hold gives `BOOKING_EXPIRED`.
- Cancel/reschedule (BR-18): `POST /bookings/:id/cancel` answers **409 `PENALTY_CONFIRM_REQUIRED`** inside 48 h; show the warning sheet, then resend with `{confirmPenalty:true}`. Reschedule answers 403 `RESCHEDULE_TOO_LATE` inside 48 h.
- Join (`POST /bookings/:id/join`) returns 403 with `code` = `NOT_OWNER | NOT_PAID | TOO_EARLY | ENDED`. Chat sending returns 403 `NOT_JOINED | ENDED`. The simulated expert replies 2–6 s after each client message (the app polls `GET /sessions/:id/messages?after=` every 2 s).
- Student verification is multipart (`POST /me/student-verification`, fields `name`, `university`, `acceptTerms`, file field `proof`, jpg/png/pdf ≤ 10 MB) → `202` PENDING, auto-approved after ~2 s; `GET /me/student-verification` to poll; `POST /dev/me/verify-student` is instant.
- Expert photos and the demo avatar are served from `server/public/` under `/static`; `photoUrl` is a path, use `photoSource()` from `api/experts.ts`.
- The DB is SQLite via Prisma **7.10.1** with `@prisma/adapter-better-sqlite3`. After editing `prisma/schema.prisma` run `npx prisma migrate dev --name <x>` **and then `npx prisma generate`** (Prisma 7 does not generate on migrate). `npm run db:reset` (migrate reset + seed) is destructive: an AI agent is blocked from running it by Prisma's guard, so ask the user to run it. `npm run db:seed` alone wipes and reseeds without that guard.
- Tests use their own `test.db`, a freezable clock (`clock.freeze`) and turn the timer-driven simulators off (`AHLI_ENABLED=0`). Add a test for any server change.

### App conventions you must follow

- **Figma is the visual source of truth.** File key `Kc2HLkoteXoZwBK2BgCGtk` ("Haven - IMK"); the hi-fi page is "Milestone 4 - High Fidelity" (`655:9`). The user pastes screen links; extract `node-id` (`730-2500` → `730:2500`). Workflow that worked: `get_metadata` for structure → `get_screenshot` (download with curl, then Read the image to *look* at it) → `get_design_context` on small sub-nodes for exact text styles, colors, radius, padding. Load the guidance first: read the MCP resource `skill://figma/figma-design-to-code/SKILL.md` and pass `skillNames: "resource:figma-design-to-code"`. Avoid calling `get_design_context` on frames that contain the mascot: it returns ~60 vector pieces. Download Figma image URLs immediately: they expire in 7 days.
- **The Figma file has no variables.** Tokens were read from the "Design System Haven" board (`629:841`) and are in `theme/tokens.ts`. Components use **semantic tokens only**. Figma's names are swapped vs. this handoff: its "Button primary" is the yellow one and "Button secondary" the blue one. The app keeps the handoff naming (`primary` = blue CTA, `secondary` = yellow).
- **Fonts:** Qanelas Soft (Bold/SemiBold) and Qanelas Regular are bundled in `assets/fonts` (they are a commercial font, so keep the repo private or check the license); Figtree comes from `@expo-google-fonts`. Family names live behind tokens in `theme/typography.ts`.
- **Time:** everything shown is WIB (UTC+7). Use `lib/format.ts` (`rupiah`, `shortDateTime`, `relativeSession`, `relativeDate`, `dateChipLabel`); it does not use `Intl`.
- **Loading / empty / error states** are required on every data screen: `Skeleton`, `EmptyState`, `ErrorState` in `components/States.tsx`. Errors show the server's message; network failures become "Koneksi ke server belum tersambung".
- **Toasts:** `useToast().show({ kind, title, body })`.
- **Adding a route that needs sign-in:** list it inside `<Stack.Protected guard={!!token}>` in `src/app/_layout.tsx`. Routes you do *not* list are reachable while signed out.
- **Navigation hrefs:** the generated typed routes name two routes wrongly (`/(tabs)/index`, `/assessment/index`, which are *not* real URLs and render "Unmatched Route"). Use `HOME` and `ASSESSMENT_INTRO` from `lib/routes.ts` (real paths `/` and `/assessment`). Typed routes regenerate when you run `npx expo export` or start the dev server; run one before `tsc` after adding a route file.
- **Expo SDK 58 changes often:** read `app/AGENTS.md`; fetch the versioned docs before using an Expo API. Install packages with `npx expo install <pkg>`.
- **React Compiler lint rules are on and strict** (`npx expo lint` must pass): no `setState` inside `useEffect`, no reading/writing `ref.current` during render. Derive state instead, or key-remount a component (see `FilterSheet`, `experts/[id].tsx`).
- **Do not commit unless the user asks.** The user writes their own commit messages.

### Assets (Figma exports) and the generators

- Figma frames have a solid `#1E1E1E` fill, so **PNG export bakes a black rectangle into mascots and icons**. Export those nodes as **SVG** (`download_assets` with `defaultFormat: "svg"`), save them as `assets/mascot/mascot-<name>.svg` or `assets/icons/feature-<name>.svg`, then run `npm run gen:art`: it strips that background and writes `src/lib/art.ts`. Render with `<Mascot name="…"/>` / `<FeatureIcon name="…"/>`. UI icons (Figma `vuesax`) go in `assets/icons/ui/*.svg` → `npm run gen:icons` → `uiIcons`. Colors are baked into the SVGs, so each state (outline/filled) is a separate file.
- Every `Mascot` instance rewrites the SVG's internal ids (`components/Art.tsx`) because the exports reuse the same ids and collide when several screens are mounted.
- Mascot poses available: `wave, celebrate, happySmall, sad, confused, annoyed, student, peek`. `peek` is Figma "haven-berbinar 2" from L24 (`803:2115`); its frame-level drop shadow (`filter0`) was removed from the export because it rendered as a grey box. `gen:art` now also strips 390×844 page rectangles. Pose-to-screen mapping is in §4.8.
- Expert photos: the design only has a dog placeholder, used for every expert except Nadia (real photo). The detail hero shows the placeholder at its own size. Real photos can replace `server/public/photos/*` and the seed `photoUrl` values.
- Payment logos (QRIS, BCA, GoPay, OVO, DANA) are PNGs in `assets/logos/` with a `paymentLogos` map in `lib/assets.ts`. They have a white background: place them on white cards.
- Blurred background blobs (Figma ellipses with Gaussian blur) are drawn by `components/Backdrop.tsx` as radial gradients, because React Native has no blur filter.

### Midtrans sandbox (added after Phase 6, lecturer feedback on external services; user approved)
- `server/src/services/midtrans.ts` (Core API, Basic auth with the Server Key). Used for QRIS (`qris`), VIRTUAL_ACCOUNT (BCA `bank_transfer`) and EWALLET (`gopay`) when `MIDTRANS_SERVER_KEY` is set; BANK_TRANSFER (manual transfer) and the no-key setup stay on the mock gateway. `Invoice.provider` (`SIM`/`MIDTRANS`) and `Invoice.payUrl` record which gateway owns an invoice.
- Order id = invoice ref; expiry = `invoiceMinutes` via `custom_expiry`. Midtrans expiry runs on real time, not the simulated clock.
- BR-12: Midtrans cannot reach a laptop, so the pending screen's poll (`GET /payments/:ref`) asks `GET /v2/{order_id}/status` and settles through `handlePaymentWebhook` (idempotent). PAID only on `settlement`/`capture` with `fraud_status` accept and a matching amount. `POST /webhooks/midtrans` exists for a tunnel setup; it reads only `order_id` and re-verifies. The notification signature is not checked: with this account's keys `SHA512(order_id+status_code+gross_amount+ServerKey)` did not match (likely the separate Signature Secret Key), and re-verification makes it unnecessary.
- App: the pending screen shows "Bayar di Simulator Midtrans" (copies the QR image link or VA number, opens simulator.sandbox.midtrans.com); GoPay's "Buka Aplikasi" opens the deeplink. The demo "Berhasil/Gagal" buttons only show for mock invoices; `/dev/gateway/:ref/pay` refuses Midtrans invoices (409).
- Tests use a fake Midtrans (`test/midtrans.test.ts`); `vitest.config.ts` blanks the key so tests never call the sandbox. Verified once end to end against the real sandbox (QRIS paid in the simulator -> booking PAID, receipt issued).

### Tes Awal (added after Phase 6, lecturer feedback; user approved)
- **BR-23:** a paid booking cannot be joined until its pre-session test is filled (403 `SCREENING_REQUIRED`), in every mode. Booking and payment are not blocked. One test per booking, with consent.
- Instrument: **SRQ-20** (20 yes/no items, last 30 days, flagged at 6 or more "Ya", as in Riskesdas). Wording verbatim from Prasetio et al., Jurnal Psikologi 49(1), 2022, in `server/src/services/screening.ts`; it uses "Saudara", an intentional exception to the "kamu" voice. PHQ-8 + GAD-7 was used briefly and replaced at the user's request.
- API: `GET /screening`, `POST /bookings/:id/screening {answers[20] (0|1), consent:true}`; bookings and the expert's client profile carry `screening`.
- App: `screening/[bookingId]` (no Figma frame; composed from existing components), entry points on Pembayaran Berhasil and the Ruang Konsultasi card, result in Detail Konsultasi.
- Crisis help (approved by the user): item 17 = "Ya" shows `CrisisHelp` at once and on the result: 119 ext. 8 and healing119.id (Kemenkes). The LSTI deck and report do not describe this feature yet.

### Phase 4 notes (what was built and how)

- **Flow:** Detail → Pemesanan → (sad sheet → L31 → happy sheet → back) → Pembayaran → Menunggu → Berhasil. Backing out of Pembayaran cancels the unpaid booking (free, BR-18) so the slot frees at once instead of waiting for the 15-minute hold. "Kembali ke Beranda" / "Lihat Jadwal" call `router.dismissAll()` and then navigate, so back cannot re-enter the paid flow; the success route also has `gestureEnabled: false`.
- **Booking defaults** are derived, not copied into state: anonymous from `settings.defaultAnonymous` (BR-14), promo from `settings.autoStudentPromo` when verified (BR-21), mode = VIDEO if offered, description prefilled from the assessment note. Turning the promo on while unverified shows the `mascot-sad` sheet; the toggle turns on by itself once `me` comes back VERIFIED. Unsupported modes are disabled radios.
- **Errors:** 409 `SLOT_CONFLICT` → danger toast, slots refetched, selection cleared. 422 `fields` → inline. `PROMO_NOT_ELIGIBLE` → the verify sheet. `BOOKING_EXPIRED` on Pembayaran → "Waktu pembayaran habis" sheet.
- **Menunggu Pembayaran:** the invoice (QR payload / VA number) is handed over through the react-query cache (`invoiceKey(ref)`); there is no GET for it, so a web reload on that screen shows an empty state that sends people back to choose a method. Countdown uses the server-clock offset from `serverNow`. Polls `GET /payments/:ref` every 3 s. FAILED → toast + "Coba Bayar Lagi" (new invoice, same method). Expiry → sheet "Pilih Slot Lagi" (`router.dismiss(2)` back to Pemesanan). Demo strip "Simulasikan: Berhasil | Gagal" when `EXPO_PUBLIC_DEMO_MODE=1`.
- **Downloads:** "Unduh Kode QR" = `react-native-view-shot` capture → `expo-sharing`. Receipt = `GET /payments/:ref/receipt` → HTML → `expo-print` `printToFileAsync` → share (web: browser print dialog). Copy buttons use `expo-clipboard` (added). None of these were tried on a phone yet.
- **Design system changes:** `Header` now matches the Figma page header (neutral-300 band + blurred blobs, Qanelas Bold 24). `Toggle` is a hand-drawn 60×27 Figma switch (was the native Switch). `Radio`/`Checkbox` use the Figma selection marks (`radioOn/radioOff` SVGs); `TextField` has `labelTone="section"` for the 16px blue labels on L31. New tokens: `text.section/muted/accent/methodHint`, `surface.header/payBar/qr`, `border.divider/dividerSoft/selected/field`. New UI icons: radio-on/off, pay-radio-off, arrange-circle, user-minus-bold, folder-add, grad-cap.
- **Figma frames used:** L13 Pemesanan `785:2709`, L14 Verifikasi `785:2858`, L15 Pembayaran `785:2936`, L16 QRIS `730:3782`, splash `759:1161` (same `SplashScene` motion, `mascot-celebrate` = "haven-berbinar"). The promo/verification banner uses `mascot-student` ("megang ktm").
- **Not in Figma, built from the handoff:** the L31 pending and already-verified states, the non-QRIS payment layouts (VA / transfer with copy, e-wallet stub), the failed-payment card, the expired sheet, the "Lihat Jadwal" link.
- **Verified in the browser** (393×852, Expo web): the full flow with promo gate, upload (multipart, auto-approve), BR-10 total (Nadia 300.000 + 20.000 − 64.000 = 256.000), QRIS countdown, fail → retry → success, receipt endpoint, Beranda tile → verified state. **Not exercised in the UI:** the slot-conflict toast (BR-08 is covered by the server tests), the 15-minute expiry sheet, QR save and the PDF share on a device.

### Phase 5 notes (what was built and how)

- **Routes:** `(tabs)/sessions` (L22.1), `(tabs)/messages` (L91.1), `session/[bookingId]/waiting|call|chat|done`, `history/index` (Riwayat, from "Lihat Semua"), `history/[bookingId]` (L53.2), `reschedule/[bookingId]` (Ganti Jadwal). `/history` has the same typed-route quirk as `/payment/<id>`: use `HISTORY` from `lib/routes.ts`.
- **API:** `api/sessions.ts` (join, consent, polled session state, a message-polling hook with `?after=`, send, end, report, chats, demo helpers) and `api/bookings.ts` (full booking DTO, cancel with `confirmPenalty`, reschedule, history, review). Countdowns and timers use `useServerNow(serverNow, dataUpdatedAt)` from `lib/useServerNow.ts` (the offset is derived, nothing stored).
- **Join flow (BR-13):** the card shows "Masuk ke Ruang Konsultasi" only when the server says `canJoin`; the list refetches every 30 s. Video/voice → Ruang Tunggu → consent once (FA-26) → call. Chat → chat room directly (§13 #13). Voice starts with the camera off and the call shows the expert's photo instead of video.
- **Call:** the expert feed is the expert's photo, blurred with "Menghubungkan…" until `expertConnected`. Self-view is `expo-camera` (front, flip button); denied permission shows "Kamera tidak aktif" with "Izinkan Kamera" / "Buka Pengaturan". "…" opens Info Sesi / Laporkan Masalah (+ "Simulasikan: Ahli mengakhiri sesi" in demo mode). Ending asks first. `features/sessions/useLiveSession.ts` sends any session the server closes (expert or timeout) to L53.1 with the toast "Sesi telah diakhiri oleh {nama}". A chat opened from history is read-only and never redirects.
- **Chat:** polls every 2 s; expert bubbles left (navy, avatar), client bubbles right (neutral-300) with time and a single check / blue double check (read). Video/voice sessions get a "Kembali ke Video Call" pill; chat sessions get an "Akhiri Sesi" pill instead (Figma has no end control in chat). Stickers and image attachments show "segera hadir" toasts. The **inactivity sheet (BR-19)** appears once per gap when the newest client message has had no reply for `unresponsiveAfterSec` (now 10 minutes); "Laporkan Ketidaktanggapan" stores the report.
- **Sesi Selesai:** same `SplashScene` motion (new `scrollable` and `mascotSize` props so the review form fits). Choosing stars plus either bottom button submits the review first (BR-17); no stars skips it.
- **Cancel / reschedule (BR-18):** cancel asks first; inside 48 h the server answers `PENALTY_CONFIRM_REQUIRED` and the sheet "Pembatalan kurang dari 2x24 jam akan dikenakan denda" offers "Tetap Batalkan". "Ganti Jadwal" inside 48 h shows an explanation sheet; otherwise it opens the reschedule screen (not in Figma; built in the Pemesanan style).
- **Revisions after Phase 4:** (1) gentler transitions: the native stack uses an iOS-style slide on Android too, splash-like screens cross-fade (`fadeTransition`), tabs cross-fade, and on web every screen fades in (`WebScreenFade` via `screenLayout`, because the web build has no native stack animation). (2) The L31 file field turns green with a check, "Ganti Dokumen" and "Dokumen terunggah · <file>" once a file is attached. (3) Every `TextField` with `secureTextEntry` has a show/hide eye.
- **New components/tokens/icons:** `ActionSheet`, `Header variant="tab"`, `CallButton`, `TimerPill`, `E2ELine`, `HistoryCard`, `UpcomingCard`, `CameraPreview`. Tokens `surface.call/callOff/callBar/callStage/bubbleExpert/bubbleClient/banner/flipButton/connecting`, `text.success/danger/meta/bubbleTime`, `border.success`. Icons from Figma: call-video, call-mic-mute, call-chat, call-more, call-end, camera-switch, lock-small, stopwatch, read-receipt, send, attach, sticker. The unmuted mic uses Ionicons `mic` (Figma only has the muted glyph).
- **Server change:** `UNRESPONSIVE_AFTER_SEC` default 60 → **600** (10 min). All 89 server tests still pass (the test env pins 60).
- **Verified in the browser** (393×852): demo session via `POST /dev/sessions/start-soon` → join → waiting room (the pane blocks the camera, so the fallback shows) → call (timer, connect) → chat (send, expert reply) → silenced expert + clock +11 min → inactivity sheet → report → back to call → end → Sesi Selesai → summary (notes, real duration) → 5-star review → Beranda; Pesan list; read-only finished chat; Riwayat; penalty cancel sheet; reschedule save; password eye; green upload state. **Not checked on a device:** the real camera preview and flip, keyboard behaviour in chat, how the native transitions feel.

### Phase 6 notes (what was built and how)

- **Routes:** `(tabs)/profile` (L84), `settings/index` (L71), `settings/edit-profile|password|notifications|help|about|privacy|activity`, `support?type=HELPDESK|PROBLEM` (the helpdesk/report form, `POST /support/tickets`), `dev/index` (demo menu). Use `SETTINGS` / `DEV_MENU` from `lib/routes.ts` (same index-route typing quirk).
- **Profil:** header gradient runs past the header and fades into the page; the gear opens Pengaturan; stats from `GET /me/stats`; FAQ (`features/account/AccountParts.tsx`, the second question open as in the hi-fi); "Hubungi Helpdesk Haven" / "Laporkan Masalah" open the form. **Long-press the avatar (demo mode) to open `/dev`** (handoff §10).
- **Pengaturan:** cards without chevrons as in Figma; both toggles are optimistic (`PATCH /me/settings`, rolled back on error) and feed Pemesanan's defaults (BR-14, BR-21). "Keluar" → the confused sheet → `signOut()`. Notifikasi = stub; Aktivitas Akun = stub showing this device + account creation date (no login log on the server); Pusat Bantuan = FAQ + contact; Tentang Haven = the Figma face + logo (exported SVGs `about-face`, `haven-logo`) + the justified copy + version line; Privasi dan Keamanan = short privacy notes + "Hapus Akun".
- **Modals (all Figma "Modal" variants):** `BottomSheet` now matches the component (70×4 handle, 140 px mascot, 24 px Figtree SemiBold title, 16 px body, ONE centred auto-width button; a second button only where the handoff needs a way out, e.g. the BR-18 penalty). Where each lives: verified / not verified → L31 + Pemesanan (unchanged); "Keluar dari aplikasi Haven?" → Pengaturan; "Akhiri sesi konsultasi?" → call and chat end; "Hapus akun Haven?" → Privasi dan Keamanan; "Amerta tidak merespon?" → chat inactivity (unchanged); "Batalkan konsultasi?" → Ruang Konsultasi cancel (**the Figma body and button repeat the "Hapus akun" copy; the app uses "Jadwal konsultasimu dengan … akan dibatalkan dan slotnya dilepas." + "Batalkan Konsultasi"**); "Bukti pembayaran diunduh!" → after the receipt download on L83.3, button "Kembali ke Halaman Utama".
- **Server changes:** new `DELETE /me` (one transaction: frees future slots, takes the person's reviews out of the expert ratings, deletes bookings/messages/notes/invoices/transactions/reviews/reports/client/user; 409 `SESSION_IN_PROGRESS` while a session runs) with 2 tests. `POST /me/password` with a wrong current password now answers **422 `WRONG_PASSWORD`** with `fields.currentPassword` instead of 401 (a 401 signs the app out). 91 tests pass.
- **Revisions after Phase 5:** (1) the `peek` mascot now sits in a bright yellow aura drawn with `Backdrop` (react-native-svg does not render the Figma SVG glow filter on phones); (2) chat-list status badges right-align under the time; (3) the call and chat timers **count down** from 60:00 (`countdownLabel`, capped at one hour so joining early still shows 60:00) and turn **red** with ≤ 10 minutes left (`SESSION_WARN_SEC`).
- **Dev menu:** clock +5 m / +30 m / +1 d / reset (shows server time), "Buat sesi mulai 10 menit lagi" (then opens Ruang Konsultasi), instant student verification, per live session: silence/restore the expert, expert ends the session, the expert-side client profile (BR-15 masking), component gallery, reset & reseed (signs out). Paying a pending invoice stays on the Menunggu Pembayaran demo strip (the menu cannot know the invoice ref).
- **Verified in the browser** (393×852): Profil, gear → Pengaturan, anonymous toggle persisted on the server and restored, Tentang Haven, logout sheet, dev menu → session → waiting room aura → call countdown 60:00 → clock +62 min → red timer in call and chat → new end sheet → Sesi Selesai, Pesan badges, Privasi → Hapus Akun sheet (the final delete was exercised by the server test, not on the demo account). **Not checked:** edit profile / change password / support form submissions in the browser (typechecked, server endpoints already tested), anything on a device.

### Revisions after Phase 6 (Phase 7 on hold until these were done)

- **Crisis resources (user approved the §13 recommendation):** `CrisisCard` at the top of Pusat Bantuan (`settings/help`): Healing119.id by Kemenkes (call `tel:119,8`, or chat via healing119.id) and 119 for medical emergencies, with "Haven bukan layanan darurat". Sources checked Nov 2026 (kemkes.go.id FAQ, infopublik.id). Re-check the numbers before a public demo.
- **Keyboard:** `components/KeyboardScroll.tsx`. `KeyboardScroll` (KeyboardAvoidingView `padding` on both platforms, because SDK 58 Android is edge-to-edge and no longer resizes the window) + `KeyboardAwareScrollView`, which scrolls the focused input above the keyboard on show and whenever a `TextField` gains focus (`FIELD_FOCUS` event). Used by Pemesanan, L31, support form, Edit Informasi Personal, Ganti Kata Sandi, the auth layouts and the Sesi Selesai splash; the chat composer pads on Android too. **Only checkable on a device** (web has no soft keyboard).
- **Profil:** the back / "Profil" / gear bar is fixed like the catalog header; avatar, stats and FAQ scroll under it. Both layers draw the same gradient, offset by the bar height.
- **Finished chats:** the server now writes one closing line, "Sesi telah berakhir." (`SESSION_ENDED_TEXT`), however the session ended. `GET /me/chats` previews the last real bubble (SYSTEM lines excluded) and lists a finished session only if chat bubbles were exchanged, so every Selesai row reads the same (as in Figma L25). 2 new tests (93 total).
- **Beranda search = cari fitur:** `features/home/FeatureSearch.tsx` (tiles, Ruang Konsultasi, Chat, Asesmen, Profil, Pengaturan and sub-pages, Pusat Bantuan, Bantuan darurat, Tentang). Results replace the Beranda body while typing; a last row "Cari psikolog bernama …" opens the catalog with that text. The "Bantuan" tile now opens Pusat Bantuan.
- **Sesi Selesai:** buttons are "Kirim Ulasan" (needs a star rating; otherwise "Pilih bintang dulu ya, atau tekan Lewati.") and "Lewati"; both end on Beranda. If the session was already reviewed only "Kembali ke Beranda" shows.

### Decisions made during Phases 0–3 (add to §13)

See the extra rows at the end of §13. In short: Waktu filter chips added; "Isi Asesmen 2 Menit" (Figma copy) instead of "Lakukan…"; OTP title typo fixed; paying an invoice extends the unpaid hold; bottom sheet is a plain RN `Modal`; license label confirmed as SIPP for psychologists.

### What the next phases need from the user (Figma links) and from you

Ask the user for these links *before* building each phase, one link per screen/state (the user copies "Copy link to selection"). Components already built are listed above; do not rebuild them.

- **Phase 4:** done (see "Phase 4 notes").
- **Phase 5:** done (see "Phase 5 notes").
- **Phase 6:** done (see "Phase 6 notes"). **Still open:** the optional crisis-resources entry (§13) needs the user's OK.
- **Verification workflow that worked** (do this for each screen): start the API (`PORT=3056`) and `npx expo start --web --port 8099 -c` with `EXPO_PUBLIC_API_URL=http://localhost:3056`, open it in the Browser pane at 393×852, compare with the Figma screenshot, and drive the flows by clicking. Restart the web dev server after adding files (stale module cache). `web.output` is set to `single` in `app.json` for this; the product itself targets Expo Go.
- **Web-only quirks** (not bugs on device): `Text` has `max-width:100%`, so overflowing labels need an explicit `maxWidth`; a dev-only React Navigation warning "ROUTE_NAMES_CHANGED not handled" appears after sign-in.

---

## 0. How to work with this document

- **Put the PDFs in the repo** at `docs/` (ask the user to drop them in if they're missing). The screen specs below cite PDF page numbers, so open those pages when you need visual detail.
- **Precedence when sources disagree:** **Figma (via MCP)** decides layout and visuals, then the M4 PDF if a frame isn't available. **This document** decides behavior, rules, states, and anything Figma doesn't show (loading/empty/error states, validation, navigation targets). Known conflicts are already resolved in §13. Follow those resolutions, and don't re-litigate them silently.
- **Build in the phases in §12.** Each phase must end in a runnable state. If git is set up, commit at each phase boundary. At the end of each phase, summarize what works and continue.
- **Ask the user before you:** change the stack, add a paid or cloud service, drop a screen, or deviate visibly from the hi-fi layout.
- **The user is the team's design lead.** Visual fidelity to Figma matters. When unsure about a visual detail, check Figma (or the PDF page) rather than improvising.

### Working with Figma MCP
- **Tokens first.** Before building screens, read the file's variables/styles (colors, text styles, spacing, effects) and generate `app/src/theme/tokens.ts` from them. The sampled hex values in §4.2 are only a fallback; replace them with the Figma values and note any that differ noticeably.
- **Find frames by screen code.** Frames should be named with the codes used here (e.g. `L51 – Detail Psikolog`). If a frame can't be found, ask the user for its link or to select it, rather than guessing from the PDF.
- **Translate, don't paste.** Figma MCP output is usually web code (React/HTML + Tailwind/CSS). Rebuild it as React Native components using the theme tokens and the shared components from §4.7. Don't hardcode values the MCP returns when a token exists for them.
- **Components map 1:1.** Match each Figma component (Button, Chip, Field, Modal, Navbar, Toast) to one RN component with variants as props, built once in Phase 0. Screens should only compose those.
- **Assets.** Export the mascot poses, feature icons, logos, and images through the MCP when it supports asset export, into `app/assets/` with the names in §4.8. Otherwise, ask the user to export them.
- **Figma shows one state; you build all of them.** Pressed, disabled, loading, empty, error, keyboard-open, and long-text cases come from §6 and §7, not from the frame.
- **Check each screen against its frame** after building it (spacing, type styles, colors, radius), and list any intentional deviations (e.g. §13 decisions) in the phase summary.

- **Language:** all UI copy is **Bahasa Indonesia** and uses the informal, warm "kamu" voice. Quoted strings in this doc are the intended copy, so use them verbatim. Write code identifiers in English. Appendix B maps Indonesian domain terms to English names.

---

## 1. Product summary

**Haven: "Ruang Telekonsultasi Mental yang Aman dan Empatik."** Haven helps users find a licensed psychologist or psychiatrist, book a session that fits their schedule and budget, pay quickly, and consult privately by video, voice, or chat, with an optional **anonymous mode**.

### Personas (M4 deck p.10–11)
- **Putri, 19, university student.** Anxious, struggling to sleep, on a tight budget, afraid of stigma, and doesn't know where to start. Needs a **student discount**, privacy, and a gentle first step.
- **Ana, 27, corporate worker.** Burned out, and clinic hours clash with her job. Needs **evening/weekend slots** and **fast booking**.

### Pain points → what the app must do (p.7, p.12–13, p.26–27)
| Pain point | Feature (functionality ID) |
|---|---|
| M1 No time | Filter slots by time (evening/weekend), earliest-slot view, online sessions (F3.1, F3.2, F5.1) |
| M2 Too expensive | Price-range filter, **student discount 20%** via student verification (F4.1) |
| M3 Can't find a fitting psychologist | Initial assessment → recommendations (F2.1, F2.2) |
| M4 No transparency | Profile with license number, verified badge, rating, and reviews, all within 1 tap (F2.3–F2.5) |
| M5 Fear of data leaks | Explicit **"Terenkripsi End-to-End"** notice before and during sessions (F6.1) |
| M6 Stigma | **Anonymous mode**: per booking, plus a default in Settings (F5.2) |
| M7 Complicated registration/payment | Short booking flow, QRIS payment (F3.3, F4.2) |
| M8 No comfortable place to talk | Real-time chat during sessions, post-session notes and advice (F5.3, F5.4) |
| FAQ/help | Profile page with FAQ and helpdesk (F7.1) |

### Measurable usability goals (p.28): use these as acceptance hints
- Full booking flow takes **≤ 5 steps and ≤ 10 minutes**.
- Recommendations appear after **≤ 3 assessment steps**.
- License, rating, and reviews are reachable in **1 tap** from the catalog.
- Price filtering works **without opening each profile**.
- Anonymous mode is **1 toggle**, and it never blocks the main booking flow.

### UX goals (p.29)
Praktis & Fleksibel · Yakin & Sesuai · Transparansi · Terjangkau · Diterima & Didengar · Terlindungi · Kemudahan.

---

## 2. Fixed scope decisions

| Area | Decision |
|---|---|
| App | **React Native + Expo**, TypeScript (strict), **expo-router**. Must run in **Expo Go**: no custom native modules. |
| Backend | **Node.js + TypeScript + Express + Prisma + SQLite**, runs locally on the dev machine. |
| Who uses the app | **Client (Klien) app only.** The expert (Ahli) side is played by a server-side **"Ahli simulator"** (§10). There is no admin panel. |
| Payments | Midtrans sandbox (Core API) for QRIS, VA and e-wallet when `MIDTRANS_SERVER_KEY` is set; otherwise the simulated gateway inside the server (§10). No real money either way. |
| OTP | Simulated. The code is always `1234` in demo mode. |
| Google sign-in | Simulated, using a mock account picker. |
| Video/voice call | The user's own camera is real (expo-camera preview). The expert's feed is a placeholder. No WebRTC. |
| Chat | Real persistence via REST plus polling. The expert's replies come from the Ahli simulator. |
| E2E encryption | **UI only** (badges and a consent record). Do not claim real encryption anywhere outside the UI copy. |
| Push notifications | Out of scope. Use in-app toasts only. |
| Deployment | Out of scope. |

### Suggested libraries (all Expo Go compatible; use the latest stable versions)
`expo-router`, `expo-font`, `@expo-google-fonts/figtree` (and `@expo-google-fonts/nunito` as the heading fallback, see §4.4), `expo-linear-gradient`, `expo-camera`, `expo-secure-store`, `expo-document-picker`, `expo-print` + `expo-sharing` (receipt), `react-native-view-shot` (save QR), `react-native-svg` + `react-native-qrcode-svg`, `@gorhom/bottom-sheet` (with `react-native-reanimated` + `react-native-gesture-handler`), `@tanstack/react-query`, `zustand`, `react-hook-form` + `zod`, `date-fns` (with the `id` locale), and a pure-JS range slider (e.g. `@ptomasroos/react-native-multi-slider`). Icons: export from Figma as SVG (preferred), or fall back to `@expo/vector-icons` **Ionicons**, which has the outline/filled pairs the navbar needs.

Server: `express`, `prisma`, `zod`, `bcryptjs`, `jsonwebtoken` (or opaque tokens), `vitest` + `supertest`.

---

## 3. Repo layout and dev setup

```
haven/
├─ app/                      # Expo app (expo-router)
│  ├─ app/                   # routes (see §5)
│  ├─ src/
│  │  ├─ theme/              # tokens.ts, typography.ts, gradients.ts
│  │  ├─ components/         # design-system components (§4.7)
│  │  ├─ features/           # auth, assessment, experts, booking, payment, session, profile
│  │  ├─ api/                # typed client + react-query hooks
│  │  └─ lib/                # formatters (Rp, dates WIB), storage, constants
│  └─ assets/                # fonts/, mascot/, images/, icons/
├─ server/
│  ├─ prisma/                # schema.prisma, seed.ts
│  └─ src/
│     ├─ services/           # one module per service candidate (§9): auth, experts, schedule, clients,
│     │                      #   bookings, payments-gateway, transactions, session-comm, notes, reviews
│     ├─ flows/              # task services: registration-flow (SC-11), payment-flow (SC-12), session-flow (SC-13)
│     ├─ sim/                # mock gateway, ahli simulator, clock
│     ├─ routes/             # HTTP layer
│     └─ index.ts
├─ shared/                   # zod schemas + TS types used by app and server (optional; see note)
└─ docs/                     # the two PDFs + this handoff + exported design assets
```

- **Why `services/` and `flows/`:** this mirrors the service design in the LSTI deck. Entity/utility services own data, and task services (SC-11/12/13) own the Haven-specific rules and orchestration. It is a **single Express process** (the deck itself concludes no microservices are needed, p.23), but the code boundaries should match. Reference SC/FA IDs in comments where a rule is implemented.
- **The Expo project already exists in `app/`** (created with `create-expo-app`, default template). Keep the template's folder convention: if routes live in `app/src/app/` rather than `app/app/`, put routes there and the other `src/` folders above beside them. Read the template's generated `AGENTS.md` for Expo-specific guidance.
- **`shared/`** is nice to have for validation that runs on both sides. If the Metro monorepo setup becomes painful, duplicate the zod schemas instead of fighting it.
- **Scripts:** `server`: `dev`, `db:reset` (migrate + seed), `test`. `app`: `start`. Add a root README with the run steps.
- **Networking gotcha:** a phone running Expo Go can't reach `localhost`. Use `EXPO_PUBLIC_API_URL=http://<LAN-IP>:3000`. The Android emulator uses `10.0.2.2`, and the iOS simulator can use `localhost`. Bind the server to `0.0.0.0`.
- **Demo flag:** `EXPO_PUBLIC_DEMO_MODE=1` enables the dev menu and the simulation buttons (§10).

---

## 4. Design system (M4 deck p.85–89)

### 4.1 Theme, metaphor, voice
- **Theme:** *Ruang Aman yang Tenang* (a calm, safe space). **Metaphor:** *Ruang berlindung yang teduh* (a shaded shelter).
- **Visual feel:** soft cream/white surfaces, gentle yellow-to-light-blue gradients in headers, a deep-blue primary for actions, a navy navbar with a yellow active state, rounded shapes, and a friendly **cloud mascot**.
- **Voice:** warm, non-judgmental, "kamu". Error messages never blame the user (e.g. "Kodenya belum cocok, coba cek lagi ya" rather than "Kode salah").

### 4.2 Color primitives
Each scale has 10 steps, light → dark. The deck doesn't print hex values, so these were **sampled from the rendered slide and are accurate to within a few RGB units**. **Use the Figma variables via MCP as the real values**; this table is the fallback and a sanity check.

| Scale | 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 |
|---|---|---|---|---|---|---|---|---|---|---|
| primary (blue) | #F5FAFE | #C6E6FF | #98D1FE | #71BDFB | #50ACF7 | #399EF0 | #278FE4 | #1A7FD1 | #126AB2 | #0A4879 |
| secondary (yellow) | #FFFCF5 | #FEEFC6 | #FDE198 | #FBD371 | #F6C751 | #F1BC3A | #E4AE27 | #D09E19 | #B28512 | #7A590A |
| neutral | #FFFFFF | #F6FAFD | #EFF4F8 | #E4EBF1 | #CBD5DE | #BAC4CD | #A7B0B9 | #9099A0 | #7A8187 | #2E3337 |
| danger | #FFF5F4 | #FFC7C6 | #FE9C99 | #FA7471 | #F55652 | #EB3E38 | #DE2D27 | #C7201A | #9F140F | #5B0A07 |
| warning | #FFFAF6 | #FEE3C6 | #FECC99 | #FBB871 | #F4A651 | #EC9538 | #DE8625 | #C77319 | #9F5A0F | #5C3307 |
| success | #F5FFF7 | #C7FFDA | #98FCBC | #71FAA2 | #52F58A | #39EC77 | #26DD67 | #19C756 | #0FA041 | #075C25 |
| info | #F5FDFF | #C6F5FF | #98EBFD | #71E1F9 | #51D6F5 | #38CBEC | #26BCDD | #18A7C7 | #0E869F | #074C5C |

### 4.3 Semantic tokens
Components must use **semantic tokens only**, never raw hex or primitives. These mappings were derived by sampling the component slides.

| Token | Value | Used for |
|---|---|---|
| `action.primary` | primary-700 | Main CTA fill, selected chip, toggle on, links |
| `action.primary.pressed` | primary-900 | Pressed CTA |
| `action.primary.tonal` | primary-100 bg + primary-700 text/border | Tonal/secondary-emphasis button |
| `action.secondary` | secondary-300 | Yellow button |
| `action.secondary.pressed` | secondary-700 | |
| `action.danger` | danger-600 | "Keluar", "Batalkan Jadwal", end-call |
| `action.danger.pressed` | danger-900 | |
| `action.disabled` | ≈ #B4AC9A (sampled; verify) | Disabled button fill |
| `text.primary` | neutral-900 | Body text |
| `text.secondary` | neutral-800 | Captions, meta |
| `text.placeholder` | neutral-600 | Input placeholders |
| `text.brand` | primary-700 | Screen and section titles ("Masuk", "Jelajahi Fitur Haven") |
| `text.brandStrong` | primary-900 | Hero titles ("Selamat datang di Haven!", "Pembayaran Berhasil!") |
| `text.onPrimary` | neutral-0 | Text on blue |
| `text.highlight` | secondary-700/800 | e.g. "Konsultasi dalam 7 hari", discount row |
| `surface.page` | neutral-0 | Screen background (under the gradients) |
| `surface.card` | neutral-0 + shadow | Cards |
| `surface.muted` | neutral-100 | Inactive tab track, muted blocks |
| `surface.priceTag` | secondary-100 | Price pill on expert cards |
| `border.default` | neutral-300 | Inputs, outline chips, dividers |
| `border.focus` | secondary-300 | Focused input |
| `border.error` | danger-600 | Input error; error text danger-700, 12px |
| `nav.bg` | primary-900 | Bottom navbar |
| `nav.active` | secondary-300 | Active icon (filled) and label |
| `nav.inactive` | neutral-400 | Inactive icon (outline) and label |
| `rating.star` | secondary-500 | Stars and score |
| `badge.verified` | primary-700 | Check badge beside the expert's name |
| `status.active` | success-700 bg, white text | "Aktif" chat status |
| `status.done` | primary-900 bg, white text | "Selesai" chat status |
| `toast.info` | neutral-0 bg, title primary-900 | "10 menit lagi ada konsultasi!" |
| `toast.danger` | danger-50 bg, title danger-700 | |
| `toast.success` | success-50 bg, title success-900 | |

**Gradients** (approximate; check Figma): *header* = soft diagonal from secondary-100 (top-left) to primary-50/100 (right). *Hero screens* (auth top half, assessment intro and finish, payment success, session finished) = primary-200/300 at the top fading to a cream/secondary-100 tone at the bottom. Use `expo-linear-gradient`.

**Contrast note:** white on primary-700 is about 4.2:1, which passes for large or semibold text. Keep CTA labels semibold at ≥14px. For small white text, use primary-800/900 instead.

### 4.4 Typography
| Style | Font | Weight | Size |
|---|---|---|---|
| display | Qanelas Soft | Bold | 42 |
| h1 | Qanelas Soft | Bold | 32 |
| h2 | Qanelas Soft | Semibold | 24 |
| h3 | Qanelas Soft | Semibold | 20 |
| title | Figtree | Semibold | 18 |
| body-m | Figtree | Regular | 16 |
| body-s | Figtree | Regular | 14 |
| body-xs | Figtree | Regular | 12 |

- Figtree comes in Regular, Medium, Semibold, and Bold. Use Medium/Semibold for labels and buttons.
- Line height isn't specified. Use about 1.25× for headings and 1.5× for body.
- **Qanelas Soft is a commercial font.** If the team has the font files, put them in `assets/fonts/`. Otherwise, use **Nunito** (Bold/SemiBold) as the fallback and tell the user. Keep the font family behind one token so swapping is a one-line change.

### 4.5 Spacing, radius, elevation, layout
- **Spacing scale:** 4, 8, 12, 16, 24, 32, 36, 42, 48, 64.
- **Radius** (not specified; estimated from the hi-fi, so verify in Figma): button/input 10, card 12–16, bottom sheet top 20, chip/pill full.
- **Shadow** (Figma: X0 Y4 Blur12 Spread0, #000 at 12%): `shadowColor:#000, shadowOffset:{width:0,height:4}, shadowOpacity:0.12, shadowRadius:6, elevation:3`. On newer RN with the New Architecture, `boxShadow: '0 4px 12px rgba(0,0,0,0.12)'` also works.
- **Layout grid:** mobile, 4 columns. The top row of 47px (status bar) and bottom row of 34px (home indicator) correspond to **safe areas**, so use `react-native-safe-area-context`. Page horizontal padding is 16.
- **Touch targets** must be ≥ 44×44.

### 4.6 Icons (p.88)
Outline by default and **filled when active**. The core set is: hospital/plus (Ruang Konsultasi), search, user, home, chat bubble, chevron-right, and chevron-left. The navbar uses: Beranda=home, Cari=search, Ruang Konsultasi=hospital, Pesan=chat, Profil=user. Feature icons on Beranda are colorful illustrated icons, so export them from Figma as PNG/SVG.

### 4.7 Components to build first
Show them all on a `/dev/components` gallery screen (demo mode only).

- **Button**: variants `primary | primaryTonal | outline | secondary(yellow) | danger | dangerOutline`; states default/pressed/disabled/loading; sizes md (full-width CTA) and sm (card CTA such as "Lihat Profil").
- **Chip**: outline (unselected) and filled primary (selected); sizes md and sm; single- and multi-select groups.
- **TextField / PasswordField / SearchField / TextArea**: label above, placeholder, focus border yellow, error state with a red border and a "* message" below.
- **Toggle, Radio, Checkbox.**
- **SegmentedTabs**: pill track ("About / Appointment / Review").
- **DateNavigator + WeekStrip**: a "‹ Senin, 12 Januari 2025 ›" bar on a secondary-100 background, plus a row of 6 days (Sen–Sab). The selected day gets a highlighted pill.
- **SlotChip**: "14.00-15.00"; available/selected/disabled.
- **Card, ExpertCard (catalog), ExpertMiniCard (home carousel), SessionCard, HistoryCard, ChatListItem, StatTile** (e.g. "100+ / Jam Konseling"), **RatingStars**, **Avatar**, **Badge** (verified check, Aktif/Selesai, "Terenkripsi End-to-End · Anonim", timer pill).
- **PromoBanner**: mascot + text + toggle/CTA. **QuickAccessTile**: illustrated icon + label.
- **BottomSheet modal**: drag handle, mascot illustration, title (primary-900, semibold), body (body-xs, secondary text), one primary CTA. See the four examples on p.89.
- **Toast**: mascot thumbnail, title, body, "Now" timestamp; info/danger/success.
- **Header**: gradient band, "‹" back button, title in `text.brand`, optional right action.
- **ProgressDashes**: the breadcrumb in multi-step forms. Short horizontal dashes at the top center, with the current step in secondary-400 and the others faint.
- **BottomNavbar**: 5 tabs (§5).
- **Accordion**: FAQ.

### 4.8 Mascot and image assets
The mascot is a **soft blue cloud with a yellow two-leaf sprout (red bud) on top**, round black eyes, and a simple smile. **Don't try to draw it in code.** Export these from Figma (via MCP if possible, otherwise ask the user) into `app/assets/mascot/` (PNG @2x/@3x or SVG):

| File | Pose | Used on |
|---|---|---|
| `mascot-wave.png` | Arms up, happy | Masuk, Daftar, Asesmen intro, Asesmen selesai, Beranda assessment banner |
| `mascot-celebrate.png` | Arms up, sparkles, blush | Pembayaran Berhasil, Konsultasi Selesai |
| `mascot-peek.png` | Peeking from a corner | Ruang Tunggu (camera preview corner) |
| `mascot-student.png` | Holding a student ID card, graduation cap | Promo banner (Pemesanan), Verifikasi Mahasiswa banner |
| `mascot-happy-small.png` | Content | Modal "Status mahasiswamu sudah terverifikasi!", toasts |
| `mascot-sad.png` | Worried | Modal "Kamu belum terverifikasi sebagai mahasiswa" |
| `mascot-confused.png` | Question marks | Modal "Keluar dari aplikasi Haven?" |
| `mascot-annoyed.png` | Frowning, red mark | Sheet "[Nama] tidak merespon?" |

Also needed: the Beranda feature icons (8), expert photos (or use initials avatars), the "Informasi Lainnya" banner image, payment logos (BCA, QRIS, GoPay, OVO, DANA), and the app logo. Until the real assets arrive, use **clearly labeled placeholders**, not hand-drawn imitations.

---

## 5. Information architecture and navigation

**Bottom tabs** (navbar visible): **Beranda** (L42) · **Cari** (L52) · **Ruang Konsultasi** (L22.1) · **Pesan** (L91.1) · **Profil** (L84).
Everything else is a stack screen with no navbar.

### Screen inventory
"M4 p." is the page in the M4 deck: *concept* = hi-fi screens with design principles, *map* = lo-fi→hi-fi change notes. "M2 p." is the original component and behavior description.

| Code | Screen | Route | M4 p. (concept / map) | M2 p. |
|---|---|---|---|---|
| L81.1 | Masuk (Login) | `/(auth)/login` | 91 / 106 | 41 |
| L81.2 | Daftar (Register) | `/(auth)/register` | 91 / 107 | 41 |
| L81.3 | Konfirmasi OTP | `/(auth)/otp` | 92 / 108 | 42 |
| L81.4 | Nama Pengguna | `/(auth)/name` | 92 / 109 | 42 |
| L81.5 | Password | `/(auth)/password` | 92 / 110 | 42 |
| L41.1 | Asesmen – Intro | `/assessment` | 93 / 111 | 43 |
| L41.2 | Asesmen – Usia | `/assessment/age` | 93 / 112 | 43 |
| L41.3 | Asesmen – Pekerjaan | `/assessment/occupation` | 93 / 113 | 43 |
| L41.4 | Asesmen – Permasalahan | `/assessment/concerns` | 94 / 114 | 44 |
| L41.5 | Asesmen – Selesai | `/assessment/done` | 94 / 115 | 44 |
| L42 | Beranda | `/(tabs)/index` | 95 / 116 | 45 |
| L52 | Katalog Layanan + Filter sheet | `/(tabs)/search` | 96 / 120 | 46–47 |
| L51 | Detail Psikolog | `/experts/[id]` | 97 / 117–119 | 48–49 |
| L82 | Pemesanan | `/booking/[expertId]` | 98 / 121 | 50 |
| L31 | Verifikasi Status Mahasiswa | `/student-verification` | 99 / 122 | 51 |
| L83.1 | Pembayaran | `/payment/[bookingId]` | 100 / 123 | 52 |
| L83.2 | Menunggu Pembayaran (QRIS) | `/payment/[bookingId]/pending` | 100 / 124 | 52 |
| L83.3 | Pembayaran Berhasil | `/payment/[bookingId]/success` | 100 / 125 | 52 |
| L22.1 | Ruang Konsultasi | `/(tabs)/sessions` | 101 / 126 | 53–54 |
| L22.2 | Ruang Tunggu | `/session/[bookingId]/waiting` | 101 / 127 | 55 |
| L22.3 | Video Call Room | `/session/[bookingId]/call` | 102 / 128 | 56–57 |
| L91.1 | List Chat (Pesan) | `/(tabs)/messages` | 102 / 132 | 58 |
| L91.2 | Chat Room | `/session/[bookingId]/chat` | 104 / 133–134 | 59–60 |
| L53.1 | Sesi Selesai + Ulasan | `/session/[bookingId]/done` | 103 / 129 | 61 |
| L53.2 | Detail Konsultasi | `/history/[bookingId]` | 103 / 130 | 62 |
| L84 | Profil (called L16 in M2) | `/(tabs)/profile` | 105 / 135 | — |
| L71 | Pengaturan | `/settings` (+ stub subpages) | 105 / 131 | 63 |
| — | Dev menu, component gallery | `/dev`, `/dev/components` | — | — |

### Main flows (M2 navigation diagram, p.40)
1. **Onboarding:** Daftar → OTP → Nama → Password → Asesmen intro → (Usia → Pekerjaan → Permasalahan → Selesai) *or* "Nanti Aja" → Beranda.
2. **Login:** Masuk → Beranda. (Only right after registration do users land on Asesmen intro.)
3. **Find and book:** Beranda/Cari → Detail Psikolog → Pemesanan → (optional Verifikasi Mahasiswa → back to Pemesanan) → Pembayaran → Menunggu Pembayaran → Pembayaran Berhasil → Beranda or Ruang Konsultasi.
4. **Attend:** Ruang Konsultasi → Ruang Tunggu → Video Call ⇄ Chat Room → Sesi Selesai → Detail Konsultasi / Booking Lagi (→ Cari) / Beranda.
5. **History:** Ruang Konsultasi "Riwayat" or Pesan → Detail Konsultasi / Chat Room (read-only).
6. **Account:** Profil → Pengaturan (gear icon) → toggles / Keluar.

**Route guard:** unauthenticated → `/(auth)/login`. Store the token in `expo-secure-store` and restore the session on launch.

---

## 6. Screen specs

Layouts are listed **top → bottom**. The "→" symbol marks the API call or navigation. Every data screen needs **loading** (skeletons), **empty** (mascot + one-line copy), and **error** (retry) states, even where the hi-fi doesn't show them.

### 6.1 Auth

**L81.1 Masuk.** Hero gradient top half with `mascot-wave` and title "Masuk" (h1, `text.brand`). Fields: "Email/No. Telepon", "Password". Primary "Masuk", outline "Masuk dengan Google", footer "Belum punya akun? **Daftar**" (link → L81.2).
→ `POST /auth/login`. Invalid credentials: an inline error under the password field, "Email/nomor atau password belum cocok."
"Masuk dengan Google" opens a mock account picker sheet showing the demo Google account → `POST /auth/google`.

**L81.2 Daftar.** Same hero with title "Daftar". One field, "Email/No. Telepon". Primary "Daftar", outline "Daftar dengan Google", footer "Sudah punya akun? **Masuk**".
Validation: valid email **or** an Indonesian phone number (`08…`/`+62…`, 10–14 digits). → `POST /auth/register/start` → L81.3.

**L81.3 / L81.4 / L81.5: registration steps.** Each has a back chevron at the top-left and **ProgressDashes (3 steps)** at the top center. Content sits on a light gradient with a full-width "Lanjut" CTA above the keyboard.
- **OTP:** title "Masukkan Kode OTP" (the hi-fi has a typo, "Masukan"). Caption "Silakan cek email/SMS terbaru", 4 code boxes with auto-advance, "Belum menerima kode OTP? **Kirim Ulang (59)**" with a 60-second countdown (the link is disabled until it reaches 0). → `POST /auth/register/verify-otp`. Demo code: `1234`. In demo mode, show a toast "Kode demo: 1234".
- **Nama:** title "Siapa Nama Kamu?", field "Nama" (required, 2–50 characters).
- **Password:** title "Tentukan Password untuk Akun Havenmu", fields "Password" and "Konfirmasi Password" (min 8 characters, must match). → `POST /auth/register/complete` (creates the account and returns a token) → L41.1.

### 6.2 Initial assessment (UT4.1, FA-04)
**L41.1 Intro:** full gradient, title "Selamat datang di Haven!" (`text.brandStrong`), `mascot-wave`, caption "Akunmu berhasil dibuat. Lakukan asesmen singkat supaya Haven bisa menyesuaikan layanan terbaik untukmu!" Primary "Lakukan Asesmen 2 Menit", outline "Nanti Aja" (skip → Beranda; the assessment banner then stays on Beranda). **No progress dashes on this screen** (deliberate M4 change).

**L41.2 Usia:** "Berapa Usiamu?", numeric field "Usia", helper "Pastikan usia sesuai dengan kartu identitas.", "Lanjut". Valid range 13–100.
**L41.3 Pekerjaan:** "Apa Pekerjaanmu?", text field "Pekerjaan" (required). Free text, but also offer quick-pick chips "Mahasiswa" and "Pekerja" above the field. This is an addition; it makes the recommendation rule (§7, BR-04) reliable.
**L41.4 Permasalahan:** "Apa yang kamu rasakan?" multi-select chips: **Frustrasi, Lelah, Butuh Teman Cerita, Overwhelmed, Panik, Sulit Bersosialisasi, Kesulitan Akademik, Beban Kerja Tinggi** (at least 1 required). TextArea "Deskripsikan Permasalahanmu (opsional)" (≤ 500 characters). "Lanjut" → `PUT /me/assessment`.
**L41.5 Selesai:** title "Terima Kasih sudah Berbagi", `mascot-wave`, caption "Ayo mulai bercerita dan temukan ruang amanmu dengan bantuan Haven!", primary "Masuk ke Haven" → Beranda.

ProgressDashes span 3 steps (Usia, Pekerjaan, Permasalahan). Back is always allowed and keeps answers.

### 6.3 L42 Beranda (UT4.2)
1. **Header** (gradient): avatar, "Halo" (caption), user name (title), SearchField "Cari…" (tapping it → Cari tab with the search input focused).
2. **"Jelajahi Fitur Haven"**: a 4×2 grid of QuickAccessTiles. The hi-fi doesn't define the targets, so this mapping is an assumption:
   | Tile | Action |
   |---|---|
   | Bisa hari ini | Cari, with `availableToday=true` |
   | Ahli 24/7 | Cari, with chip "Konsultasi 24/7" on |
   | Promo | Cari, with chip "Promo Mahasiswa" on |
   | Khusus mahasiswa | L31 Verifikasi Mahasiswa (or the "verified" modal if already verified) |
   | Cari ahli | Cari |
   | Rating tertinggi | Cari, sorted by rating |
   | Riwayat konsultasi | Ruang Konsultasi tab, scrolled to Riwayat |
   | Bantuan | Profil, scrolled to FAQ |
3. **Assessment banner** (only if the assessment isn't done): `mascot-wave`, "Cek kesehatan mental supaya Haven bisa menyesuaikan layanan terbaik untukmu", button "Lakukan Asesmen 2 Menit" → L41.2.
4. **"Jadwal Konsultasi"**: the next upcoming paid session. "Konsultasi dengan {nama}", a relative label in `text.highlight` ("Konsultasi dalam 7 hari" / "Dimulai dalam 10 menit"), and the date/time on the right ("10 Jan, 8.00 WIB"). Tap → Ruang Konsultasi. Hide the section if there is none.
5. **"Butuh Psikolog Sekarang?"** with the subtitle "Rekomendasi terbaik sesuai kondisi kamu!": a horizontal carousel of ExpertMiniCards (photo, name + verified badge, ★ rating (count), up to 2 specialty tags, "Lihat Profil" → L51). Data: `GET /recommendations`.
6. **"Informasi Lainnya"**: banner card with image, "Cek kesehatan mentalmu dalam 5 menit", yellow button "Cek Sekarang" → assessment.
7. Navbar.

**Toast:** while the app is open and a paid session starts within 10 minutes, show the info toast "10 menit lagi ada konsultasi!" once per session.

### 6.4 L52 Katalog Layanan "Layanan Tersedia" (UT5.2, UT1.1, UT2.1)
- Header: title "Layanan Tersedia", SearchField "Cari…" (matches name and specialty), and a square filter icon button → Filter sheet.
- Quick filter chips (toggle, horizontal scroll): **"Konsultasi 24/7"**, **"Jadwal Terdekat"** (sorts by earliest available slot), **"Promo Mahasiswa"**.
- **ExpertCard** list: photo, name + verified badge, specialties joined by " | " ("Kecanduan | Keluarga"), mode icons ("Chat", "Video Call"), ★ "4.5 (200)", **"Jadwal Terdekat"** with the 3 nearest dates that have free slots as small chips ("Okt 11"; tap → L51 Appointment tab with that date preselected), price pill **"Rp300.000/sesi (1 jam)"** (`surface.priceTag`), primary sm button "Lihat Profil".
- **Filter bottom sheet** (title "Filter"), all chips:
  - **Kategori:** Semua · Psikolog · Psikiater
  - **Urutkan Berdasarkan:** Harga tertinggi · Harga terendah · Lama pengalaman · Rating
  - **Spesialisasi** (multi): Semua · ADHD · Autisme · Keluarga · Gender · Pernikahan · Tumbuh Kembang · Emosi · Adiksi · Anak
  - **Harga per Sesi:** a range slider from Rp50.000 to Rp2.000.000+, with the selected range shown live in `text.brand` ("Rp200.000 - Rp1.200.000")
  - **Pengalaman:** Semua · 1-2 thn · 2-5 thn · > 5 thn
  - **Waktu** (added; see §13 #4): Semua · Pagi · Siang · Malam · Akhir Pekan
  - CTA **"Lihat Layanan Tersedia"** applies the filters and closes the sheet. Show the active filter count on the filter icon.
→ `GET /experts?q=&category=&specialties=&minPrice=&maxPrice=&experience=&timeOfDay=&weekend=&sort=&chips=`

### 6.5 L51 Detail Psikolog (UT5.1–5.3)
- Large photo header on a gradient, "‹ Kembali" at the top-left.
- A white sheet overlaps the photo: **name + verified badge**, then the license number **"No. STR: 0417-21-2-1"** (label by expert type, see §13 #6). Make the license line tappable: a small sheet explains "Nomor ini dapat dicek di situs resmi {KTKI/HIMPSI}" (M3 feedback: make the license more prominent and verifiable).
- **SegmentedTabs: About · Appointment · Review.**
  - **About:** "Spesialisasi" chips (tap a chip → tooltip sheet with a one-line explanation, per M3 feedback), "Pengalaman" StatTiles on secondary-100: "100+ Jam Konseling", "3+ Tahun Pengalaman", "60+ Klien Terbantu".
  - **Appointment:** available modes (Chat / Video Call / Panggilan Suara with icons), price **"300rb" per sesi (1 jam)**, "Jadwal Konsultasi" DateNavigator + WeekStrip, "Slot Tersedia" SlotChips for the selected date. A selected slot carries over to Pemesanan.
  - **Review:** big "★ 4.5 /5.0", "200 reviews", review cards ("Anonymous", relative date, 5 stars, text), paginated.
- Floating primary CTA **"Pesan Konsultasi"** → L82 (with the selected date/slot if any).
→ `GET /experts/:id`, `GET /experts/:id/slots?date=YYYY-MM-DD`, `GET /experts/:id/reviews?cursor=`

### 6.6 L82 Pemesanan (UT8.2, S1 `validasiFormulirPendaftaran` + `pesanSlotKonsultasi`)
Scrolling form, header "‹ Pemesanan":
1. **"Ahli"** card: photo, name + badge, "No. STR …", ★ rating (count).
2. **"Tanggal Konsultasi"**: DateNavigator + WeekStrip.
3. **"Slot Tersedia"**: SlotChips. Selected = filled primary.
4. **"Konsultasi Anonim"** toggle, with the caption "Konsultasi anonim menjaga identitasmu demi kenyamananmu saat berkonsultasi". The default comes from Settings (BR-14).
5. **Promo card** (`mascot-student`): "Kamu Mahasiswa? Jangan lupa aktifkan diskon khusus!" + toggle "Gunakan Promo Mahasiswa".
   - If the user is **not verified** and turns it on, show the bottom sheet `mascot-sad` "Kamu belum terverifikasi sebagai mahasiswa", body "Verifikasi status mahasiswa hanya 5 menit untuk mendapatkan promo menarik", CTA "Verifikasi Status Mahasiswa" → L31. The toggle stays off until verification succeeds.
   - If verified, it turns on. If the "Gunakan Promo Mahasiswa Otomatis" setting is on, it starts on.
6. **"Mode Konsultasi yang Dipilih"**: radio list **Obrolan Chat / Panggilan Suara / Panggilan Video**. Only the expert's supported modes are enabled.
7. **"Deskripsi Singkat Masalah"**: TextArea, placeholder "Ceritakan masalahmu dengan singkat" (optional, ≤ 500 characters; prefilled from the assessment description if present).
8. CTA **"Pesan Konsultasi"** → `POST /bookings`.
   - **201** → L83.1.
   - **409 `SLOT_CONFLICT`** → danger toast "Slot ini baru saja dipesan orang lain. Silakan pilih slot lain.", refresh the slots, clear the selection.
   - **422** → inline field errors.

### 6.7 L31 Verifikasi Status Mahasiswa (UT3.1, FA-17)
Header "‹ Verifikasi Status Mahasiswa". Banner (`mascot-student`) "Aktifkan diskon khusus Mahasiswa & dapatkan potongan 20%!". Body: "Untuk proses verifikasi diskon mahasiswa, diperlukan bukti sebagai bagian dari Universitas (KTM, Transkrip, atau Jadwal Kuliah). Untuk perihal keamanan, baca **Syarat dan Ketentuan Haven.**"
Fields: "Nama", "Asal Universitas", "Bukti Pengguna Bagian dari Universitas" (hint "KTM, Transkrip, atau Jadwal Kuliah") with an outline button "Unggah Dokumen" and the hint "Unggah 1 dokumen, maksimal 10 MB." (jpg/png/pdf; show the file name after picking). Checkbox "Dengan ini saya menyetujui **S&K Haven.**" (required). CTA "Verifikasi Status".
→ `POST /me/student-verification` (multipart). On success, show the sheet `mascot-happy-small` "Status mahasiswamu sudah terverifikasi!", body "Kamu bisa menikmati promo mahasiswa sekarang.", CTA "Kembali ke Halaman Pemesanan" (or "Kembali" if not opened from booking).
**If already verified when opened:** show a verified state (badge + university + verified date) instead of the form. **Verification is done only once.**

### 6.8 Payment (UT8.3, S2/S3)
**L83.1 Pembayaran.** Header "‹ Pembayaran".
- **"Detail Pesanan"** card: photo, name, mode ("Panggilan Video"), "Anonim" if on.
- **"Rincian Pembayaran"** (example values from the hi-fi; real values come from BR-10): "Biaya Konsultasi Rp150.000", "Biaya Administrasi Rp20.000", "Diskon Mahasiswa 20% −Rp34.000" (in `text.highlight`; only if applied), divider, **"Total Rp136.000"**.
- **"Metode Pembayaran"** radio cards with logos: **Transfer Bank** (Bank BCA), **QRIS** (gopay, OVO, BCA + Lainnya), **Virtual Account Billing**, **E-Wallet** (DANA, gopay, OVO + Lainnya).
- **Sticky footer** on secondary-100: "Total Rp136.000", "Hemat Rp34.000", primary "Bayar" (disabled until a method is chosen).
→ `GET /bookings/:id/payment-summary`, then on "Bayar" → `POST /bookings/:id/invoice {method}` → L83.2.

**L83.2 Menunggu Pembayaran.** "Rincian Pembayaran" recap. For **QRIS**: QRIS logo, a QR rendered from the invoice payload, **"Selesaikan pembayaran dalam 15:00"** (bold countdown from `expiresAt`), primary "Unduh Kode QR" (view-shot → share/save), outline "Ganti Metode Pembayaran" (→ L83.1, cancels the invoice). For **other methods**, the same layout shows the method's destination instead of a QR: a VA number with a copy button, the bank account to transfer to, or an e-wallet "Buka aplikasi" stub.
- Poll `GET /payments/:invoiceRef` every 3s. **PAID** → L83.3. **EXPIRED** → sheet "Waktu pembayaran habis" + "Pilih Slot Lagi" (the slot was released, BR-09). **FAILED** → danger toast, stay on the screen.
- **Demo mode:** add a discreet dev strip at the bottom: "Simulasikan: Berhasil | Gagal" → `POST /dev/gateway/:invoiceRef/pay {outcome}`.

**L83.3 Pembayaran Berhasil.** Full gradient, "Pembayaran Berhasil!" (`text.brandStrong`), `mascot-celebrate`, caption "Terima kasih telah menyelesaikan transaksi! Jadwal konsultasi telah tercatat." Primary "Unduh Bukti Pembayaran" (expo-print PDF receipt → share), outline "Kembali ke Beranda". Also add a text link "Lihat Jadwal" → Ruang Konsultasi (from the M2 navigation diagram).

### 6.9 L22.1 Ruang Konsultasi (tab)
- Title "Ruang Konsultasi". DateNavigator + WeekStrip; days with sessions get a dot. Tapping a day filters the upcoming list to that day. "Semua" is the default.
- **Upcoming session cards:** "Konsultasi dengan Nadia, M.Psi.", date and time "23 November 2026, 23.00-24.00", mode icon + label, "Anonim" with a user icon.
  - **Within the join window (BR-13):** primary sm "Masuk ke Ruang Konsultasi" and a red caption "Dimulai dalam 10 menit" (or "Sedang berlangsung").
  - **Otherwise:** danger "Batalkan Jadwal" + danger-outline "Ganti Jadwal" (rules in BR-18).
- **"Riwayat Terbaru"**: SearchField "Cari…" plus HistoryCards (photo, date "28/08/2026", name, "Mode : Obrolan Chat", primary sm "Lihat Detail" → L53.2) and a **"Lihat semua"** link.
- Entering a session → `POST /bookings/:id/join`:
  - **Video** → L22.2.
  - **Voice** → L22.2 with the camera off by default; the call screen shows the expert's avatar instead of video.
  - **Chat** → straight to L91.2 (assumption: no camera preview for chat sessions).

### 6.10 L22.2 Ruang Tunggu
- Header: "‹" (leave the waiting room), "Ruang Tunggu {nama}", a small lock icon + "Terenkripsi End-to-End · Anonim" (drop "· Anonim" if not anonymous), and a yellow pill "Konsultasi dimulai **10 menit** lagi" (live). M3 feedback: make the E2E badge **larger and more prominent** than the lo-fi.
- A large rounded **camera preview** (expo-camera, front camera) with a flip-camera button at the top-left and `mascot-peek` at the top-right corner. Bottom overlay: camera toggle and mic toggle.
- Primary "Masuk Ruang Konsultasi" → `POST /sessions/:bookingId/consent {e2eAccepted:true}` (only the first time; FA-26) → L22.3.
- If camera permission is denied: show the placeholder "Kamera tidak aktif" plus a button to open settings. The user can still enter.

### 6.11 L22.3 Video Call Room
- Header overlay: expert name, "Terenkripsi End-to-End · Anonim", a timer pill (mm:ss since join).
- Full-bleed **expert feed placeholder**: the expert's photo, blurred and dimmed, with "Menghubungkan…" for 2–4s and then "connected" (just the photo). The user's **self-view** appears as a picture-in-picture at the bottom-right, with a flip button.
- Control bar (rounded, translucent): camera · mic · **chat** (→ L91.2) · "…" (sheet: "Info Sesi", "Laporkan Masalah") · **end** (red).
- End → confirmation sheet "Akhiri sesi sekarang?" with danger "Akhiri Sesi" / outline "Lanjutkan" → `POST /sessions/:bookingId/end` → L53.1.
- If the server closes the session (the expert ended it, or time ran out), show the toast "Sesi telah diakhiri oleh {nama}" → L53.1.

### 6.12 L91.1 Pesan (List Chat)
Title "Chat", SearchField "Cari…", list items: avatar, name (`text.brand`), last-message preview, time ("20:20"), status badge **Aktif** (success) / **Selesai** (navy). Tap → L91.2. Empty state: mascot + "Belum ada percakapan. Chat akan muncul setelah kamu memulai sesi."
→ `GET /me/chats`

### 6.13 L91.2 Chat Room
- Header (gradient): "‹", avatar, name, "Online", a small "Terenkripsi End-to-End · Anonim" label, timer pill (session time remaining or elapsed).
- **M3 feedback:** when the session is a video session, show a clear **"Kembali ke Video Call"** pill/button under the header.
- Bubbles: the expert's messages are on the left (primary-700 bubble, white text, avatar). The user's are on the right (neutral-100/primary-50 bubble, dark text). Each shows its time, and user bubbles show a single check (sent) or double check (read).
- Composer: emoji button, "Ketik pesanmu…", paperclip (attachment: pick an image and send it as an image bubble; if that's too costly, show the toast "Segera hadir"), round primary send button.
- Messages: `POST /sessions/:bookingId/messages`, poll `GET /sessions/:bookingId/messages?after=<id>` every 2s while the screen is focused.
- **Inactivity sheet (BR-19):** `mascot-annoyed`, title "**{Nama} tidak merespon?**", body "Kamu bisa melaporkan masalah ini dan konsultasi bisa dilanjutkan di lain waktu.", primary "Laporkan Ketidaktanggapan" → `POST /sessions/:bookingId/report-unresponsive` → toast "Laporan terkirim".
- If the session is **SELESAI**: read-only, with the composer replaced by a banner "Sesi telah berakhir" + "Lihat Ringkasan".

### 6.14 L53.1 Sesi Selesai + Ulasan (UT5.3)
Full gradient, "Konsultasi Selesai!", `mascot-celebrate`, caption "Terima kasih sudah berani bercerita!", primary sm "Lihat Ringkasan Konsultasi" (→ L53.2), 5-star input, TextArea "Tuliskan ulasan…", primary "Booking Lagi" (→ Cari tab), tonal "Kembali ke Beranda".
**Both bottom buttons submit the review first if a star rating was chosen** (`POST /bookings/:id/review`). Leaving the rating empty skips the review; reviews are optional.

### 6.15 L53.2 Detail Konsultasi (UT10.1, S6)
Header "‹ Detail Konsultasi". Key-value list: "Konselor : Nadia, M.Psi.", "Durasi : 30 menit" (actual duration), "Tanggal : 28/08/2026", "Mode : Chat". Then "**Ringkasan Masalah :**" with a paragraph, "**Saran Konselor :**" with a paragraph, and an outline "Booking Lagi". If the notes aren't ready: "Catatan dari konselor sedang disiapkan."
→ `GET /bookings/:id` (includes notes)

### 6.16 L84 Profil (UT8.4, F7.1)
- Gradient header: "‹ Profil" title and a **gear icon** (→ L71). Avatar, name ("Choso Kamo"), "@username".
- 3 StatTiles: "**10x** Riwayat Konsultasi", "**3** Histori Psikolog" (distinct experts), "**67** Hari Bergabung".
- **"Pertanyaan yang Sering Ditanyakan (FAQ)"** accordion:
  - "Apakah privasi saya aman dengan Haven?" Answer: write a short, honest one about anonymous mode and encrypted sessions. This is a prototype, so keep it general.
  - "Apakah saya dapat membatalkan atau mengubah jadwal konsultasi?" Answer: "Kamu dapat membatalkan atau mengubah jadwal konsultasi paling tidak 2x24 jam sebelum jadwal seharusnya. Jika kurang dari 2x24 jam, jadwal tidak bisa dipindahkan dan pembatalan konsultasi akan mengalami denda."
  - "Apa metode pembayaran yang diterima?" Answer: QRIS, Transfer Bank (BCA), Virtual Account, E-Wallet (DANA, GoPay, OVO).
- Primary "Hubungi Helpdesk" (a simple contact form → `POST /support/tickets`), outline "Laporkan Masalah" (same form, different type).
→ `GET /me`, `GET /me/stats`

### 6.17 L71 Pengaturan (UT7.1)
Header "‹ Pengaturan". Grouped list cards:
- **Profil:** "Edit Informasi Personal" (name, username, **display name for anonymous mode**), "Ganti Kata Sandi".
- **Aplikasi:** "Notifikasi" (stub), "Pusat Bantuan" (→ FAQ), "Tentang Haven" (stub page with mascot and version), toggle **"Gunakan Promo Mahasiswa Otomatis"**.
- **Privasi dan Keamanan:** "Privasi dan Keamanan" (stub), "Aktivitas Akun" (stub list of recent logins), toggle **"Aktifkan Mode Anonim"** with the caption "Berlaku otomatis untuk semua konsultasi berikutnya".
- Danger full-width **"Keluar"** → sheet `mascot-confused` "Keluar dari aplikasi Haven?", body "Kamu perlu masuk kembali dengan akunmu jika ingin mengakses fitur-fitur di Haven.", CTA "Keluar" → clear the token → L81.1.

Stub pages show the header, the mascot, and "Fitur ini segera hadir." → `PATCH /me/settings`, `PATCH /me`, `POST /me/password`

---

## 7. Business rules (single source of truth)

IDs in brackets refer to the LSTI deck: FA = filtered action, SC = service candidate, S = SoaML service contract.

- **BR-01 Login required.** The user must be authenticated before booking a slot. [S1 term 1]
- **BR-02 Registration.** Email or phone, then OTP (simulated), then name, then password. Google sign-in is mocked. [FA-01..03]
- **BR-03 Assessment.** Optional and skippable. It stores age, occupation, concern categories, and the optional description, and can be retaken; the latest one wins. [FA-04]
- **BR-04 Recommendation** [FA-06, SC-11 `susunRekomendasiAhli`]. Map concerns to specialties (editable constant):
  | Concern | Specialties |
  |---|---|
  | Frustrasi | Emosi |
  | Lelah | Emosi, Krisis Quarter-Life |
  | Butuh Teman Cerita | Emosi, Keluarga |
  | Overwhelmed | Emosi, Krisis Quarter-Life |
  | Panik | Emosi |
  | Sulit Bersosialisasi | Emosi, Autisme |
  | Kesulitan Akademik | Krisis Quarter-Life, ADHD |
  | Beban Kerja Tinggi | Krisis Quarter-Life, Emosi |

  Score = `10 × (number of matched specialties) + ratingAvg + (has a free slot within 48h ? 2 : 0) + (occupation looks like a student AND tarif ≤ Rp300.000 ? 2 : 0)`. Return the top 5. With no assessment, return the top-rated experts that have slots this week.
- **BR-05 Catalog filtering** [FA-07, FA-09].
  - Price applies to `tarif`. Experience buckets are 1–2, 2–5, and >5 years. Specialty matching is *any-of*.
  - Time of day: Pagi 06:00–11:59, Siang 12:00–17:59, Malam 18:00–23:59. Akhir Pekan is Saturday/Sunday. An expert matches if they have **at least one free future slot** in that window within the next 14 days.
  - "Konsultasi 24/7" = experts flagged `available24x7`.
  - "Jadwal Terdekat" = sort by earliest free slot.
  - "Promo Mahasiswa" = experts flagged `acceptsStudentPromo` (default true).
  - "Bisa hari ini" = has a free slot today.
- **BR-06 Slot visibility.** Only future slots with status `AVAILABLE` are shown. All times are **WIB (Asia/Jakarta)**. Slots last 60 minutes. [FA-08]
- **BR-07 Booking validation** [FA-10, SC-11 `validasiFormulirPendaftaran`, S1 term 2]. `expertId`, `slotId`, and `mode ∈ expert.modes` are required. `description` is ≤ 500 characters. `usePromo=true` requires a verified student, otherwise 422 `PROMO_NOT_ELIGIBLE`. The slot must belong to the expert and be in the future. Validate **before** saving any data.
- **BR-08 Atomic slot lock** [FA-12, FA-13, FA-14; S1 term 3; **this is the "prototype function" called out in the LSTI deck, p.39**].
  - In **one DB transaction**: conditionally update `Slot SET status='LOCKED' WHERE id=? AND status='AVAILABLE'`. If 0 rows changed → **409 `SLOT_CONFLICT`**. Otherwise create the Booking.
  - With Prisma, use `updateMany` with a status condition inside `$transaction` and check `count`.
  - Two concurrent requests for the same slot must produce exactly one 201 and one 409. Write a test for it.
- **BR-09 Unpaid hold** (assumption). A new booking is `AWAITING_PAYMENT` with `holdExpiresAt = now + 15 min`, matching the QR countdown. A sweeper (run on each request, or on an interval) sets expired bookings to `EXPIRED` and releases the slot back to `AVAILABLE`.
- **BR-10 Pricing** [FA-16, FA-18, SC-12 "Menghitung Total Biaya"]. `subtotal = tarif + ADMIN_FEE (Rp20.000)`, `discount = round(0.20 × subtotal)` if `usePromo` and the student is verified (else 0), `total = subtotal − discount`. Example: 150.000 + 20.000 = 170.000, minus 34.000 = **136.000**, which matches the hi-fi. Keep `ADMIN_FEE` and `STUDENT_DISCOUNT_RATE` as constants. Money is stored as **integer rupiah**.
- **BR-11 Student verification** [FA-17]. Name, university, a document (≤ 10 MB, jpg/png/pdf), and accepted S&K are required. Simulated approval: the status goes `PENDING` → `VERIFIED` after about 2s (or instantly through the dev menu). It is done once and persists, and L31 shows the verified state afterwards.
- **BR-12 Payment** [FA-19..25, S2, S3].
  - Creating an invoice calls the mock gateway, which returns `invoiceRef`, a method-specific `destination` (QR payload / VA number / account / deeplink), and `expiresAt`.
  - The client pays **outside Haven**. In the simulation, that's the dev "pay" action.
  - The gateway sends a **callback** to Haven's webhook. Haven then **re-verifies** the status with the gateway (S3 term 3) and only then, in one transaction: saves the Transaction, sets the Booking to `PAID`, and issues a receipt number.
  - **On failure, nothing changes** (S2 term 3). Callbacks must be **idempotent**.
- **BR-13 Session entry gate** [FA-27, FA-28, SC-13 `bukaSesiKonsultasi`, S4 terms 1 & 4]. Allowed only when the caller owns the booking, the booking is `PAID` (or already `IN_SESSION`), and `now ∈ [start − 30 min, end]`. Otherwise **403** with `code: NOT_OWNER | NOT_PAID | TOO_EARLY | ENDED`. The app shows the join button only inside the window, but the server is the authority.
- **BR-14 Consent and anonymity preference** [FA-26]. Before entering, record `e2eAcceptedAt` once per booking. `anonymous` is set per booking at booking time, and its default comes from the `defaultAnonymous` setting.
- **BR-15 Anonymous masking** [FA-29..31, S5 terms 1–2].
  - The profile forwarded to the expert (`GET /sessions/:id/client-profile`, the expert-side view used by the simulator and shown in the dev menu) contains: display name, age, occupation, assessment categories, and the booking description.
  - **If anonymous:** the display name is `client.displayName ?? "Anonim"`, and the real name, email, phone, and university are removed.
  - Experts can only fetch this for a booking that is scheduled and paid.
- **BR-16 Closing a session** [FA-35..37, S5]. A session closes when the user ends it, when the Ahli simulator ends it, or automatically at slot end. On close: status `COMPLETED`, `endedAt` saved, `durationMinutes` computed, room closed, and the **expert's notes** (summary + advice) saved and visible to the client.
- **BR-17 Reviews** [FA-38, FA-39, S6 term 2]. One per completed booking. Rating 1–5 is required to submit; text is optional (≤ 500 characters). Update `expert.ratingAvg` and `ratingCount` in the same transaction. Public review cards always show the author as **"Anonymous"**.
- **BR-18 Cancel and reschedule** (from the FAQ). If **≥ 48h** before start: cancel frees the slot (simulated refund, status `CANCELLED`), and reschedule moves to another free slot of the same expert (lock the new slot atomically, then release the old one). If **< 48h**: reschedule is disabled with an explanation; cancel is allowed after a warning sheet "Pembatalan kurang dari 2x24 jam akan dikenakan denda" (record `penaltyApplied: true`; no real money).
- **BR-19 Chat inactivity.** If the user's latest message has had no expert reply for `UNRESPONSIVE_AFTER_SEC` (default **600 s = 10 minutes**, user decision after Phase 4; the tests pin 60 s; for a demo set `UNRESPONSIVE_AFTER_SEC=60` or move the simulated clock with `POST /dev/clock {advanceMinutes: 11}`), show the inactivity sheet once per gap. Reports are stored.
- **BR-20 Reminder toast.** While the app is open, show the toast once when a paid session is ≤ 10 minutes away.
- **BR-21 Settings.** `autoStudentPromo` pre-enables the promo toggle at booking (only if verified). `defaultAnonymous` pre-enables the anonymous toggle.
- **BR-22 Server time.** All time-window decisions are made on the server using the **simulated clock** (§10). Responses include `serverNow` so the app can render countdowns without trusting the device clock.
- **BR-23 Tes Awal** (added after Phase 6). The pre-session test is required before the first join, for every mode. It is a screening, never a diagnosis.

**Booking status machine:** `AWAITING_PAYMENT → PAID → IN_SESSION → COMPLETED`, plus `AWAITING_PAYMENT → EXPIRED` and `PAID → CANCELLED`.

---

## 8. Data model (Prisma sketch)

This is a sketch: adjust names and types as needed, but keep the concepts.

```prisma
enum ExpertType   { PSIKOLOG PSIKIATER }
enum Mode         { CHAT VOICE VIDEO }
enum SlotStatus   { AVAILABLE LOCKED }
enum BookingStatus{ AWAITING_PAYMENT PAID IN_SESSION COMPLETED CANCELLED EXPIRED }
enum StudentStatus{ NONE PENDING VERIFIED }
enum PayMethod    { QRIS BANK_TRANSFER VIRTUAL_ACCOUNT EWALLET }
enum InvoiceStatus{ PENDING PAID FAILED EXPIRED CANCELLED }
enum Sender       { CLIENT EXPERT SYSTEM }

model User {            // SC-01 account + credentials
  id String @id @default(cuid())
  email String? @unique
  phone String? @unique
  passwordHash String
  googleSub String? @unique
  createdAt DateTime @default(now())
  client Client?
}

model Client {          // SC-04 client data
  id String @id @default(cuid())
  userId String @unique
  name String
  username String @unique
  displayName String?           // used when anonymous
  avatarUrl String?
  age Int?
  occupation String?
  concerns String?              // JSON array of concern labels
  concernNote String?
  assessmentDoneAt DateTime?
  studentStatus StudentStatus @default(NONE)
  university String?
  studentProofPath String?
  studentVerifiedAt DateTime?
  defaultAnonymous Boolean @default(false)
  autoStudentPromo Boolean @default(false)
}

model Expert {          // SC-02
  id String @id @default(cuid())
  type ExpertType
  name String                    // "Nadia, M.Psi."
  licenseNo String               // STR (psikiater) / SIPP (psikolog)
  photoUrl String?
  bio String?
  specialties String             // JSON array
  modes String                   // JSON array of Mode
  tarif Int                      // rupiah per 60-min session
  yearsExperience Int
  counselingHours Int
  clientsHelped Int
  ratingAvg Float @default(0)
  ratingCount Int @default(0)
  available24x7 Boolean @default(false)
  acceptsStudentPromo Boolean @default(true)
}

model Slot {            // SC-03
  id String @id @default(cuid())
  expertId String
  startAt DateTime
  endAt DateTime
  status SlotStatus @default(AVAILABLE)
  @@unique([expertId, startAt])
  @@index([expertId, startAt, status])
}

model Booking {         // SC-05 "Pendaftaran"
  id String @id @default(cuid())
  clientId String
  expertId String
  slotId String @unique
  mode Mode
  anonymous Boolean
  description String?
  usePromo Boolean
  status BookingStatus @default(AWAITING_PAYMENT)
  holdExpiresAt DateTime?
  e2eAcceptedAt DateTime?
  joinedAt DateTime?
  endedAt DateTime?
  durationMinutes Int?
  penaltyApplied Boolean @default(false)
  createdAt DateTime @default(now())
}

model Invoice {         // SC-06 (mock gateway side)
  ref String @id
  bookingId String
  method PayMethod
  amount Int
  destination String             // QR payload / VA no / etc.
  status InvoiceStatus @default(PENDING)
  expiresAt DateTime
}

model Transaction {     // SC-07
  id String @id @default(cuid())
  bookingId String @unique
  invoiceRef String @unique
  method PayMethod
  tarif Int
  adminFee Int
  discount Int
  total Int
  paidAt DateTime
  receiptNo String @unique
}

model Message {         // SC-08
  id Int @id @default(autoincrement())
  bookingId String
  sender Sender
  body String?
  imagePath String?
  readAt DateTime?
  createdAt DateTime @default(now())
}

model SessionNote {     // SC-09
  bookingId String @id
  summary String                 // "Ringkasan Masalah"
  advice String                  // "Saran Konselor"
  createdAt DateTime @default(now())
}

model Review {          // SC-10
  id String @id @default(cuid())
  bookingId String @unique
  expertId String
  rating Int
  text String?
  createdAt DateTime @default(now())
}

model Report {          // unresponsive reports + support tickets
  id String @id @default(cuid())
  clientId String
  bookingId String?
  type String                    // UNRESPONSIVE | HELPDESK | PROBLEM
  body String?
  createdAt DateTime @default(now())
}
```

SQLite has no native enums or arrays in older Prisma setups. If needed, store them as strings or JSON strings and validate with zod at the boundary.

---

## 9. API contract

- Base URL: `/api`. JSON everywhere, except the student proof upload (multipart).
- Auth: `Authorization: Bearer <token>`.
- Errors: `{ "error": { "code": "SLOT_CONFLICT", "message": "…", "fields"?: { … } } }`, with HTTP 400/401/403/404/409/422.
- Every response includes the header `x-server-now` (ISO). Lists use `?cursor=`.

| Method & path | Purpose | Service mapping (LSTI) |
|---|---|---|
| `POST /auth/register/start` `{identifier}` | Start registration and send the OTP (demo returns `devCode`) | S1 `aksesLayanan`, SC-01 |
| `POST /auth/register/verify-otp` `{identifier, code}` | Returns `registrationToken` | SC-01 |
| `POST /auth/register/complete` `{registrationToken, name, password}` | Creates User and Client, returns `token` | FA-01, FA-03 |
| `POST /auth/login` `{identifier, password}` | Returns `token` | FA-02, FA-03 |
| `POST /auth/google` `{mockAccountId}` | Mock sign-in | SC-01 |
| `GET /me` · `PATCH /me` · `POST /me/password` | Profile | SC-04 |
| `PUT /me/assessment` | Save the assessment | FA-04 |
| `GET /me/stats` | Counts for the Profil tiles | SC-05 |
| `PATCH /me/settings` `{defaultAnonymous?, autoStudentPromo?}` | Settings | SC-04 |
| `POST /me/student-verification` (multipart) · `GET /me/student-verification` | Student verification | FA-17, SC-04 |
| `GET /recommendations` | Top experts for the user | S1 `susunRekomendasiAhli`, SC-11 + SC-02 |
| `GET /experts` (filters, §6.4) | Catalog | FA-05, FA-07 |
| `GET /experts/:id` | Detail (incl. stats, nearest dates) | FA-05 |
| `GET /experts/:id/slots?date=&timeOfDay=` | Free slots | FA-08, FA-09 |
| `GET /experts/:id/reviews` | Reviews | SC-10 |
| `POST /bookings` `{expertId, slotId, mode, anonymous, usePromo, description}` | Validate + atomic lock + create | S1 `validasiFormulirPendaftaran` + `pesanSlotKonsultasi`, FA-10..14 |
| `GET /me/bookings?scope=upcoming\|history&q=` | Lists for Ruang Konsultasi | FA-15 |
| `GET /bookings/:id` | Detail incl. notes | FA-15, S6 `ambilCatatanSaran` |
| `POST /bookings/:id/cancel` · `POST /bookings/:id/reschedule {slotId}` | BR-18 | SC-05, SC-03 |
| `GET /bookings/:id/payment-summary` | Price breakdown | S2 `siapkanPembayaran`, FA-16, FA-18 |
| `POST /bookings/:id/invoice` `{method}` | Create an invoice through the mock gateway | S2 `buatTagihanKonsultasi`, S3 `buatTagihan`, FA-19, FA-20 |
| `GET /payments/:invoiceRef` | Poll status | S2 `selesaikanPembayaran` |
| `POST /webhooks/payment` | Callback from the mock gateway → verify → mark paid | S3 `terimaNotifikasi` + `verifikasiStatusPembayaran`, FA-21..25 |
| `GET /payments/:invoiceRef/receipt` | Receipt data | FA-25 |
| `POST /bookings/:id/join` | Gate check, marks `IN_SESSION`, returns `{room, endsAt}` | S4 `bukaSesiKonsultasi`, FA-27, FA-28, FA-32, FA-33 |
| `POST /sessions/:bookingId/consent` `{e2eAccepted}` | Record consent | FA-26 |
| `GET /sessions/:bookingId/messages?after=` · `POST …/messages` | Chat | S4 `teruskanPesan`, FA-34 |
| `POST /sessions/:bookingId/end` | Close + notes | S5 `tutupSesiKonsultasi`, FA-35..37 |
| `GET /sessions/:bookingId/client-profile` | Expert-side view (masked if anonymous) | S5 `teruskanProfilKlien`, FA-29..31 |
| `POST /sessions/:bookingId/report-unresponsive` | BR-19 | — |
| `POST /bookings/:id/review` `{rating, text?}` | Review | S6 `catatUlasanSesi`, FA-38, FA-39 |
| `GET /me/chats` | Chat list | SC-08 |
| `POST /support/tickets` | Helpdesk / report a problem | — |
| `/dev/*` | Simulation controls (§10); **demo mode only** | — |

---

## 10. Simulation layer and demo controls

These run in the server under `server/src/sim/`. They're enabled only when `DEMO_MODE=1`.

- **Clock.** `clock.now()` = real time + `offsetMinutes`. Use it everywhere; never call `new Date()` directly in business logic. `POST /dev/clock {offsetMinutes}` / `{advanceMinutes}`.
- **Mock payment gateway.** An in-process module that owns the `Invoice` table and acts as the external provider. `createInvoice()` returns a method-specific destination: a QRIS payload string, a random 16-digit VA number, "BCA 123-456-7890 a.n. PT Haven Sehat Indonesia", or an e-wallet deeplink text.
  `POST /dev/gateway/:ref/pay {outcome: 'success'|'fail'}` sets the gateway state, then makes an **HTTP call to Haven's own `/webhooks/payment`**. Keeping that boundary real makes S3 visible in the code. Invoices expire at `expiresAt`.
- **Ahli simulator.** It reacts to session events:
  - On `join`: the expert "connects" after 2–4s.
  - On a client chat message: after 2–6s, it replies with a short, empathetic Indonesian line drawn from a small pool, picked by the concern categories where possible. Examples: "Terima kasih sudah cerita, aku dengerin ya.", "Boleh ceritakan lebih lanjut apa yang paling bikin kamu kepikiran?" Keep the pool tasteful and supportive, and never give diagnoses.
  - The `unresponsive` flag stops replies so the BR-19 sheet can be demoed.
  - On close: it writes `SessionNote` from a template, using the description/concerns as the summary plus 2–3 general, gentle self-care suggestions as advice.
  - `POST /dev/sessions/:bookingId/expert-end` ends the session as the expert.
- **OTP.** Always `1234` in demo mode. The response includes `devCode`.
- **Student verification.** Auto-approves after about 2s. `POST /dev/me/verify-student` approves instantly.
- **App dev menu `/dev`.** Open it by long-pressing the Profil avatar, or with a small floating "DEV" button when `EXPO_PUBLIC_DEMO_MODE=1`. Actions:
  - Reset & reseed DB
  - Advance clock +5m / +30m / +1d, reset clock
  - "Buat sesi mulai 10 menit lagi" (creates a PAID booking for the demo user)
  - Simulate payment success/fail for the pending invoice
  - Toggle expert unresponsive
  - End the current session as the expert
  - Verify student instantly
  - Show the expert-side client profile for a booking (demonstrates BR-15)
  - Open `/dev/components`

---

## 11. Seed data

All seeded times are **relative to seed time**, so a fresh seed always demos well.

- **Demo client:** "Choso Kamo", `@almchosokamo`, email `choso@haven.id`, phone `081234567890`, password `haven123`. Age 20, occupation "Mahasiswa", concerns [Overwhelmed, Kesulitan Akademik], **student NOT verified** (so the promo flow can be demoed). Joined 67 days ago.
- **Mock Google account:** "Putri Demo" `putri.demo@gmail.com` (creates a fresh account so onboarding can be shown).
- **Experts** (8; photos are placeholders until exported). Tarif values deliberately span the filter range:
  | Name | Type | License | Specialties | Modes | Tarif | Exp (yrs) | Flags |
  |---|---|---|---|---|---|---|---|
  | Nadia, M.Psi. | Psikolog | 0417-21-2-1 | Adiksi, Keluarga, Gangguan Makan, Krisis Quarter-Life | Chat, Video | 300.000 | 3 | — |
  | Nanami, M.Psi., Psikolog | Psikolog | SIPP sample | ADHD, Autisme, Emosi | Chat, Video | 250.000 | 5 | — |
  | Dewi Lestari, M.Psi., Psikolog | Psikolog | SIPP sample | Emosi, Pernikahan, Keluarga | Video, Voice | 200.000 | 7 | — |
  | Amerta, M.Psi., Psikolog | Psikolog | SIPP sample | Emosi, Gender, Krisis Quarter-Life | Chat, Voice, Video | 150.000 | 2 | available24x7 |
  | Sekar Ayu, M.Psi., Psikolog | Psikolog | SIPP sample | Emosi, Krisis Quarter-Life | Chat, Video | 120.000 | 1 | student-friendly |
  | Bima Prasetya, M.Psi., Psikolog | Psikolog | SIPP sample | Tumbuh Kembang, Anak, ADHD | Video | 350.000 | 9 | — |
  | Yoga Aditya, M.Psi., Psikolog | Psikolog | SIPP sample | Pernikahan, Keluarga | Video, Voice | 450.000 | 6 | weekend slots |
  | dr. Rania Putri, Sp.KJ | Psikiater | STR sample | Adiksi, Emosi, ADHD | Video | 1.200.000 | 10 | — |
- **Slots:** next 14 days, 60-minute blocks. Each expert gets a realistic pattern: mornings, afternoons, evenings 19:00–22:00 (needed for UT1.1), weekends for some, and late-night 22:00–24:00 for the 24/7 expert. Mark about 25% as LOCKED so the calendar looks real.
- **Reviews:** 5–8 per expert, ratings mostly 4–5, short, believable Indonesian texts. Compute `ratingAvg`/`ratingCount` from them, and optionally add a `baseRatingCount` so the cards can show "(200)".
- **Demo client's bookings:**
  1. COMPLETED with Nadia, chat, 30 min, about 2 months ago. Notes — summary: "Merasa galau tentang hubungan dan sering merasa tidak disayang; sulit melepaskan." Advice: "Lebih sayang terhadap diri sendiri. Mulai meminta bantuan orang lain untuk berbicara dengan pasangan terkait masalah ini." Also a review and a short chat transcript.
  2. COMPLETED with Sekar Ayu, chat, about 3 weeks ago, with notes.
  3. **PAID** with Nadia, video, anonymous, **starting 10 minutes after seed**, so the join flow works immediately.
  4. PAID with Amerta, video, starting in about 7 days, so cancel/reschedule can be demoed.

---

## 12. Build plan (phases with acceptance criteria)

> **Status:** Phases 0–6 ✅ done, Phase 7 ⬜ to do. See "Build status" at the top of this file.

**Phase 0: Foundations** ✅
Monorepo, Expo app with expo-router and TypeScript, fonts loaded, **theme tokens generated from the Figma variables** (§4, fallback values in §4.2), safe areas, core components (§4.7) built from their Figma components and shown on `/dev/components`, mascot and icon assets exported. Server skeleton with `/api/health`, Prisma + SQLite, `db:reset`.
✅ The app runs in Expo Go on a real phone, reaches the server over LAN, and the component gallery matches p.88–89.

**Phase 1: Server core** ✅ (89 tests, all the ✅ cases below are covered)
Schema, seed, clock, auth, experts, slots, recommendations, bookings (BR-07/08/09), pricing (BR-10), mock gateway + webhook (BR-12), session gate (BR-13), messages, end/notes, reviews, masking (BR-15).
✅ `vitest` passes:
- concurrent double booking gives one 201 and one 409
- pricing example = 136.000
- hold expiry releases the slot
- join window boundaries (−31 min → 403, −30 min → OK, after end → 403)
- payment failure changes nothing, and a duplicate callback is idempotent
- the anonymous profile hides the real name and contacts
- a review updates `ratingAvg`

**Phase 2: Auth and assessment screens** (L81.x, L41.x) and the route guard. ✅
✅ A new user can register with OTP 1234, complete or skip the assessment, and land on Beranda. Logout/login works.

**Phase 3: Discover** (tabs shell + navbar, L42, L52 + Filter, L51). ✅
✅ Every filter and sort changes results correctly. License, rating, and reviews are 1 tap from the catalog.

**Phase 4: Book and pay** (L82, L31, L83.1–3). ✅
✅ The booking flow takes ≤ 5 steps. The promo gate works. A slot conflict shows the toast. The QR countdown and expiry work. Simulated pay leads to the success screen and the receipt PDF can be shared.

**Phase 5: Attend** (L22.1, L22.2, L22.3, L91.1, L91.2, L53.1, L53.2). ✅
✅ The seeded session can be joined. Camera preview and flip work. Video ⇄ chat switching keeps the timer. The expert replies. The inactivity sheet appears with the unresponsive flag. Ending leads to the review, notes are visible in Detail, and cancel/reschedule follows BR-18.

**Phase 6: Account and polish** ✅ (L84, L71, stubs, toasts, empty/error/loading states, dev menu), then a visual pass against p.91–105 and Figma.
✅ The anonymous default and auto-promo settings propagate to Pemesanan. Logout uses the confirmation sheet.

**Phase 7: Acceptance run.** ⬜ **NEXT**: start here. Walk through the **7 M3 test scenarios** (M4 deck p.66–67) on a device and note any failures:
1. Register + assessment (or skip) → Beranda
2. Find the right psychologist: recommendation/profile, license/badge, rating + reviews
3. Find an evening slot within budget using the filters
4. Book + anonymous + student discount + pay → success
5. Attend: Ruang Konsultasi → waiting room (E2E info) → video → chat → end
6. After the session: rate/review, open the detail, read the advice
7. Turn on anonymous-by-default in Settings

Plus: demonstrate the **S1 double-booking rejection** with two devices, or with the dev menu plus a second account.

---

## 13. Known inconsistencies and decisions already made

| # | Issue in the sources | Decision |
|---|---|---|
| 1 | Nadia's price is "300rb / Rp300.000/sesi" in Catalog and Detail, but "Biaya Konsultasi Rp150.000" in Payment. | Prices are data-driven from `expert.tarif`. The Payment mock values are just an example. |
| 2 | The hi-fi mixes 2025 and 2026 dates; one card says "23.00-23.00". | Use real dates from data; slots are 60 minutes. |
| 3 | M3 planned to move the breadcrumbs to the bottom, but the hi-fi keeps them at the top (lowered below the notch) next to a back button. | Follow the hi-fi: ProgressDashes at the top, below the safe area. |
| 4 | UT1.1/GA-13 require filtering by time (evening/weekend), and the M3 fix list says "add date & time chips", but the hi-fi filter has no time section. | Add a **"Waktu"** chip group to the Filter sheet (§6.4) in the same style. Tell the user. |
| 5 | The M2 chat pop-up had "Laporkan" + "Jeda Sesi"; the hi-fi bottom sheet only has "Laporkan Ketidaktanggapan". | Follow the hi-fi (report only). |
| 6 | The glossary says a Psikolog holds a **SIPP** and a Psikiater an **STR**, but the hi-fi shows "No. STR" for a psychologist. | Label by type: "No. SIPP" for psikolog, "No. STR" for psikiater. **Confirmed by the user** (see #25). |
| 7 | The Profil screen is **L16** in M2 and **L84** in M4. | Use L84. |
| 8 | The LSTI contract says "Total = tarif", but M4 adds "Biaya Administrasi Rp20.000". | Follow M4 (BR-10). |
| 9 | What happens to unpaid bookings isn't specified. | 15-minute hold, then expire and release the slot (BR-09). |
| 10 | Some hex values are sampled, not exact. | Use the Figma variables via MCP; §4.2 is the fallback. |
| 11 | Qanelas Soft licensing. | Use the team's files if available, otherwise fall back to Nunito. |
| 12 | The Beranda quick-access targets aren't defined. | Use the mapping in §6.3. |
| 13 | Chat- and voice-mode entry isn't specified (the waiting room is camera-centric). | Chat goes straight to the Chat Room; voice uses the waiting room with the camera off. |
| 14 | The hi-fi sample review text is placeholder-silly. | Write realistic, respectful seed reviews. |
| 15 | Figma's "Button primary" is yellow and "Button secondary" is blue; this document says the opposite. | Visuals follow Figma exactly; the code keeps the handoff names (`primary` = blue, `secondary` = yellow). |
| 16 | Intro CTA copy: Figma says "Isi Asesmen 2 Menit", §6.2 says "Lakukan Asesmen 2 Menit"; the OTP title has the typo "Masukan". | Use Figma's "Isi Asesmen 2 Menit" on the intro splash (the Beranda banner button says "Lakukan Asesmen 2 Menit", as in Figma); title is "Masukkan Kode OTP". |
| 17 | L05 (assessment intro) and the "Terima Kasih sudah Berbagi" screen are the two "Splash" frames, each a start/end pair for a Smart Animate transition with no keyframe data. | `SplashScene` animates from the start state to the end state (circle expands, mascot rises while shrinking, text fades in). |
| 18 | The filter sheet has no time-of-day group (see #4). | Added **Waktu** chips (Semua/Pagi/Siang/Malam/Akhir Pekan) in the same style, plus a small "Atur ulang" link in the sheet header. |
| 19 | Beranda tile targets (§6.3) point to screens that do not exist yet. | Tiles open Cari with a preset filter; "Khusus mahasiswa" and the promo banner open L31 (since Phase 4). |
| 20 | A paid invoice's 15-minute expiry can outlast the booking's 15-minute hold. | Creating an invoice extends `holdExpiresAt` to the invoice's expiry (server, `payment-flow.ts`). |
| 21 | `Booking.slotId` was `@unique` in §8, so an expired/cancelled booking blocked the slot forever. | Now a normal index; exclusivity comes from the atomic `LOCKED` update (BR-08), covered by the concurrency tests. |
| 22 | §2 suggests `@gorhom/bottom-sheet`. | `BottomSheet` and `FilterSheet` use RN `Modal` (no gesture/native dependency risk). Swap later only if drag-to-dismiss is wanted. |
| 23 | §2 suggests a multi-slider library. | `RangeSlider` is a pure-JS PanResponder slider (Expo Go safe). |
| 24 | Only one real expert photo exists in the design. | Nadia has it; all others use the design's placeholder image (served from `server/public`). |
| 25 | License label (#6): the Figma frames show "No. STR" for psychologists. | **Confirmed by the user: keep "No. SIPP"** for psikolog and "No. STR" for psikiater (`licenseLabel` from `services/experts.ts`). The Figma "No. STR" on psychologist cards is an intentional deviation. |
| 26 | The Figma payment screen has no states for VA / transfer / e-wallet, failure, or expiry. | Built from §6.8 in the same card style; QRIS follows Figma L16 exactly. |
| 27 | Figma modal "Batalkan konsultasi?" (883:2834) reuses the "Hapus akun" body and button. | Title kept; body "Jadwal konsultasimu dengan … akan dibatalkan dan slotnya dilepas.", button "Batalkan Konsultasi". |
| 28 | Session timer: counted up in Phase 5. | User decision: counts down from 60:00 and turns red at ≤ 10 minutes. |

**Recommended addition (ask the user first):** Haven targets people who may be in distress, and the "Suicidal Thought" specialty appears in the hi-fi. Consider a small, non-intrusive "Butuh bantuan darurat?" entry in Pusat Bantuan/FAQ that points to Indonesian crisis resources. **Don't add it without the user's OK**, since it isn't in the design.

---

## Appendix A: Source page index

**`K02_T06_M4_Haven.pdf`** (136 pages, 16:9)
- **M1 (requirements):** 1–29. Problem & research 2–8 · solution 9 · personas 10–11 · user goals UG1–UG10 12–13 · process flow 14 · scenarios 15–17 · user tasks UT1–UT10 18–25 · functionalities F1.1–F7.1 26–27 · usability goals 28 · UX goals 29
- **M2 (lo-fi):** 30–63. Screen ↔ user-task mapping 31–39 · **navigation diagram 40** · screen descriptions with components and buttons 41–63
- **M3 (lo-fi testing):** 64–83. Method 65 · **test scenarios 66–67** · per-screen findings 68–81 · fix list 82 · results 83
- **M4 (hi-fi):** 84–135. **Design system 85–89** (colors/type 85, type scale 86, spacing/shadow/grid 87, icons/buttons/chips 88, fields/modals/navbar/toasts 89) · Figma link 90 · **hi-fi screens with principles 91–105** · lo-fi → hi-fi change notes 106–135

**`K02_T05_Deliv2_Presentasi_Haven.pdf`** (53 pages)
- **D1:** concern → solution 2–4 · granular actions GA-01..65 and filtering 5–8 · agnostic/non-agnostic 9–10 · service candidates SC-01..13 11–14 · encapsulation (logic, data, I/O per SC) 15–21 · service classification 22–23 · composition layers 24 · sequence diagrams SC-11/12/13 25–27
- **D2:** glossary 29 · BPMN 30–31 · service interfaces S1–S6 32–37 · participant diagram 38 · sequences S1–S6 39–44 · **service contracts with terms S1–S6 45–50** · service architecture 51 · "Prototype" slide 52 (empty; this build fills it)

## Appendix B: Glossary (Indonesian → code)

| UI / domain term | Code name | Note |
|---|---|---|
| Klien / Pasien / Pengguna | `Client` | The app user |
| Ahli (Psikolog / Psikiater) | `Expert` (`type`) | A psychologist can't prescribe; a psychiatrist (Sp.KJ) can |
| Pendaftaran konsultasi | `Booking` | |
| Asesmen awal | `assessment` | Age, occupation, concerns, note |
| Slot jadwal | `Slot` | 60 minutes, WIB |
| Mode konsultasi: Obrolan Chat / Panggilan Suara / Panggilan Video | `Mode.CHAT / VOICE / VIDEO` | |
| Mode anonim | `anonymous`; `displayName` | The glossary calls it `namaTampil` |
| Tagihan | `Invoice` | Owned by the mock gateway |
| Transaksi / Bukti bayar | `Transaction` / `receiptNo` | |
| Lunas | `PAID` | |
| Ruang Konsultasi / Ruang Tunggu | sessions tab / waiting room | |
| Catatan & saran | `SessionNote.summary / advice` | "Ringkasan Masalah" / "Saran Konselor" |
| Ulasan / Rating | `Review` | |
| Diskon/Promo Mahasiswa | `usePromo`, `studentStatus` | 20% |
| Terenkripsi End-to-End | (UI label only) | |

## Appendix C: Formatting helpers
- **Currency:** `Rp150.000` (dot thousands separator, no decimals, no space). Short form on Detail: `300rb`. Write a small formatter rather than relying on `Intl` in Hermes.
- **Dates (WIB, `id` locale):** "Senin, 12 Januari 2025" (date navigator) · "10 Jan, 8.00 WIB" (home card) · "28/08/2026" (history) · "23 November 2026, 23.00-24.00" (session card) · day labels "Sen Sel Rab Kam Jum Sab Min".
- **Relative:** "Dimulai dalam 10 menit", "Konsultasi dalam 7 hari", "Kemarin, 14.00" (review cards; the hi-fi shows the English "Yesterday, 14.60 PM", which is a placeholder).
