# Mumbai Water Resource Management System

**Smarter Water Management. Sustainable Mumbai.**

A full-stack civic water-resource monitoring, analytics, forecasting, and ward-level complaint management platform for Greater Mumbai built with the **MERN stack (MongoDB, Express, React, Node.js)** and an independent **Python FastAPI Machine Learning microservice**.

> **Disclaimer:** This application is an independent civic water-monitoring platform and is not an official Brihanmumbai Municipal Corporation (BMC) SCADA feed, household smart-meter network, or laboratory LIMS portal.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend (`client/`)** | React 18, Vite 6, React Router 7, Tailwind CSS 3, Recharts, Leaflet + React-Leaflet, i18next (English, Hindi, Marathi), jsPDF + AutoTable, Axios |
| **Backend (`server/`)** | Node.js (ESM), Express 4, MongoDB + Mongoose 8, JWT Auth, bcryptjs, Multer, Nodemailer / Brevo API, Twilio SMS API, Helmet, Express Rate Limit |
| **ML Service (`ml-service/`)** | Python 3.10+, FastAPI, Uvicorn, Scikit-learn (`DecisionTreeClassifier`, `LinearRegression`), Pandas, NumPy, Joblib |
| **External APIs** | Open-Meteo (Weather & Historical Archive), Brevo (Email), Twilio (SMS), OpenStreetMap (Ward Map tiles) |

---

## Folder Structure

```text
├── client/                         # React + Vite frontend
│   ├── scripts/validate-i18n.mjs   # Locale key parity validator (en/hi/mr)
│   └── src/
│       ├── components/             # UI primitives, Weather, Risk, ML Forecast cards
│       ├── context/AuthContext.jsx # JWT session & role helpers
│       ├── locales/{en,hi,mr}/     # English, Hindi, Marathi translations
│       ├── pages/                  # 18 application pages
│       └── utils/                  # Formatters, CSV & PDF report exporters
├── server/                         # Express REST API + orchestration
│   ├── src/
│   │   ├── config/db.js            # MongoDB connection
│   │   ├── models/                 # 14 Mongoose schemas
│   │   ├── routes/                 # 14 Express API route modules
│   │   ├── seed/                   # Demo seed script (7 lakes, 24 wards, 7 zones)
│   │   ├── services/               # ML proxy, weather, email, SMS, notifications
│   │   └── utils/riskEngine.js     # Rule-based risk & alert evaluation
│   └── tests/api.test.mjs          # Integration & mocked notification/ML tests
├── ml-service/                     # Python FastAPI ML microservice
│   ├── datasets/                   # Real Open-Meteo weather + training CSVs
│   ├── models/                     # Serialized Joblib artifacts
│   ├── prepare_data.py             # Data collector & CSV builder
│   ├── train_shortage.py           # Decision Tree training & metrics
│   ├── train_demand.py             # Linear Regression training & metrics
│   ├── main.py                     # FastAPI endpoints (:8000)
│   └── test_ml.py                  # ML unit tests
├── package.json                    # Root concurrently dev/test/build scripts
├── ML_IMPLEMENTATION_GUIDE.md      # ML architecture, metrics & viva Q&A
└── API_SETUP_GUIDE.md              # Brevo Email & Twilio SMS setup notes
```

---

## Project Modules

### 1. Authentication & Role-Based Access Control (RBAC)
- **Pages:** [LandingPage.jsx](client/src/pages/LandingPage.jsx) (`/`), [LoginPage.jsx](client/src/pages/LoginPage.jsx) (`/login`), [RegisterPage.jsx](client/src/pages/RegisterPage.jsx) (`/register`)
- **Backend:** [auth.js](server/src/routes/auth.js), [User.js](server/src/models/User.js)
- **Features:**
  - JWT authentication with `bcryptjs` password hashing.
  - Three roles: **Citizen** (report/track complaints, manage notification preferences), **Water Department Officer** (record reservoir/quality/ward readings, verify & resolve complaints), and **Administrator** (manage thresholds, users, integrations, and officer announcements).
  - Public registration strictly creates `citizen` accounts (prevents role escalation); `/login` provides quick-fill demo credentials after seeding.

