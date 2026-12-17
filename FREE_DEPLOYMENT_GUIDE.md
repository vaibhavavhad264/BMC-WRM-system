# Complete Free Online Deployment Guide — Mumbai Water Resource Management System

This guide provides step-by-step instructions to deploy the complete **Mumbai Water Resource Management System** (`https://github.com/vaibhavavhad264/BMC-WRM-system`) completely free (**₹0/month**, **no credit card required**), connected directly to GitHub for automatic deployments.

---

## 1. Selected Free Hosting Architecture

| Component | Module | Hosting Platform | Credit Card Needed? | Monthly Cost | Key Free-Tier Limits |
| --- | --- | --- | --- | --- | --- |
| **React Frontend** | `client/` | **[Vercel Hobby](https://vercel.com)** | **No** | ₹0 | 100 GB bandwidth/mo, unlimited HTTPS static CDN, automatic GitHub deploys |
| **Express Backend API** | `server/` | **[Render Free](https://render.com)** | **No** | ₹0 | 512 MB RAM, 0.1 vCPU, auto HTTPS, sleeps after 15 min idle (wakes in ~30–50s) |
| **Python ML Service** | `ml-service/` | **[Render Free](https://render.com)** | **No** | ₹0 | 512 MB RAM, 0.1 vCPU, auto HTTPS, shared secret (`X-API-Key`) protected |
| **Cloud Database & Photos** | MongoDB + GridFS | **[MongoDB Atlas Free M0](https://www.mongodb.com/cloud/atlas)** | **No** | ₹0 | 512 MB persistent storage (stores all civic collections + uploaded complaint images) |
| **External Weather API** | Open-Meteo | **[Open-Meteo API](https://open-meteo.com)** | **No** | ₹0 | Free non-commercial forecasts & historical rainfall, no API key required |
| **Email & SMS (Optional)** | Brevo / Twilio | Existing accounts | Already held | ₹0 within free caps | Brevo HTTPS REST API (`300 emails/day` free); Twilio stays `SMS_ENABLED=false` until verified |

### Online Request Flow
```text
User's Browser
   └──▶ Vercel Frontend (client/) ── https://your-app.vercel.app
           └──▶ Render Express Backend (server/) ── https://mumbai-wrms-api.onrender.com
                   ├──▶ MongoDB Atlas Free M0 (Data + GridFS Complaint Photos)
                   ├──▶ Render Python ML Service (ml-service/, X-API-Key guarded)
                   ├──▶ Open-Meteo HTTPS API (Weather & Rainfall)
                   ├──▶ Brevo Transactional Email REST API v3 (HTTPS 443)
                   └──▶ Twilio SMS API (Disabled during testing via SMS_ENABLED=false)
```

### Primary vs. Fallback Hosting Options (Render 750-Hour Note)
- **Important about Render's 750 Hours/Month Pool:** Every free Render workspace gets **750 free instance hours/month** shared across all web services in that workspace. Services **do not consume hours while asleep** (after 15 min of no traffic). For normal project demos and moderate daily use (~4 hours active/day each = ~240 hours/month combined), hosting both `mumbai-wrms-api` and `mumbai-wrms-ml` in one Render workspace stays comfortably below 750 hours.
- **Fallback Option A (Zero Shared Hours Conflict, Still ₹0, No Card):** Deploy `mumbai-wrms-ml` in a **second free Render workspace** (separate email/GitHub org) so each service gets its own full 750-hour pool.
- **Fallback Option B (Faster Cold Starts — 1–5s wake-up):** Deploy `ml-service` (or `server`) on **[Koyeb Free Eco](https://www.koyeb.com)** (512 MB RAM, 1 free web service/org). *Note:* Koyeb requires a credit/debit card verification with a temporary refundable `$29` authorization hold, so Render is recommended as primary since Render needs no card.

---

## 2. Changes Already Prepared in Your Repository

All necessary code and cloud configuration changes are already applied cleanly without breaking local development:
- **`client/src/services/api.js`:** Uses `VITE_API_BASE_URL` automatically in production (normalizing `/api` cleanly) and adds a single safe `GET` retry for Render cold-start wakeups (`45s` timeout). Falls back to `/api` locally.
- **`client/vercel.json`:** Rewrites all SPA routes (`/login`, `/dashboard`, `/analytics`, `/complaints/:id`, `/admin`, etc.) to `/index.html` to prevent 404s on refresh.
- **`client/src/pages/LoginPage.jsx`:** Hides hardcoded quick-login demo credentials in production builds unless `VITE_ENABLE_DEMO_LOGIN=true` is explicitly set.
- **`server/src/app.js`:** Enables `app.set('trust proxy', 1)` for `express-rate-limit` behind Render proxies, adds `GET /` root health JSON + `GET /api/health`, and normalizes CORS origins from `CLIENT_ORIGIN` / `CLIENT_URL` / `APP_BASE_URL`.
- **`server/src/middleware/upload.js` + `server/src/routes/complaints.js` + `client/src/pages/ComplaintDetailPage.jsx`:** Migrated complaint photographs from ephemeral local `server/uploads/` disk storage to **MongoDB GridFS (`complaint_photos`)** served via role-protected `GET /api/complaints/:id/photo` (so citizen complaint images persist permanently on Render Free tier and stay private to owners/officers/admins).
- **`server/src/services/mlService.js`:** Keeps local auto-start only for local development (`NODE_ENV !== 'production'`), sends `X-API-Key` when `ML_SERVICE_API_KEY` is configured, and uses `25s` timeout + 1 cold-start retry for cloud ML wake-ups.
- **`server/src/seed/seedData.js` & `server/src/seed/initProd.js`:** Prevents hardcoded demo admin/officer passwords (`Admin@123`, `Demo@123`) from being inserted when `NODE_ENV=production`. Safely initializes the 7 reservoirs, 24 wards, 7 zones, default thresholds, conservation tips, and an initial administrator via `ADMIN_INIT_EMAIL` & `ADMIN_INIT_PASSWORD`.
- **`ml-service/main.py` & `ml-service/.python-version`:** Pins Python `3.10` (matching trained `.joblib` models), uses OS-independent paths, binds to `$PORT` via CLI, and secures `/predict/*` + `/model-info` with `ML_SERVICE_API_KEY` (`X-API-Key`) while leaving `/health` public for Render health checks.
- **`render.yaml` & `.gitignore`:** Configures Render monorepo `buildFilter` paths and ensures `.env`, `.venv`, and local uploads are never pushed to GitHub.

---

## 3. Step-by-Step Deployment Instructions

### Step 1: Verify Git Hygiene & Push Latest Code to GitHub
Run these commands inside `C:\Water resource managment system`:

```powershell
cd "C:\Water resource managment system"
git status
```
Confirm `server/.env`, `ml-service/.venv/`, and `ml-service/__pycache__/` do **not** appear in `git status` untracked/modified files. Confirm trained models (`ml-service/models/shortage_model.joblib`, `ml-service/models/demand_model.joblib`) and datasets (`ml-service/datasets/*.csv`) **are** tracked/included.

Commit and push to GitHub:
```powershell
git add .
git commit -m "Prepare full stack for free Vercel, Render, and MongoDB Atlas deployment"
git push origin main
```

---

### Step 2: Create Free MongoDB Atlas M0 Database
1. Open **[https://www.mongodb.com/cloud/atlas/register](https://www.mongodb.com/cloud/atlas/register)** and sign up (free, **no credit card needed**).
2. Click **Create a deployment** -> select **M0 (Free)** -> Provider **AWS** -> Region **Mumbai (`ap-south-1`)** (closest to Greater Mumbai & Render Singapore) -> Cluster Name `MumbaiWRMS` -> **Create Deployment**.
3. **Create Database User:**
   - Choose **Username and Password**.
   - Enter username e.g. `wrms_admin` and click **Autogenerate Secure Password** (avoid `@`, `#`, `:`, `/` in password, or URL-encode them). **Copy and save this password!**
   - Click **Create Database User**.
4. **Configure Network Access:**
   - Go to left sidebar **Security -> Network Access -> + Add IP Address**.
   - Click **Allow Access From Anywhere** (`0.0.0.0/0`) and **Confirm**. *(Required because Render Free services use dynamic outbound IPs.)*
5. **Copy Connection String:**
   - Go to **Database -> Connect -> Drivers** (Node.js `6.x` or later).
   - Copy the `mongodb+srv://...` URI and add `/mumbai_wrms` right after `.mongodb.net`:
     ```text
     mongodb+srv://wrms_admin:YOUR_DB_PASSWORD@cluster0.xxxxx.mongodb.net/mumbai_wrms?retryWrites=true&w=majority&appName=MumbaiWRMS
     ```

*(Optional — Migrate Local Data to Atlas instead of clean seeding):*
Only if you want to copy existing local records (`mongodump` / `mongorestore` via MongoDB Database Tools):
```powershell
mongodump --uri="mongodb://127.0.0.1:27017/mumbai_wrms" --out=.\local_backup
mongorestore --uri="YOUR_ATLAS_URI" .\local_backup\mumbai_wrms
# Clean up backup afterwards so private records stay local/deleted:
Remove-Item -Recurse -Force .\local_backup
```
*(Recommended for clean public deployment: skip `mongodump` and let Step 7 initialize clean reference data + a fresh private Admin password.)*

---

### Step 3: Deploy Python ML Service on Render (Free)
1. Go to **[https://dashboard.render.com](https://dashboard.render.com)** and sign in with **GitHub** (no credit card required).
2. Click **New + -> Web Service**.
3. Connect GitHub repository **`vaibhavavhad264/BMC-WRM-system`**.
4. Fill in the exact configuration values:
   - **Name:** `mumbai-wrms-ml`
   - **Language / Runtime:** `Python 3`
   - **Branch:** `main`
   - **Region:** `Singapore`
   - **Root Directory:** `ml-service`
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`
   - **Instance Type:** `Free` (`$0/month`)
5. Under **Advanced -> Health Check Path:** enter `/health`.
6. Under **Environment Variables**, add:
   - `ML_SERVICE_API_KEY` = `<invent-a-strong-random-password-32-chars>` *(Save this exact key — you will paste it into the Express backend in Step 4.)*
7. Click **Deploy Web Service**. Wait 2–4 minutes until status says **Live**.
8. Copy your ML Service URL (e.g. `https://mumbai-wrms-ml.onrender.com`).
9. Test health in browser: open `https://mumbai-wrms-ml.onrender.com/health` -> should return `{"status":"ok","shortage_model_loaded":true,"demand_model_loaded":true,...}`.

*(Alternative Shortcut: Since [`render.yaml`](render.yaml) is already in the repository root, you can also click **New + -> Blueprint** on Render to provision both `mumbai-wrms-ml` and `mumbai-wrms-api` at once and simply fill in the prompted `sync: false` secrets.)*

---

### Step 4: Deploy Express Backend on Render (Free)
1. In **[Render Dashboard](https://dashboard.render.com)**, click **New + -> Web Service** -> select **`vaibhavavhad264/BMC-WRM-system`**.
2. Fill in the exact configuration values:
   - **Name:** `mumbai-wrms-api`
   - **Language / Runtime:** `Node`
   - **Branch:** `main`
   - **Region:** `Singapore`
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** `Free` (`$0/month`)
3. Under **Advanced -> Health Check Path:** enter `/api/health`.
4. Under **Environment Variables**, add (using temporary placeholder `http://localhost:5173` for frontend until Step 6):

| Key | Value to Enter | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Enables proxy trust, disables demo user auto-seeding |
| `MONGODB_URI` | `mongodb+srv://...` | Your Atlas URI from Step 2 (with `/mumbai_wrms`) |
| `JWT_SECRET` | `<strong-random-64-char-hex-string>` | Click **Generate** in Render or create your own secret |
| `CLIENT_ORIGIN` | `http://localhost:5173` | **Update to Vercel URL in Step 6** |
| `APP_BASE_URL` | `http://localhost:5173` | **Update to Vercel URL in Step 6** |
| `ML_ENABLED` | `true` | Enables shortage & demand forecasts |
| `ML_SERVICE_URL` | `https://mumbai-wrms-ml.onrender.com` | Exact URL from Step 3 (no trailing slash) |
| `ML_SERVICE_API_KEY` | `<exact-key-from-Step-3>` | Matches `ml-service` `ML_SERVICE_API_KEY` |
| `ML_TIMEOUT_MS` | `25000` | Allows Render ML cold-start wakeup |
| `WEATHER_ENABLED` | `true` | Open-Meteo HTTPS API |
| `EMAIL_ENABLED` | `true` | *(Use `false` first if you haven't created a `xkeysib-` REST key yet)* |
| `BREVO_API_KEY` | `xkeysib-...` | **Important:** Render Free blocks SMTP ports `25/465/587`! Create a Brevo **REST API Key** (`xkeysib-...`) in Brevo -> *SMTP & API -> API Keys* instead of `xsmtpsib-...` |
| `EMAIL_FROM_NAME` | `Mumbai Water Resource Management` | Sender display name |
| `EMAIL_FROM_ADDRESS` | `<your-verified-brevo-sender-email>` | Copy from your local `server/.env` |
| `SMS_ENABLED` | `false` | **Keep `false` initially so 0 Twilio trial SMS are used** |
| `TWILIO_ACCOUNT_SID` | `<copy-from-local-server-.env>` | Optional until SMS verified |
| `TWILIO_AUTH_TOKEN` | `<copy-from-local-server-.env>` | Optional until SMS verified |
| `TWILIO_PHONE_NUMBER` | `<copy-from-local-server-.env>` | Optional until SMS verified |
| `SMS_DAILY_CAP` | `20` | Safety cap once enabled |
| `ADMIN_INIT_EMAIL` | `<your-real-admin-email>` | Initial Admin login email (see Step 7) |
| `ADMIN_INIT_PASSWORD` | `<your-strong-admin-password-min-8-chars>` | Private initial Admin password |

5. Click **Deploy Web Service**. Wait 1–2 minutes until **Live**.
6. Copy your Backend URL (e.g. `https://mumbai-wrms-api.onrender.com`).
7. Verify backend health in browser: open `https://mumbai-wrms-api.onrender.com/api/health` -> should return `{"status":"ok","service":"Mumbai WRMS API",...}`.

*(Build Filter Tip: In Render -> Service Settings -> Build & Deploy -> Build Filters, include `server/**` on the API service and `ml-service/**` on the ML service so frontend-only pushes don't waste backend build minutes.)*

---

### Step 5: Deploy React Frontend on Vercel (Free Hobby)
1. Go to **[https://vercel.com/new](https://vercel.com/new)** and sign in with **GitHub** (Hobby plan, ₹0, no credit card needed).
2. Click **Import** next to **`vaibhavavhad264/BMC-WRM-system`**.
3. Configure exact project settings:
   - **Project Name:** `mumbai-wrms` (or preferred name)
   - **Framework Preset:** `Vite`
   - **Root Directory:** click **Edit** -> enter `client` -> **Continue**
   - **Install Command:** `npm install` *(Vercel default)*
   - **Build Command:** `npm run build` *(Vercel default)*
   - **Output Directory:** `dist` *(Vercel default)*
4. Expand **Environment Variables** and add:
   - **Name:** `VITE_API_BASE_URL`
   - **Value:** `https://mumbai-wrms-api.onrender.com` *(Your exact Step 4 Render backend URL — no trailing slash)*
   *(Do NOT add secrets here; `VITE_*` variables are public in browser bundles.)*
5. Click **Deploy**.
6. Once finished (~1 minute), copy your live HTTPS website URL (e.g. `https://mumbai-wrms.vercel.app`).

---

### Step 6: Connect All Services & Update CORS (Crucial!)
1. Go back to **Render Dashboard -> `mumbai-wrms-api` -> Environment**.
2. Update both environment variables to your exact Vercel URL from Step 5 (with `https://` and **no trailing slash**):
   - `CLIENT_ORIGIN` = `https://mumbai-wrms.vercel.app`
   - `APP_BASE_URL` = `https://mumbai-wrms.vercel.app`
3. Click **Save, rebuild, and deploy** (or **Save Changes -> Manual Deploy -> Deploy latest commit**).
4. Wait ~1 minute for `mumbai-wrms-api` to restart with the updated CORS origin.

---

### Step 7: Initialize Reference Data & Admin/Officer Accounts Safely
Because `NODE_ENV=production` skips hardcoded demo credentials:
1. On first startup of `mumbai-wrms-api`, [`initProductionReference()`](server/src/seed/seedData.js) automatically checks Atlas and safely inserts **only if missing**:
   - All **7 Principal Reservoirs**, **24 Mumbai Wards**, **7 Administrative Zones**, default **SystemConfig** thresholds, and **4 Conservation Tips**.
   - Your initial Administrator account using `ADMIN_INIT_EMAIL` and `ADMIN_INIT_PASSWORD` from Step 4.
2. Open `https://mumbai-wrms.vercel.app/login` and sign in with your private `ADMIN_INIT_EMAIL` and `ADMIN_INIT_PASSWORD`.
3. Go to **Admin Console (`/admin`)** to create/promote Water Department Officer accounts and record initial reservoir stock / ward records cleanly!
4. *(Recommended cleanup after initial Admin creation):* Remove `ADMIN_INIT_PASSWORD` from Render Environment Variables once your admin account works.
5. **Enabling SMS later (Optional):** After verifying everything online with `SMS_ENABLED=false`, set `SMS_ENABLED=true` in Render `mumbai-wrms-api` Environment and click **Admin -> Integrations -> Verify Account Config (0 SMS)** before testing.

---

## 4. Verifying Your Live Website

Open **`https://mumbai-wrms.vercel.app`** in an incognito browser or on your mobile phone (mobile data / different Wi-Fi):
1. Check favicon in browser tab, landing page, and switching between **English**, **हिन्दी**, and **मराठी**.
2. Register a new **Citizen** account (`/register`), sign in (`/login`), and refresh the browser directly on `/dashboard`, `/analytics`, `/admin`, and `/complaints` (verifies `vercel.json` SPA rewrites -> no 404).
3. On `/dashboard`: first load may take **30–50s** if Render free services were asleep — confirm both **Shortage Risk Indicator** and **Upcoming Water-Shortage Risk** load cleanly with zero localhost errors in DevTools (`F12 -> Network`).
4. On `/analytics`: confirm **Water Demand Forecast** chart and CSV/PDF export work.
5. Submit a test complaint with a photo (`/complaints/new`), open it (`/complaints/:id`) to verify the photo loads from MongoDB GridFS, wait or verify Officer progression (`Verified -> In Progress -> Resolved`).
6. Open `/admin/integrations`: check Weather (Open-Meteo), Database (`MongoDB`), and Email (`Brevo` REST API) status.

---

## 5. Free-Tier Limitations & Troubleshooting

| Limitation / Error | Cause | Solution |
| --- | --- | --- |
| First page load takes 30–55s | Render Free web services spin down after 15 min idle | Wait ~45s on first visit; refresh once if needed (our `api.js` + `mlService.js` auto-retry once). Do **not** run 24/7 ping bots against Render ToS. |
| `CORS error` or blocked request in browser Console | `CLIENT_ORIGIN` on Render doesn't match exact Vercel URL (or has trailing `/`) | Set `CLIENT_ORIGIN=https://your-exact-app.vercel.app` (no `/`) and redeploy `mumbai-wrms-api`. |
| `Network Error` / requests still go to `localhost:5000` | `VITE_API_BASE_URL` missing or edited without redeploying Vercel | Add `VITE_API_BASE_URL` in Vercel Settings -> Environment Variables -> **Redeploy** without cache. |
| Email fails with `ETIMEDOUT` on Render | Used `xsmtpsib-...` SMTP key; Render Free blocks ports `25/465/587` | Generate a Brevo **API key (`xkeysib-...`)** in Brevo Dashboard (`SMTP & API -> API Keys`) for HTTPS port 443 delivery. |
| Forecast card says *"Temporarily Unavailable"* | `mumbai-wrms-ml` URL wrong, still waking up, or `ML_SERVICE_API_KEY` mismatch | Verify `ML_SERVICE_URL` (`https://...onrender.com`, no slash) and identical `ML_SERVICE_API_KEY` on both Render services. |
| Approaching 750 free Render hours/month | Two services active >12 hrs/day in the same workspace | Check **Render Dashboard -> Billing/Usage**; move `mumbai-wrms-ml` to a second free Render workspace (separate 750h pool) or pause unused service. |

---

## 6. Future Code Updates & Maintenance

To publish future code updates automatically:
```powershell
cd "C:\Water resource managment system"
git status
git add .
git commit -m "Describe your update"
git push origin main
```
- **Vercel** automatically rebuilds only when changes affect `client/` (view logs under Vercel Project -> **Deployments**).
- **Render** automatically rebuilds `mumbai-wrms-api` when `server/` changes and `mumbai-wrms-ml` when `ml-service/` changes (via `buildFilter` in [`render.yaml`](render.yaml)).
- To **redeploy manually**, **view logs**, or **roll back**: open the service in Render or Vercel -> click **Logs** or **Deployments** / **Events** -> click **Manual Deploy** or **Rollback / Promote**. Remember: updating any environment variable requires clicking **Save & Redeploy** on Render or **Redeploy** on Vercel for changes to take effect.
