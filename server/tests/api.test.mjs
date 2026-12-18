import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { createApp } from '../src/app.js';
import { ensureSeeded } from '../src/seed/seedData.js';
import { calculateSmsSegments, normalizeIndianPhone, sendSms } from '../src/services/smsService.js';
import { sendEmail } from '../src/services/emailService.js';
import { buildNotificationCopy, renderHtmlEmail } from '../src/services/notificationTemplates.js';

dotenv.config();

// Force isolated test database and disable real external SMS/Email during automated tests
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/mumbai_wrms_test';
process.env.EMAIL_ENABLED = 'false';
process.env.SMS_ENABLED = 'false';

let server;
let baseUrl;
let citizenToken;
let citizen2Token;
let officerToken;
let adminToken;
let testSourceId;
let createdComplaintId;
let createdReadingId;
let createdWardRecordId;

async function req(method, path, body = null, token = null) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test.before(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await ensureSeeded();
  const app = createApp({ silent: true });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}/api`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('1. Auth: Citizen registration prevents role escalation & login works for all 3 roles', async () => {
  const reg = await req('POST', '/auth/register', {
    name: 'Test Citizen',
    email: 'test.citizen@example.com',
    password: 'Password@123',
    role: 'admin', // attempted escalation must be ignored
    preferredLanguage: 'mr',
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.user.role, 'citizen');
  assert.equal(reg.data.user.preferredLanguage, 'mr');
  citizen2Token = reg.data.token;

  const badLogin = await req('POST', '/auth/login', {
    email: 'aarav.mehta@citizen.demo',
    password: 'WrongPassword',
  });
  assert.equal(badLogin.status, 401);

  const cLogin = await req('POST', '/auth/login', {
    email: 'aarav.mehta@citizen.demo',
    password: 'Demo@123',
  });
  assert.equal(cLogin.status, 200);
  assert.equal(cLogin.data.user.role, 'citizen');
  citizenToken = cLogin.data.token;

  const oLogin = await req('POST', '/auth/login', {
    email: 'priya.kulkarni@waterdept.demo',
    password: 'Demo@123',
  });
  assert.equal(oLogin.status, 200);
  assert.equal(oLogin.data.user.role, 'officer');
  officerToken = oLogin.data.token;

  const aLogin = await req('POST', '/auth/login', {
    email: 'admin@mumbaiwrms.demo',
    password: 'PassSPIT@123',
  });
  assert.equal(aLogin.status, 200);
  assert.equal(aLogin.data.user.role, 'admin');
  adminToken = aLogin.data.token;
});

test('2. Reference Inventory: 7 Reservoirs, 24 Wards, 7 Zones, and deletion protection', async () => {
  const [srcRes, wardRes, zoneRes] = await Promise.all([
    req('GET', '/sources'),
    req('GET', '/wards'),
    req('GET', '/zones'),
  ]);
  assert.equal(srcRes.status, 200);
  assert.equal(srcRes.data.sources.length, 7);
  assert.equal(srcRes.data.sources.some((s) => /powai/i.test(s.name)), false);
  testSourceId = srcRes.data.sources[0]._id;

  assert.equal(wardRes.status, 200);
  assert.equal(wardRes.data.wards.length, 24);
  assert.equal(zoneRes.status, 200);
  assert.equal(zoneRes.data.zones.length, 7);

  const delProtected = await req('DELETE', `/sources/${testSourceId}`, null, adminToken);
  assert.equal(delProtected.status, 403);
});

test('3. End-to-End Complaint Workflow, RBAC, Privacy & Invalid Transitions', async () => {
  // Officer cannot submit citizen complaint
  const officerPost = await req(
    'POST',
    '/complaints',
    { category: 'pipeline_leakage', wardCode: 'G/N', locality: 'Dadar', description: 'Leak' },
    officerToken
  );
  assert.equal(officerPost.status, 403);

  // Citizen submits complaint with GridFS photo upload
  const pngBytes = new Uint8Array([
    137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0, 144, 119, 83,
    222, 0, 0, 0, 12, 73, 68, 65, 84, 8, 215, 99, 248, 15, 4, 0, 9, 251, 3, 253, 160, 139, 131, 41, 0, 0, 0, 0, 73, 69,
    78, 68, 174, 66, 96, 130,
  ]);
  const fd = new FormData();
  fd.append('category', 'pipeline_leakage');
  fd.append('wardCode', 'G/N');
  fd.append('locality', 'Dadar TT Circle');
  fd.append('description', 'Automated test pipeline leak report');
  fd.append('photo', new Blob([pngBytes], { type: 'image/png' }), 'leak.png');

  const createdRaw = await fetch(`${baseUrl}/complaints`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${citizenToken}` },
    body: fd,
  });
  const created = { status: createdRaw.status, data: await createdRaw.json() };
  assert.equal(created.status, 201);
  assert.match(created.data.complaint.complaintCode, /^MWC-/);
  assert.equal(created.data.complaint.photoUrl, `/api/complaints/${created.data.complaint._id}/photo`);
  createdComplaintId = created.data.complaint._id;

  // Owner & officer can fetch stored photo; other citizens & anonymous users are denied
  const ownerPhoto = await fetch(`${baseUrl}/complaints/${createdComplaintId}/photo`, {
    headers: { Authorization: `Bearer ${citizenToken}` },
  });
  assert.equal(ownerPhoto.status, 200);
  assert.equal(ownerPhoto.headers.get('content-type'), 'image/png');
  await ownerPhoto.arrayBuffer();

  const otherPhoto = await fetch(`${baseUrl}/complaints/${createdComplaintId}/photo`, {
    headers: { Authorization: `Bearer ${citizen2Token}` },
  });
  assert.equal(otherPhoto.status, 403);

  const anonPhoto = await fetch(`${baseUrl}/complaints/${createdComplaintId}/photo`);
  assert.equal(anonPhoto.status, 401);

  // Another citizen cannot access private complaint detail
  const otherAccess = await req('GET', `/complaints/${createdComplaintId}`, null, citizen2Token);
  assert.equal(otherAccess.status, 403);

  // Public summary hides citizenId/email
  const pub = await req('GET', '/complaints/public');
  assert.equal(pub.status, 200);
  assert.equal('citizenId' in pub.data.complaints[0], false);

  // Invalid transition Submitted -> Resolved blocked
  const invalidTrans = await req(
    'PUT',
    `/complaints/${createdComplaintId}/status`,
    { status: 'Resolved' },
    officerToken
  );
  assert.equal(invalidTrans.status, 400);

  // Valid flow: Submitted -> Verified -> In Progress -> Resolved
  for (const st of ['Verified', 'In Progress', 'Resolved']) {
    const step = await req(
      'PUT',
      `/complaints/${createdComplaintId}/status`,
      { status: st, note: `Moved to ${st}` },
      officerToken
    );
    assert.equal(step.status, 200);
    assert.equal(step.data.complaint.status, st);
  }

  // Rejection requires reason
  const c2 = await req(
    'POST',
    '/complaints',
    { category: 'low_supply', wardCode: 'A', locality: 'Fort', description: 'Test low supply' },
    citizenToken
  );
  const badReject = await req(
    'PUT',
    `/complaints/${c2.data.complaint._id}/status`,
    { status: 'Rejected' },
    officerToken
  );
  assert.equal(badReject.status, 400);

  const okReject = await req(
    'PUT',
    `/complaints/${c2.data.complaint._id}/status`,
    { status: 'Rejected', rejectionReason: 'Duplicate report' },
    officerToken
  );
  assert.equal(okReject.status, 200);
});