### 2. Reservoir & Water Resource Monitoring
- **Pages:** [DashboardPage.jsx](client/src/pages/DashboardPage.jsx) (`/dashboard`), [SourcesPage.jsx](client/src/pages/SourcesPage.jsx) (`/sources`)
- **Backend:** [sources.js](server/src/routes/sources.js), [WaterSource.js](server/src/models/WaterSource.js), [SourceReading.js](server/src/models/SourceReading.js), [riskEngine.js](server/src/utils/riskEngine.js)
- **Features:**
  - Tracks Mumbai's **7 Principal Potable-Water Reservoirs**: *Vihar Lake*, *Tulsi Lake*, *Tansa*, *Modak Sagar (Lower Vaitarna)*, *Upper Vaitarna*, *Middle Vaitarna*, and *Bhatsa*.
  - Interactive trend modal per reservoir, manual/sample/imported reading tags, and configurable `Normal` / `Warning` / `Critical` stock thresholds.
  - Rule-based **Shortage Risk Indicator** evaluating valid reservoir storage percentages, open leakage complaints, and weather conditions.

### 3. Ward Supply & Interactive Mumbai Ward Map
- **Pages:** [WardsPage.jsx](client/src/pages/WardsPage.jsx) (`/wards`), [MapPage.jsx](client/src/pages/MapPage.jsx) (`/map`)
- **Backend:** [wardRecords.js](server/src/routes/wardRecords.js), [reference.js](server/src/routes/reference.js), [Ward.js](server/src/models/Ward.js), [AdminZone.js](server/src/models/AdminZone.js), [WardWaterRecord.js](server/src/models/WardWaterRecord.js)
- **Features:**
  - Covers all **24 Mumbai Municipal Wards** grouped into **7 Administrative Zones** (`Zone I` – `Zone VII`) with zone/ward dashboard filters.
  - Interactive **Leaflet + OpenStreetMap** ward & complaint visualization (`/map`) and officer CRUD for monthly supply/consumption records (`MLD`).

### 4. Live Weather & Rainfall Monitoring
- **Page:** [WeatherPage.jsx](client/src/pages/WeatherPage.jsx) (`/weather`), [WeatherMonitorSection.jsx](client/src/components/WeatherMonitorSection.jsx)
- **Backend:** [weather.js](server/src/routes/weather.js), [weatherService.js](server/src/services/weatherService.js)
- **Features:**
  - Fetches free real-time and 7-day weather forecasts from **Open-Meteo** (no API key needed, 15-minute cache) for Mumbai and reservoir catchment coordinates.
  - Displays historical rainfall trends and triggers configurable heavy-rainfall advisories.

### 5. Water Quality & Active Alerts
- **Pages:** [QualityPage.jsx](client/src/pages/QualityPage.jsx) (`/quality`), [AlertsPage.jsx](client/src/pages/AlertsPage.jsx) (`/alerts`)
- **Backend:** [quality.js](server/src/routes/quality.js), [alerts.js](server/src/routes/alerts.js), [QualityReading.js](server/src/models/QualityReading.js), [Alert.js](server/src/models/Alert.js)
- **Features:**
  - Records ward-level `pH`, `turbidity (NTU)`, and `TDS (mg/L)` observations. Automatically flags observations as `Review required` when readings fall outside configured safety ranges (e.g., turbidity > 5 NTU).
  - Active alert feed with severity badges (`Normal`, `Warning`, `Critical`) and rule explanations.

