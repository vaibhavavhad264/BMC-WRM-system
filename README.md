# Mumbai Water Resource Management System

**Smarter Water Management. Sustainable Mumbai.**

A full-stack MERN civic water-resource monitoring and ward-level complaint management web application for Greater Mumbai, featuring:

- **7 Principal Potable-Water Reservoirs** (`Vihar Lake`, `Tulsi Lake`, `Tansa`, `Modak Sagar (Lower Vaitarna)`, `Upper Vaitarna`, `Middle Vaitarna`, `Bhatsa`) with historical observations and threshold evaluation.
- **24 Municipal Wards & 7 Configurable Administrative Zones** with supply/consumption summaries and an interactive Leaflet + OpenStreetMap ward map.
- **Multilingual UI & Notifications** in **English**, **हिन्दी (Hindi)**, and **मराठी (Marathi)** powered by `i18next`, `Noto Sans`, and `Noto Sans Devanagari`.
- **Live Weather & Rainfall Monitoring** via **Open-Meteo** (Mumbai & all 7 reservoir coordinates, 7-day forecast, historical rainfall chart, and configurable heavy rainfall advisories).
- **Centralized Notifications** across In-App Notification Centre, **Brevo Transactional Email**, and **Twilio SMS** (with user preferences and explicit SMS consent).
- **Role-Based Access Control** (`Citizen`, `Water Department Officer`, `Administrator`), water-quality review flags, rule-based shortage-risk assessment, CSV/PDF reports, and an Admin Integrations console.

## Quick Start

1. Ensure MongoDB is running locally (`mongodb://127.0.0.1:27017/mumbai_wrms`).
2. Copy `server/.env.example` to `server/.env` (already pre-configured for local development) and update any optional email/SMS credentials per `API_SETUP_GUIDE.md`.
3. Install dependencies and seed initial reference data:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   npm run seed
   ```
4. Run both backend API (`http://localhost:5000`) and React frontend (`http://localhost:5173`):
   ```bash
   npm run dev
   ```

> **Note:** This application is an independent civic water-monitoring platform and is not connected to official Brihanmumbai Municipal Corporation (BMC) SCADA, household smart meters, or laboratory LIMS systems.
