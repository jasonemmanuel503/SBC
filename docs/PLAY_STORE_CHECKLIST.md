# Google Play Store Release Checklist (EN & FR)

Use this checklist to move **Savannah School Platform** (`cm.savannah.school`) from closed testing with 5–10 real teachers to public production.

## 1. Play Console & Signing
- [ ] Create Google Play Developer account (organization account recommended).
- [ ] Enroll in **Google Play App Signing** and upload your signed `.aab` built with your upload keystore.
- [ ] Confirm **targetSdkVersion** meets Google Play's current required API level (API 35+).
- [ ] Confirm **Privacy Policy URL** points to your live hosted `/privacy-policy.html`.

## 2. Bilingual Store Listing

### English (`en-US` / `en-GB`)
- **App name:** Savannah School Platform
- **Short description (≤ 80 chars):** Bilingual Cameroon school app for marks, attendance, reports & parent fees.
- **Full description:**
  Savannah School Platform helps secondary, primary, and nursery schools in Cameroon manage marks, attendance, lesson logs, official bilingual report cards, payroll, and school fees in one offline-ready workspace. Teachers record marks and attendance even without internet—everything syncs automatically when connectivity returns. Principals and Vice Principals review mark sheets, verify lessons, and publish official results. Parents track only their linked children, view published grades, receive optional EN/FR WhatsApp reminders, and pay tuition via Futura Pay, MTN MoMo, Orange Money, or AFG Bank with instant PDF receipts.

### Français (`fr-FR`)
- **Nom de l'application :** Savannah School Platform
- **Description courte (≤ 80 car.) :** Gestion scolaire bilingue Cameroun : notes, présences, bulletins et frais.
- **Description complète :**
  Savannah School Platform accompagne les établissements secondaires, primaires et maternels du Cameroun pour la gestion des notes, présences, cahiers de textes, bulletins officiels bilingues, paie et frais de scolarité, même hors ligne. Les enseignants saisissent leurs notes et appels sans connexion : la synchronisation s'effectue automatiquement au retour du réseau. Les parents suivent uniquement leurs propres enfants, consultent les résultats publiés, gèrent leurs rappels WhatsApp (EN/FR) et règlent la scolarité via Futura Pay, MTN MoMo, Orange Money ou AFG Bank avec reçus PDF officiels.

## 3. Screenshots (Real App Captures)
Capture at least 4 phone screenshots (`1080×1920`) and 2 tablet screenshots from the real app:
1. Landing / Login screen (EN & FR switcher visible)
2. Teacher Marks & Attendance sheet (showing Offline saved badge)
3. Official A4 Bilingual Report Card preview with QR verification
4. Parent Portal (fee balances, payment overlay, PDF receipt)
5. Accountant Fees Ledger & Reconciliation view

## 4. Data Safety Form Answers
- **Collects or shares user data?** Yes — collects only; **never sells or shares with ad networks**.
- **Encrypted in transit?** Yes (HTTPS/TLS enforced; `cleartext: false`).
- **Account deletion available?** Yes — via school Principal or `privacy@savannahschool.cm`.
- **Data types declared:**
  - *Personal info:* Name, phone number, optional email (App functionality, account activation & opt-in reminders).
  - *Photos & videos:* Optional staff/student portraits and school logo uploaded by school admin.
  - *Financial info:* Payment references/amounts/receipt numbers only (no Mobile Money PINs or card numbers stored).
  - *Children's data:* Student educational records processed strictly under school authority (no advertising, no profiling, no third-party tracking).

## 5. Content Rating & Target Audience
- Complete IARC content rating questionnaire (expected: **Everyone / PEGI 3**).
- Declare app as a **School Management Tool** intended primarily for educators, school administrators, and parents/guardians.

## 6. Closed Testing → Production Rollout
- [ ] Upload `app-release.aab` to **Closed testing** track.
- [ ] Invite **5 to 10 real teachers** (include at least 2 low-end Android phones on 3G/intermittent data).
- [ ] Run real classroom usage for at least **14 days** (test offline marks, attendance, WhatsApp opt-out, and PDF downloads).
- [ ] Resolve any crash reports / feedback from monitoring before promoting to **Production** (start at 20% staged rollout, then 100%).
