# Online Deployment Checklist — Mumbai WRMS

Follow each checkbox strictly in order. Never commit `.env` files or paste live secrets into GitHub.

---

## Phase 1: GitHub Repository Check
- [ ] Open PowerShell in `C:\Water resource managment system` and run `git status`
- [ ] Confirm `server/.env`, `ml-service/.venv/`, and local `server/uploads/` photos are NOT listed for commit
- [ ] Confirm `client/vercel.json`, `render.yaml`, `ml-service/models/*.joblib`, and `ml-service/datasets/*.csv` ARE ready
- [ ] Run `git add .` -> `git commit -m "Prepare application for cloud deployment"` -> `git push origin main`

## Phase 2: MongoDB Atlas Free M0
- [ ] Create free account at `https://www.mongodb.com/cloud/atlas` (no card needed)
- [ ] Create **M0 Free** cluster in **AWS Mumbai (`ap-south-1`)**
- [ ] Create database user (`wrms_admin`) and copy generated password safely
- [ ] Under **Security -> Network Access**, allow `0.0.0.0/0`
- [ ] Copy `mongodb+srv://...` connection string and append `/mumbai_wrms` before `?retryWrites=true...`

## Phase 3: Python ML Service (Render Free)
- [ ] Sign in to `https://dashboard.render.com` with GitHub (no card needed)
- [ ] Create Web Service -> Repo `vaibhavavhad264/BMC-WRM-system`, Root Directory `ml-service`, Runtime `Python 3`, Plan `Free`
- [ ] Set Build Command: `pip install -r requirements.txt`
- [ ] Set Start Command: `uvicorn main:app --host 0.0.0.0 --port $PORT --workers 1`
- [ ] Set Health Check Path: `/health`
- [ ] Set Env Var: `ML_SERVICE_API_KEY=<strong-random-secret>`
- [ ] Deploy, copy `https://mumbai-wrms-ml.onrender.com`, and verify `/health` returns `200 OK`

## Phase 4: Express Backend API (Render Free)
- [ ] Create Web Service on Render -> Repo `vaibhavavhad264/BMC-WRM-system`, Root Directory `server`, Runtime `Node`, Plan `Free`
- [ ] Set Build Command: `npm install`, Start Command: `npm start`, Health Check Path: `/api/health`
- [ ] Set Env Vars: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `ML_ENABLED=true`, `ML_SERVICE_URL`, `ML_SERVICE_API_KEY`, `ML_TIMEOUT_MS=25000`, `WEATHER_ENABLED=true`
- [ ] Configure Email: set `EMAIL_ENABLED=true`, `BREVO_API_KEY=xkeysib-...` (REST API key, **not** SMTP `xsmtpsib-`), `EMAIL_FROM_NAME`, `EMAIL_FROM_ADDRESS`
- [ ] Keep SMS safe during setup: set `SMS_ENABLED=false` (copy Twilio SID/Token/Number if planning to enable later)
- [ ] Set initial Admin bootstrap vars: `ADMIN_INIT_EMAIL` and `ADMIN_INIT_PASSWORD`
- [ ] Set temporary `CLIENT_ORIGIN=http://localhost:5173` and `APP_BASE_URL=http://localhost:5173`
- [ ] Deploy, copy `https://mumbai-wrms-api.onrender.com`, and verify `/api/health` returns `200 OK`

## Phase 5: React Frontend (Vercel Hobby)
- [ ] Sign in to `https://vercel.com/new` with GitHub (Hobby free plan, no card needed)
- [ ] Import `vaibhavavhad264/BMC-WRM-system` -> Set Root Directory to `client`, Framework `Vite`, Output `dist`
- [ ] Add Env Var: `VITE_API_BASE_URL=https://mumbai-wrms-api.onrender.com`
- [ ] Deploy and copy live URL (e.g. `https://mumbai-wrms.vercel.app`)

## Phase 6: Final Connection & Security
- [ ] In Render `mumbai-wrms-api` Environment, update `CLIENT_ORIGIN` and `APP_BASE_URL` to exact Vercel URL (no trailing `/`)
- [ ] Click **Save & Redeploy** on Render backend
- [ ] Sign in on live website using `ADMIN_INIT_EMAIL` & `ADMIN_INIT_PASSWORD`
- [ ] Create officer accounts and enter initial reservoir readings from `/admin` & `/sources`
- [ ] Optional: remove `ADMIN_INIT_PASSWORD` from Render env vars once admin account is verified

## Phase 7: End-to-End Online Verification (0 SMS Spent)
- [ ] Test public landing page, favicon, and English / Hindi / Marathi switcher
- [ ] Verify hard-refresh on `/login`, `/dashboard`, `/analytics`, `/complaints`, `/admin` (0 404s)
- [ ] Submit a citizen complaint with a photo -> open detail page -> verify photo renders from MongoDB GridFS
- [ ] Verify `/dashboard` Shortage Risk card and `/analytics` Water Demand Forecast chart load cleanly
- [ ] Verify zero `localhost` requests and zero CORS errors in Browser DevTools (`F12 -> Network & Console`)
- [ ] Test **Admin -> Integrations -> Verify Account Config (0 SMS)** and Weather connection
- [ ] After confirming everything works, optionally set `SMS_ENABLED=true` in Render if live SMS alerts are desired