### 6. Citizen Complaint Workflow
- **Pages:** [ComplaintsPage.jsx](client/src/pages/ComplaintsPage.jsx) (`/complaints`), [NewComplaintPage.jsx](client/src/pages/NewComplaintPage.jsx) (`/complaints/new`), [ComplaintDetailPage.jsx](client/src/pages/ComplaintDetailPage.jsx) (`/complaints/:id`)
- **Backend:** [complaints.js](server/src/routes/complaints.js), [Complaint.js](server/src/models/Complaint.js)
- **Features:**
  - Supports 5 issue categories (*Pipeline Leakage / Wastage*, *Low Water Pressure / Supply*, *Contaminated / Turbid Water*, *Overflowing Overhead Tank*, *Illegal Connection / Tampering*) with optional photo upload (`Multer`).
  - Full lifecycle tracking: `Submitted` → `Verified` → `In Progress` → `Resolved` (or `Rejected` with a mandatory rejection reason).
  - Privacy-safe public complaint feed on `/dashboard` (strips sensitive reporter fields).

### 7. Machine Learning Forecasting (`ml-service/` + Express Proxy)
- **UI Cards:** [MlShortagePredictionCard.jsx](client/src/components/MlShortagePredictionCard.jsx) (on `/dashboard`), [MlDemandForecastCard.jsx](client/src/components/MlDemandForecastCard.jsx) (on `/analytics`)
- **Backend Proxy:** [ml.js](server/src/routes/ml.js), [mlService.js](server/src/services/mlService.js) (2-min TTL cache, automatic local FastAPI startup & graceful fallback)
- **Two ML Models:**
  1. **Upcoming Water-Shortage Risk (`DecisionTreeClassifier`, `max_depth=4`)**: Evaluates 6 inputs (combined reservoir %, recent rainfall, avg temperature, city usage proxy, unresolved leak reports, month) to output `Low Risk`, `Moderate Risk`, or `High Risk` plus key contributing reasons (kept alongside, not replacing, the rule-based indicator). Test accuracy: **86.7%**.
  2. **Water Demand Forecast (`LinearRegression`)**: Predicts next-month city water demand in `MLD` using previous-month demand, calendar month, temperature, and rainfall, visualized on `/analytics` with Recharts (solid past series + dashed forecast segment). Test performance: **MAE `27.95 MLD` | R² `0.8740`** vs baseline `R² 0.4856`.
- For full ML methodology, real vs. synthetic dataset notes, and viva Q&A, see [ML_IMPLEMENTATION_GUIDE.md](ML_IMPLEMENTATION_GUIDE.md).

### 8. Analytics, Exportable Reports & Conservation
- **Pages:** [AnalyticsPage.jsx](client/src/pages/AnalyticsPage.jsx) (`/analytics`), [ConservationPage.jsx](client/src/pages/ConservationPage.jsx) (`/conservation`)
- **Backend:** [analytics.js](server/src/routes/analytics.js), [conservation.js](server/src/routes/conservation.js), [ConservationTip.js](server/src/models/ConservationTip.js)
- **Features:**
  - Interactive Recharts breakdown of complaints by status, category, and ward, plus latest reservoir stock levels and monthly demand forecast.
  - Date/zone/ward filtered exports to **CSV** and **PDF** (`jsPDF` + `jspdf-autotable`).
  - Water conservation guidance section for citizens.

### 9. Multilingual Support & Centralized Notifications
- **Page:** [NotificationsPage.jsx](client/src/pages/NotificationsPage.jsx) (`/notifications`)
- **Backend:** [notifications.js](server/src/routes/notifications.js), [notificationService.js](server/src/services/notificationService.js), [emailService.js](server/src/services/emailService.js), [smsService.js](server/src/services/smsService.js), [Notification.js](server/src/models/Notification.js)
- **Features:**
  - Full UI and notification copy in **English (`en`)**, **हिन्दी (`hi`)**, and **मराठी (`mr`)**, verified with `npm --prefix client run validate:i18n` (**430 keys** with 100% parity).
  - Multi-channel delivery: In-App Notification Centre, localized HTML **Brevo Emails**, and opt-in **Twilio SMS / WhatsApp** alerts with daily cap (`SMS_DAILY_CAP`) and segment estimator.

