# External API Setup & Credentials Guide

This guide explains how to configure, enable, and test the external API integrations in the **Mumbai Water Resource Management System**.

All sensitive keys belong strictly in the backend environment file:
**File location:** `C:\Water resource managment system\server\.env`

Never put API keys or auth tokens inside `client/` or commit `server/.env` to Git.

---

## 1. Overview of Integrated Services

| Service | Purpose | Pricing / Tier | API Key Required? |
|---|---|---|---|
| **Open-Meteo** | Live Mumbai & 7-reservoir weather, 7-day forecast, and rainfall trends | Free for eligible non-commercial use | **No** |
| **Brevo** | Transactional HTML emails (registration, complaint updates, alerts) | Free plan (up to 300 emails/day) | **Yes** |
| **Twilio** | Optional SMS updates (complaints, critical alerts) | Limited free trial credits (not unlimited free) | **Yes** |

---

## 2. Open-Meteo (Weather & Rainfall)

- **Official website:** https://open-meteo.com/
- **Documentation:** https://open-meteo.com/en/docs
- **Cost & Credentials:** No account or API key is required for non-commercial usage.
- **Caching:** Responses are cached on the backend for `WEATHER_CACHE_MINUTES=15` (15 minutes) to respect provider usage limits.
- **Default variables in `server/.env`:**
  ```env
  WEATHER_ENABLED=true
  WEATHER_PROVIDER=open-meteo
  WEATHER_CACHE_MINUTES=15
  WEATHER_TIMEZONE=Asia/Kolkata
  ```
- **Testing:** Open the **Weather & Rainfall** page (`/weather`) or click **Test Weather Connection** inside **Admin → Integrations** (`/admin/integrations`).

---

## 3. Brevo Transactional Email API

- **Official website:** https://www.brevo.com/
- **Documentation:** https://developers.brevo.com/
- **Free allowance:** Free tier supports transactional emails without paid billing.

### Step-by-step Setup
1. Create a free account at https://www.brevo.com/ (no credit card required for the free tier).
2. In your Brevo dashboard, go to **Senders, Domains & Dedicated IPs → Senders** and add + verify your sender email address (check your inbox for Brevo's verification link).
3. Go to **SMTP & API → API Keys** and click **Generate a new API key**. Copy the generated key (`xkeysib-...`).
4. Open `C:\Water resource managment system\server\.env` and fill in:
   ```env
   EMAIL_ENABLED=true
   BREVO_API_KEY=your_brevo_api_key_here
   EMAIL_FROM_NAME=Mumbai Water Resource Management
   EMAIL_FROM_ADDRESS=your_verified_sender_email@example.com
   APP_BASE_URL=http://localhost:5173
   ```
5. Restart the backend server (`npm run dev`).
6. Sign in as **Admin**, open **Admin → Integrations** (`/admin/integrations`), enter your email address, and click **Send Test Email**.

---

## 4. Twilio SMS Messaging API

- **Official website:** https://www.twilio.com/
- **Documentation:** https://www.twilio.com/docs/messaging
- **Important Notes on Trial & Indian SMS Rules:**
  - Twilio provides **limited free trial credits**, not unlimited free SMS.
  - On a Twilio **Trial account**, you can only send SMS to **Verified Caller IDs** (phone numbers you verify inside the Twilio Console).
  - Sending production A2P SMS to unverified Indian (`+91`) numbers requires **TRAI DLT registration** (Entity ID, Sender Header, and approved Template IDs) and upgrading your Twilio account.
  - **To avoid unexpected charges:** Keep `SMS_ENABLED=false` unless testing with trial credits, and do not enable auto-recharge or paid upgrades unless intended.
  - Even when SMS is disabled or unavailable, **In-App notifications and Brevo Emails continue working normally**.

### Step-by-step Setup (Trial Testing)
1. Create a Twilio trial account at https://www.twilio.com/.
2. From the Twilio Console Dashboard, copy your **Account SID** (`AC...`) and **Auth Token**.
3. Get a Twilio **trial SMS-capable phone number** (`+1...` or regional number provided during onboarding).
4. Under **Phone Numbers → Manage → Verified Caller IDs**, verify the Indian mobile number (`+91...`) you want to test with.
5. Open `C:\Water resource managment system\server\.env` and fill in:
   ```env
   SMS_ENABLED=true
   TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   TWILIO_AUTH_TOKEN=your_twilio_auth_token_here
   TWILIO_PHONE_NUMBER=+1xxxxxxxxxx
   ```
6. Restart the backend server.
7. Sign in as **Admin**, go to **Admin → Integrations** (`/admin/integrations`), enter a verified `+91` mobile number, and click **Send Test SMS**.
8. For citizen SMS notifications, the citizen must enter a valid `+91` mobile number AND check the explicit SMS consent box in registration or **Notifications & Settings** (`/notifications`).

---

## 5. Final Credentials Checklist

Fill these fields in `C:\Water resource managment system\server\.env`:

- **Open-Meteo**
  - [x] No API key required (`WEATHER_ENABLED=true`)
- **Brevo**
  - [ ] `BREVO_API_KEY`
  - [ ] `EMAIL_FROM_ADDRESS` (must be verified in Brevo)
  - [ ] `EMAIL_FROM_NAME` (optional display name)
  - [ ] Set `EMAIL_ENABLED=true`
- **Twilio** *(Optional)*
  - [ ] `TWILIO_ACCOUNT_SID`
  - [ ] `TWILIO_AUTH_TOKEN`
  - [ ] `TWILIO_PHONE_NUMBER`
  - [ ] Verify recipient `+91` phone number in Twilio Trial Console (or complete DLT registration for production Indian SMS)
  - [ ] Set `SMS_ENABLED=true`