test('4. Reservoir, Ward Record, Quality CRUD, Analytics & Malformed IDs', async () => {
  // Malformed ObjectId returns 400 instead of 500
  const badId = await req('GET', '/complaints/not-a-valid-id', null, adminToken);
  assert.equal(badId.status, 400);

  // Officer adds source reading
  const sr = await req(
    'POST',
    `/sources/${testSourceId}/readings`,
    { value: 5100, unit: 'ML', percentage: 63.4, dataSource: 'manual', remarks: 'Test reading' },
    officerToken
  );
  assert.equal(sr.status, 201);
  createdReadingId = sr.data.reading._id;

  // Citizen cannot delete source reading
  const citDel = await req('DELETE', `/readings/${createdReadingId}`, null, citizenToken);
  assert.equal(citDel.status, 403);

  // Admin deletes reading
  const admDel = await req('DELETE', `/readings/${createdReadingId}`, null, adminToken);
  assert.equal(admDel.status, 200);

  // Ward record CRUD
  const wr = await req(
    'POST',
    '/ward-records',
    { wardCode: 'B', period: '2026-12', metricType: 'supply', quantity: 112, unit: 'MLD' },
    officerToken
  );
  assert.equal(wr.status, 201);
  createdWardRecordId = wr.data.record._id;
  const wrDel = await req('DELETE', `/ward-records/${createdWardRecordId}`, null, adminToken);
  assert.equal(wrDel.status, 200);

  // Quality reading flags review when turbidity > 5
  const qr = await req(
    'POST',
    '/quality-readings',
    { wardCode: 'G/N', samplingLocation: 'Test Standpost', pH: 7.2, turbidity: 6.5, tds: 150 },
    officerToken
  );
  assert.equal(qr.status, 201);
  assert.equal(qr.data.reading.reviewStatus, 'Review required');

  // Analytics & Admin routes
  const sum = await req('GET', '/analytics/summary');
  assert.equal(sum.status, 200);
  assert.ok(sum.data.shortageRisk.level);

  const intgCitizen = await req('GET', '/admin/integrations', null, citizenToken);
  assert.equal(intgCitizen.status, 403);
  const intgAdmin = await req('GET', '/admin/integrations', null, adminToken);
  assert.equal(intgAdmin.status, 200);
});