### 10. Admin Console & Integrations Health
- **Pages:** [AdminPage.jsx](client/src/pages/AdminPage.jsx) (`/admin`), [IntegrationsPage.jsx](client/src/pages/IntegrationsPage.jsx) (`/admin/integrations`)
- **Backend:** [admin.js](server/src/routes/admin.js), [integrations.js](server/src/routes/integrations.js), [SystemConfig.js](server/src/models/SystemConfig.js), [AuditLog.js](server/src/models/AuditLog.js), [IntegrationLog.js](server/src/models/IntegrationLog.js)
- **Features:**
  - Manage risk/quality thresholds, user roles, zone configurations, audit logs, and officer announcement broadcasts.
  - Monitor live status of Open-Meteo Weather, Brevo Email, and Twilio SMS connections along with sanitized error logs and safe configuration checks.

---

## Prerequisites

- **Node.js** `v18+` (with `npm`)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017/mumbai_wrms` (or a configured `MONGODB_URI`)
- **Python** `3.10+`

---

## Setup Instructions

### 1. Install Root, Backend & Frontend Dependencies
```powershell
cd "C:\Water resource managment system"
npm install
npm --prefix server install
npm --prefix client install
```

### 2. Configure Environment Variables
Copy `server/.env.example` to `server/.env` if not already present (see `server/.env.example` for defaults):
- Required: `MONGODB_URI`, `JWT_SECRET`
- ML service (enabled by default): `ML_ENABLED=true`, `ML_SERVICE_URL=http://127.0.0.1:8000`
- Optional Email/SMS: configure Brevo / Twilio per [API_SETUP_GUIDE.md](API_SETUP_GUIDE.md) (`EMAIL_ENABLED=false` and `SMS_ENABLED=false` keep them safely disabled during local dev).

### 3. Seed Initial Demo Data (7 Lakes, 24 Wards, Demo Users, Sample Records)
```powershell
npm run seed
```

### 4. Set Up Python ML Environment & Train Models *(first-time setup)*
```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# Optional: datasets and trained .joblib models are already included;
# run these to regenerate datasets and retrain models:
.\.venv\Scripts\python.exe prepare_data.py
.\.venv\Scripts\python.exe train_shortage.py
.\.venv\Scripts\python.exe train_demand.py
cd ..
```

---

## How to Run the Application

### Option A: Run Everything Together (1 Terminal — Recommended)
```powershell
cd "C:\Water resource managment system"
npm run dev
```
This launches all 3 services in parallel:
- **ML Service (FastAPI):** `http://127.0.0.1:8000`
- **Backend API (Express):** `http://localhost:5000`
- **Frontend App (React + Vite):** `http://localhost:5173`

### Option B: Run Modules Separately (3 Terminals)
1. **ML Microservice:** `npm run ml`
2. **Backend API:** `npm run server` *(also auto-starts the local ML service if port `8000` isn't already running)*
3. **Frontend App:** `npm run client`

---

## Testing & Verification

All tests mock external SMS/email providers so **0 real SMS or emails** are consumed:

```powershell
# 1. Python ML unit tests
.\ml-service\.venv\Scripts\python.exe ml-service\test_ml.py

# 2. Backend API integration tests + i18n key parity check (en/hi/mr)
npm test

# 3. Frontend production build
npm run build
```

---

## Additional Guides
- [ML_IMPLEMENTATION_GUIDE.md](ML_IMPLEMENTATION_GUIDE.md) — ML pipeline, datasets provenance, accuracy/regression evaluation & viva Q&A
- [ml-service/README.md](ml-service/README.md) & [ml-service/DATA_SOURCES.md](ml-service/DATA_SOURCES.md) — Python FastAPI endpoints & Open-Meteo/synthetic data notes
- [API_SETUP_GUIDE.md](API_SETUP_GUIDE.md) — Brevo Email, Twilio SMS & Open-Meteo setup instructions
