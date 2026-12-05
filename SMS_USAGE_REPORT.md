# SMS Usage & Safeguard Report — Mumbai Water Resource Management System

**Provider:** Twilio Messaging API  
**Strict Quota Limit:** 100 messages total on user's account

---

## 1. Summary of SMS Consumption During Audit

| Metric | Count | Notes |
|---|---:|---|
| **Mocked SMS unit/integration tests executed** | **4** | Tested `+91` phone normalization, GSM vs Unicode segment counting, disabled handling, consent enforcement, and mocked Twilio `accepted` state (`global.fetch` stubbed). |
| **Actual outbound SMS API requests made by audit** | **1** | Single real test SMS sent upon user request to verify live Twilio Trial integration (`status: accepted`, `1` segment). *(One earlier dry call failed validation before sending due to unconfigured Trial `From` number and consumed 0 quota.)* |
| **Real SMS messages accepted by Twilio (from audit)** | **1** | Accepted (`queued`) with Message SID confirmed. |
| **Estimated / confirmed SMS segments consumed (from audit)** | **1** | Confirmed `1` segment (`TWILIO_TRIAL_TEMPLATE_ID=sms_event_notifications`). |
| **Non-sending Twilio account checks performed** | **2** | Verified Account SID & Auth Token via `GET /2010-04-01/Accounts/{Sid}.json` (`active`, `Trial`) and checked `OutgoingCallerIds.json` (`0` verified caller IDs). |

---

## 2. Implemented SMS Safeguards

1. **Feature Flag Default (`SMS_ENABLED=false`):** Real outbound SMS remains off during automated tests, database seeding, and routine browser QA.
2. **Explicit User Opt-In (`smsConsent`):** Users must provide a valid `+91` Indian mobile number AND explicitly check the SMS consent box before SMS can be dispatched.
3. **Configurable Daily Cap (`SMS_DAILY_CAP=20`):** Enforced inside `server/src/services/smsService.js` using persistent counters in MongoDB `IntegrationLog`.
4. **Segment Calculator (`calculateSmsSegments`):** Tracks GSM-7 (`160`/`153` chars) vs Unicode/Devanagari (`70`/`67` chars) segments so Hindi and Marathi templates do not unexpectedly burn multiple segments.
5. **Non-Sending Account Verification Endpoint:** Added `POST /api/admin/integrations/verify-sms-config` in `integrations.js` so administrators can verify Twilio credentials with **0 SMS consumed**.
6. **Duplicate Prevention & Rate Limiting:** `eventKey` prevents duplicate notifications; `/api/admin/integrations/*` endpoints are protected by `express-rate-limit` (10 req/min).

---

## 3. Trial & Indian Delivery Notes

- Your Twilio account is currently a **Trial** account with **0 Verified Caller IDs**. On a Twilio Trial account, outbound SMS to unverified `+91` numbers will be rejected by Twilio until the recipient number is verified under **Twilio Console → Phone Numbers → Verified Caller IDs** (or until DLT registration + account upgrade for production A2P SMS).
- Remaining provider credit balance is not exposed as a message count via the basic Account endpoint; consult your Twilio Console Billing/Usage dashboard for exact remaining trial balance.