test('5. Mocked Email & SMS Notifications (0 real SMS consumed)', async () => {
  // Phone normalization & segment calculation
  assert.equal(normalizeIndianPhone('9876543210'), '+919876543210');
  assert.equal(normalizeIndianPhone('12345'), '');
  assert.equal(calculateSmsSegments('Mumbai Water: Complaint MWC-1 resolved.'), 1);
  assert.ok(calculateSmsSegments('मुंबई जल: '.repeat(12)) >= 2);

  // Disabled checks
  const disabledSms = await sendSms({ toPhone: '+919876543210', body: 'Test', hasConsent: true });
  assert.equal(disabledSms.status, 'disabled');

  const disabledEmail = await sendEmail({ toEmail: 'a@b.com', subject: 'Test', htmlContent: '<p>Hi</p>' });
  assert.equal(disabledEmail.status, 'disabled');

  // Mocked provider responses
  const origFetch = global.fetch;
  process.env.EMAIL_ENABLED = 'true';
  process.env.BREVO_API_KEY = 'xkeysib-mock-test';
  process.env.EMAIL_FROM_ADDRESS = 'noreply@example.com';
  process.env.SMS_ENABLED = 'true';
  process.env.TWILIO_ACCOUNT_SID = 'ACmocktest';
  process.env.TWILIO_AUTH_TOKEN = 'mocktoken';
  process.env.TWILIO_PHONE_NUMBER = '+15005550006';

  try {
    global.fetch = async (url) => {
      if (String(url).includes('brevo')) {
        return { ok: true, status: 201, json: async () => ({ messageId: '<mock-id>' }) };
      }
      return { ok: true, status: 201, json: async () => ({ sid: 'SMmock999', status: 'queued' }) };
    };

    const html = renderHtmlEmail({
      lang: 'hi',
      recipientName: 'Aarav',
      subject: 'Test',
      bodyText: 'Test body',
      refCode: 'MWC-2026-1001',
      status: 'Resolved',
    });
    assert.ok(html.includes('समाधान हो गया'));

    const emailOk = await sendEmail({ toEmail: 'a@b.com', toName: 'Aarav', subject: 'Test', htmlContent: html });
    assert.equal(emailOk.status, 'accepted');

    const mrSms = buildNotificationCopy('complaint_status', { complaintCode: 'MWC-1', wardCode: 'A', status: 'Verified' }, 'mr').sms;
    const smsOk = await sendSms({ toPhone: '+919876543210', body: mrSms, hasConsent: true });
    assert.equal(smsOk.status, 'accepted');

    // Without consent, SMS must not send
    const noConsent = await sendSms({ toPhone: '+919876543210', body: 'Test', hasConsent: false });
    assert.equal(noConsent.status, 'disabled');

    // WhatsApp Sandbox mode sends full custom text with whatsapp: prefix
    let capturedBody = '';
    global.fetch = async (_url, opts) => {
      capturedBody = opts.body;
      return { ok: true, status: 201, json: async () => ({ sid: 'SMwa123', status: 'queued' }) };
    };
    process.env.TWILIO_PHONE_NUMBER = 'whatsapp:+14155238886';
    process.env.TWILIO_TRIAL_TEMPLATE_ID = 'sms_event_notifications';
    const waRes = await sendSms({
      toPhone: '+919876540000',
      body: 'Mumbai Water: Custom alert test',
      hasConsent: true,
    });
    assert.equal(waRes.status, 'accepted');
    assert.ok(capturedBody.includes('To=whatsapp%3A%2B919876540000'));
    assert.ok(capturedBody.includes('Mumbai+Water'));
  } finally {
    global.fetch = origFetch;
    process.env.EMAIL_ENABLED = 'false';
    process.env.SMS_ENABLED = 'false';
    delete process.env.TWILIO_TRIAL_TEMPLATE_ID;
  }
});

