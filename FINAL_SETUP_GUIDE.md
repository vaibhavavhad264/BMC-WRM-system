# Final Setup & Operations Guide

## 1. Prerequisites
- **Node.js** `v20+` (verified on `v24.14.0`)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/mumbai_wrms`)

---

## 2. Startup Commands (`C:\Water resource managment system`)

1. **Install dependencies** (if not already installed):
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
2. **Seed reference data & default role accounts** (idempotent — safe on existing DB):
   ```bash
   npm run seed
   ```
3. **Start Backend API (`:5000`) + Frontend (`:5173`)**:
   ```bash
   npm run dev
   ```
   Open **http://localhost:5173** in your browser.

4. **Run Automated Tests & Translation Validation**:
   ```bash
   npm test
   ```
5. **Run Production Frontend Build**:
   ```bash
   npm run build
   ```

---

## 3. Required Backend Environment Variables (`server/.env`)

*(Never commit `server/.env` or expose values in frontend code.)*

- **Core & Database:** `PORT`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `APP_NAME`, `APP_BASE_URL`
- **Weather (Open-Meteo — Active, Free, No Key Needed):** `WEATHER_ENABLED=true`, `WEATHER_PROVIDER=open-meteo`, `WEATHER_CACHE_MINUTES=15`, `WEATHER_TIMEZONE=Asia/Kolkata`
- **Email (Brevo):** `EMAIL_ENABLED`, `BREVO_API_KEY` *(must be a `xkeysib-...` REST API key)*, `EMAIL_FROM_NAME`, `EMAIL_FROM_ADDRESS`
- **SMS (Twilio):** `SMS_ENABLED`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `SMS_DAILY_CAP` *(default `20`)*
- **Language:** `DEFAULT_LANGUAGE=en`, `SUPPORTED_LANGUAGES=en,hi,mr`

---

## 4. Test Accounts & Login Instructions

All 3 role accounts are also available as one-click fill buttons on `/login`:

| Role | Email | Password | Default Redirect |
|---|---|---|---|
| **Citizen** | `aarav.mehta@citizen.demo` | `Demo@123` | `/dashboard` |
| **Water Dept. Officer** | `priya.kulkarni@waterdept.demo` | `Demo@123` | `/dashboard` |
| **Administrator** | `admin@mumbaiwrms.demo` | `Admin@123` | `/admin` |

---

## 5. Application Routes

- **Public:** `/` (Landing), `/login`, `/register`, `/dashboard`, `/sources`, `/weather`, `/map`, `/wards`, `/quality`, `/alerts`, `/analytics`, `/conservation`
- **Authenticated:** `/complaints`, `/complaints/new` (Citizen), `/complaints/:id`, `/notifications`
- **Administrator Only:** `/admin`, `/admin/integrations`

---

## 6. Actions Required From You to Activate Live Email & SMS

1. **Brevo Email (Currently `EMAIL_ENABLED=false`):**
   - Your current `BREVO_API_KEY` starts with `xsmtpsib-` (SMTP key), which Brevo's HTTP API rejects (`401`).
   - In Brevo Dashboard → **SMTP & API → API Keys**, generate a **REST API Key** (starts with `xkeysib-...`), paste it into `BREVO_API_KEY` in `server/.env`, ensure `EMAIL_FROM_ADDRESS` is verified under **Senders**, set `EMAIL_ENABLED=true`, restart `npm run dev`, and test via **Admin → Integrations → Send Test Email**.
2. **Twilio SMS (Currently `SMS_ENABLED=false`):**
   - Your Twilio Trial Account SID & Auth Token are valid and verified (`0` SMS consumed).
   - Add your `+91` test mobile number under **Twilio Console → Phone Numbers → Verified Caller IDs**.
   - When ready to send a real trial SMS, set `SMS_ENABLED=true` in `server/.env`, restart `npm run dev`, and test via **Admin → Integrations → Send Test SMS**.