test('6. ML Endpoints & Graceful Offline Fallback (Mocked FastAPI, 0 SMS/Email)', async () => {
  const origFetch = global.fetch;
  const origMlEnabled = process.env.ML_ENABLED;
  const origMlUrl = process.env.ML_SERVICE_URL;

  try {
    // 6a. Graceful fallback when ML service is disabled
    process.env.ML_ENABLED = 'false';
    const disabledShortage = await req('GET', '/ml/shortage-risk?refresh=true');
    assert.equal(disabledShortage.status, 200);
    assert.equal(disabledShortage.data.available, false);

    const disabledDemand = await req('GET', '/ml/demand-forecast?refresh=true');
    assert.equal(disabledDemand.status, 200);
    assert.equal(disabledDemand.data.available, false);

    // 6b. Mocked FastAPI response through Express proxy endpoints (with X-API-Key guard)
    process.env.ML_ENABLED = 'true';
    process.env.ML_SERVICE_URL = 'http://127.0.0.1:8000';
    process.env.ML_SERVICE_API_KEY = 'ci-test-ml-secret';
    global.fetch = async (url, opts) => {
      const target = String(url);
      // Pass local Express API test requests through to the real in-process server
      if (target.includes('/api/')) {
        return origFetch(url, opts);
      }
      if (target.includes(':8000')) {
        assert.equal(opts?.headers?.['X-API-Key'], 'ci-test-ml-secret');
      }
      if (target.includes('/predict/shortage')) {
        const body = JSON.parse(opts.body);
        assert.ok(typeof body.reservoir_storage_pct === 'number');
        return {
          ok: true,
          status: 200,
          json: async () => ({
            predicted_risk: 'Moderate Risk',
            probabilities: { 'Low Risk': 0.1, 'Moderate Risk': 0.8, 'High Risk': 0.1 },
            contributing_factors: ['storage_decreasing', 'rainfall_low'],
            inputs_used: body,
            predicted_at: new Date().toISOString(),
            algorithm: 'DecisionTreeClassifier',
            max_depth: 4,
            disclaimer: 'Mocked ML disclaimer',
          }),
        };
      }
      if (target.includes('/predict/demand')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            predicted_demand_mld: 4312.5,
            prev_month_demand_mld: 4260.0,
            change_pct: 1.2,
            unit: 'MLD',
            inputs_used: {
              month: 5,
              prev_month_demand_mld: 4260.0,
              avg_temp_c: 30.2,
              monthly_rainfall_mm: 12.4,
              weather_input_is_climate_estimate: true,
            },
            predicted_at: new Date().toISOString(),
            algorithm: 'LinearRegression',
            historical_series: [
              { period: '2025-11', water_demand_mld: 4210.0, avg_temp_c: 27.8, monthly_rainfall_mm: 15.0 },
              { period: '2025-12', water_demand_mld: 4260.0, avg_temp_c: 26.2, monthly_rainfall_mm: 2.0 },
            ],
            disclaimer: 'Mocked demand disclaimer',
          }),
        };
      }
      if (target.includes('/model-info')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            shortage_model: { loaded: true, algorithm: 'DecisionTreeClassifier', max_depth: 4 },
            demand_model: { loaded: true, algorithm: 'LinearRegression' },
          }),
        };
      }
      // Fallback for Open-Meteo fetch inside getMumbaiWeather if invoked uncached
      return {
        ok: true,
        status: 200,
        json: async () => ({
          current: { temperature_2m: 29.0, rain: 0 },
          daily: { time: [], precipitation_sum: [] },
        }),
      };
    };

    const shortageOk = await req('GET', '/ml/shortage-risk?refresh=true');
    assert.equal(shortageOk.status, 200);
    assert.equal(shortageOk.data.available, true);
    assert.equal(shortageOk.data.predicted_risk, 'Moderate Risk');

    const demandOk = await req('GET', '/ml/demand-forecast?refresh=true');
    assert.equal(demandOk.status, 200);
    assert.equal(demandOk.data.available, true);
    assert.equal(demandOk.data.predicted_demand_mld, 4312.5);

    const infoOk = await req('GET', '/ml/model-info');
    assert.equal(infoOk.status, 200);
    assert.equal(infoOk.data.available, true);
  } finally {
    global.fetch = origFetch;
    if (origMlEnabled === undefined) delete process.env.ML_ENABLED;
    else process.env.ML_ENABLED = origMlEnabled;
    if (origMlUrl === undefined) delete process.env.ML_SERVICE_URL;
    else process.env.ML_SERVICE_URL = origMlUrl;
    delete process.env.ML_SERVICE_API_KEY;
  }
});

test('14. Admin Announcements: Citizen-only broadcast delivers strictly to citizens, plus officer/all and validation', async () => {
  // Non-admin must be rejected
  const forbidden = await req(
    'POST',
    '/admin/integrations/announce',
    { targetRole: 'citizen', title: 'Test', message: 'Blocked' },
    citizenToken
  );
  assert.equal(forbidden.status, 403);

  // Invalid targetRole must be rejected
  const invalid = await req(
    'POST',
    '/admin/integrations/announce',
    { targetRole: 'invalid_role', title: 'Test', message: 'Invalid' },
    adminToken
  );
  assert.equal(invalid.status, 400);

  // Citizen-only broadcast
  const citizenTitle = 'Citizen Water Supply Advisory';
  const citizenMsg = 'Scheduled valve maintenance in Ward G/N tomorrow 10 AM - 12 PM.';
  const resCitizen = await req(
    'POST',
    '/admin/integrations/announce',
    { targetRole: 'citizen', title: citizenTitle, message: citizenMsg },
    adminToken
  );
  assert.equal(resCitizen.status, 200);
  assert.equal(resCitizen.data.targetRole, 'citizen');
  assert.ok(resCitizen.data.recipientCount >= 2); // seeded citizen + newly registered citizen2

  // Citizen receives the notification; officer does NOT receive the citizen-only notification
  const cNotifs = await req('GET', '/notifications', null, citizenToken);
  assert.equal(cNotifs.status, 200);
  assert.ok(cNotifs.data.notifications.some((n) => n.title === citizenTitle && n.message === citizenMsg));

  const c2Notifs = await req('GET', '/notifications', null, citizen2Token);
  assert.equal(c2Notifs.status, 200);
  assert.ok(c2Notifs.data.notifications.some((n) => n.title === citizenTitle && n.message === citizenMsg));

  const oNotifsBefore = await req('GET', '/notifications', null, officerToken);
  assert.equal(oNotifsBefore.status, 200);
  assert.equal(
    oNotifsBefore.data.notifications.some((n) => n.title === citizenTitle),
    false
  );

  // Officer-only broadcast
  const officerTitle = 'Officer Field Inspection Dispatch';
  const resOfficer = await req(
    'POST',
    '/admin/integrations/announce',
    { targetRole: 'officer', title: officerTitle, message: 'Inspect Bhatsa intake telemetry.' },
    adminToken
  );
  assert.equal(resOfficer.status, 200);
  assert.equal(resOfficer.data.targetRole, 'officer');

  const oNotifsAfter = await req('GET', '/notifications', null, officerToken);
  assert.ok(oNotifsAfter.data.notifications.some((n) => n.title === officerTitle));

  const cNotifsAfterOfficer = await req('GET', '/notifications', null, citizenToken);
  assert.equal(
    cNotifsAfterOfficer.data.notifications.some((n) => n.title === officerTitle),
    false
  );

  // All-users broadcast
  const allTitle = 'Citywide Monsoon Preparedness Notice';
  const resAll = await req(
    'POST',
    '/admin/integrations/announce',
    { targetRole: 'all', title: allTitle, message: 'All reservoirs monitored 24x7.' },
    adminToken
  );
  assert.equal(resAll.status, 200);
  assert.equal(resAll.data.targetRole, 'all');

  const [cAll, oAll, aAll] = await Promise.all([
    req('GET', '/notifications', null, citizenToken),
    req('GET', '/notifications', null, officerToken),
    req('GET', '/notifications', null, adminToken),
  ]);
  assert.ok(cAll.data.notifications.some((n) => n.title === allTitle));
  assert.ok(oAll.data.notifications.some((n) => n.title === allTitle));
  assert.ok(aAll.data.notifications.some((n) => n.title === allTitle));
});
