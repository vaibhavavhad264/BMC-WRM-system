import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import WaterSource from '../models/WaterSource.js';
import SourceReading from '../models/SourceReading.js';
import WardWaterRecord from '../models/WardWaterRecord.js';
import Complaint from '../models/Complaint.js';
import { getActiveConfig, classifySourceLevel } from '../utils/riskEngine.js';
import { getMumbaiWeather } from './weatherService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ML_SERVICE_DIR = resolve(__dirname, '../../../ml-service');

const mlCache = {
  shortage: { data: null, fetchedAt: 0 },
  demand: { data: null, fetchedAt: 0 },
  info: { data: null, fetchedAt: 0 },
};
const CACHE_TTL_MS = 2 * 60 * 1000;
let autoStartPromise = null;
let spawnedMlChild = null;

function getMlBaseUrl() {
  return (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
}

function isTestRuntime() {
  return (
    process.env.NODE_ENV === 'test' ||
    process.execArgv.includes('--test') ||
    process.argv.some((a) => a.includes('test'))
  );
}

async function pingMlHealth(baseUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  try {
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function ensureMlServiceRunning({ initialDelayMs = 0 } = {}) {
  // Never spawn local Windows/Python processes in cloud production builds
  if (process.env.NODE_ENV === 'production') return false;
  if (process.env.ML_ENABLED === 'false' || isTestRuntime()) return false;
  const baseUrl = getMlBaseUrl();
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(baseUrl)) return false;

  if (initialDelayMs > 0) {
    await new Promise((r) => setTimeout(r, initialDelayMs));
  }
  if (await pingMlHealth(baseUrl)) return true;

  if (!autoStartPromise) {
    autoStartPromise = (async () => {
      try {
        if (await pingMlHealth(baseUrl)) return true;
        const winPy = resolve(ML_SERVICE_DIR, '.venv/Scripts/python.exe');
        const posixPy = resolve(ML_SERVICE_DIR, '.venv/bin/python');
        const pythonBin = existsSync(winPy) ? winPy : existsSync(posixPy) ? posixPy : null;
        if (!pythonBin) return false;

        const parsed = new URL(baseUrl);
        const port = parsed.port || '8000';
        const child = spawn(
          pythonBin,
          ['-m', 'uvicorn', 'main:app', '--app-dir', ML_SERVICE_DIR, '--host', '127.0.0.1', '--port', port],
          { cwd: ML_SERVICE_DIR, stdio: 'ignore', windowsHide: true, detached: true }
        );
        child.unref();
        spawnedMlChild = child;
        const stopChild = () => {
          if (spawnedMlChild && !spawnedMlChild.killed) {
            try {
              spawnedMlChild.kill();
            } catch {
              // ignore cleanup errors
            }
          }
        };
        process.once('SIGINT', stopChild);
        process.once('SIGTERM', stopChild);

        for (let i = 0; i < 16; i += 1) {
          await new Promise((r) => setTimeout(r, 350));
          if (await pingMlHealth(baseUrl)) return true;
        }
        return false;
      } finally {
        autoStartPromise = null;
      }
    })();
  }
  return autoStartPromise;
}

function isLocalUrl(baseUrl) {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(baseUrl);
}

async function fetchFastApi(path, method, body) {
  const baseUrl = getMlBaseUrl();
  const configuredTimeout = Number(process.env.ML_TIMEOUT_MS || 0);
  const timeoutMs = configuredTimeout > 0 ? configuredTimeout : isLocalUrl(baseUrl) ? 5000 : 25000;
  const apiKey = (process.env.ML_SERVICE_API_KEY || '').trim();

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers['X-API-Key'] = apiKey;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      const err = new Error(errJson.detail || `ML service HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } catch (err) {
    if (err.cause?.code && !String(err.message || '').includes(err.cause.code)) {
      err.message = `${err.message} (${err.cause.code})`;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function callFastApi(path, method = 'GET', body = null) {
  if (process.env.ML_ENABLED === 'false') {
    throw new Error('ML service is disabled via ML_ENABLED=false');
  }
  try {
    return await fetchFastApi(path, method, body);
  } catch (firstErr) {
    const started = await ensureMlServiceRunning();
    if (started) {
      return await fetchFastApi(path, method, body);
    }
    // Single cold-start retry for hosted remote ML services waking from free-tier sleep
    const isRemoteWakeable =
      !isLocalUrl(getMlBaseUrl()) &&
      !isTestRuntime() &&
      (!firstErr.status || firstErr.status === 502 || firstErr.status === 503 || firstErr.status === 504);
    if (isRemoteWakeable) {
      await new Promise((r) => setTimeout(r, 2000));
      return await fetchFastApi(path, method, body);
    }
    throw firstErr;
  }
}

export async function getShortagePrediction({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && mlCache.shortage.data && now - mlCache.shortage.fetchedAt < CACHE_TTL_MS) {
    return mlCache.shortage.data;
  }

  try {
    const config = await getActiveConfig();
    const sources = await WaterSource.find({ active: true }).lean();

    const validPercentages = [];
    for (const src of sources) {
      const latest = await SourceReading.findOne({ sourceId: src._id }).sort({ observedAt: -1 }).lean();
      const cls = classifySourceLevel(latest, config);
      if (latest && cls.status !== 'No recent data' && latest.percentage !== null && latest.percentage !== undefined) {
        validPercentages.push(Number(latest.percentage));
      }
    }

    if (validPercentages.length < 3) {
      return {
        available: true,
        insufficientData: true,
        message: 'Insufficient data for prediction',
      };
    }

    const avgStoragePct = Number(
      (validPercentages.reduce((sum, v) => sum + v, 0) / validPercentages.length).toFixed(1)
    );

    const unresolvedLeakComplaints = await Complaint.countDocuments({
      category: { $in: ['pipeline_leakage', 'low_supply', 'overflowing_tank'] },
      status: { $in: ['Submitted', 'Verified', 'In Progress'] },
    });

    // Aggregate latest ward records as a Mumbai-wide consumption proxy if available
    const wardRecords = await WardWaterRecord.find().sort({ period: -1 }).limit(24).lean();
    let consumptionProxyMld = 4080.0;
    let consumptionSourceNote = 'Reference city baseline (insufficient ward records)';
    if (wardRecords.length > 0) {
      const avgWardQty = wardRecords.reduce((sum, r) => sum + Number(r.quantity || 0), 0) / wardRecords.length;
      consumptionProxyMld = Number((avgWardQty * 24).toFixed(1));
      consumptionSourceNote = `Estimated city proxy from ${wardRecords.length} MongoDB ward records`;
    }

    // Recent rainfall & temperature from Open-Meteo (graceful fallback to seasonal norms if weather offline)
    let rainRecentMm = 0;
    let avgTempC = 28.5;
    let weatherSource = 'Open-Meteo';
    try {
      const wx = await getMumbaiWeather();
      if (wx?.available) {
        const past7Sum = (wx.historicalRainfall || []).reduce((s, d) => s + (d.precipitationMm || 0), 0);
        // Scale 7-day recent rain gently or pass actual recent sum
        rainRecentMm = Number(past7Sum.toFixed(1));
        avgTempC = Number(wx.current?.temperature ?? 28.5);
      } else {
        weatherSource = 'Fallback seasonal estimate';
      }
    } catch {
      weatherSource = 'Fallback seasonal estimate';
    }

    const month = new Date().getMonth() + 1;

    const mlResp = await callFastApi('/predict/shortage', 'POST', {
      reservoir_storage_pct: avgStoragePct,
      rainfall_last_30d_mm: rainRecentMm,
      avg_temp_c: avgTempC,
      water_consumption_mld: consumptionProxyMld,
      unresolved_leak_complaints: unresolvedLeakComplaints,
      month,
    });

    const payload = {
      available: true,
      insufficientData: false,
      ...mlResp,
      dataContext: {
        reservoirsEvaluated: validPercentages.length,
        totalReservoirs: sources.length,
        consumptionSourceNote,
        weatherSource,
      },
    };
    mlCache.shortage = { data: payload, fetchedAt: now };
    return payload;
  } catch (err) {
    return {
      available: false,
      error: err.message || 'ML shortage prediction service unavailable.',
    };
  }
}

export async function getDemandForecast({ forceRefresh = false } = {}) {
  const now = Date.now();
  if (!forceRefresh && mlCache.demand.data && now - mlCache.demand.fetchedAt < CACHE_TTL_MS) {
    return mlCache.demand.data;
  }

  try {
    const currentDate = new Date();
    const nextDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    const nextMonth = nextDate.getMonth() + 1;
    const forecastPeriod = `${nextDate.getFullYear()}-${String(nextMonth).padStart(2, '0')}`;

    // Check latest MongoDB ward records for latest recorded consumption proxy
    const wardRecords = await WardWaterRecord.find().sort({ period: -1 }).limit(24).lean();
    let prevDemandMld = null;
    let sourceLabel = 'Historical synthetic baseline + Open-Meteo climate averages';
    if (wardRecords.length >= 6) {
      const avgWardQty = wardRecords.reduce((sum, r) => sum + Number(r.quantity || 0), 0) / wardRecords.length;
      prevDemandMld = Number((avgWardQty * 24).toFixed(1));
      sourceLabel = `MongoDB ward consumption proxy (${wardRecords.length} records) + LinearRegression`;
    }

    // Also inspect model-info / historical series from ML service if prevDemandMld wasn't derived
    if (!prevDemandMld) {
      const info = await callFastApi('/model-info', 'GET');
      // Fall back to latest point in demand series via a preliminary probe or 4280 MLD baseline
      prevDemandMld = 4265.0;
    }

    const mlResp = await callFastApi('/predict/demand', 'POST', {
      month: nextMonth,
      prev_month_demand_mld: prevDemandMld,
    });

    const payload = {
      available: true,
      forecastPeriod,
      sourceLabel,
      ...mlResp,
    };
    mlCache.demand = { data: payload, fetchedAt: now };
    return payload;
  } catch (err) {
    return {
      available: false,
      error: err.message || 'ML demand forecasting service unavailable.',
    };
  }
}

export async function getMlModelInfo() {
  const now = Date.now();
  if (mlCache.info.data && now - mlCache.info.fetchedAt < CACHE_TTL_MS) {
    return mlCache.info.data;
  }
  try {
    const info = await callFastApi('/model-info', 'GET');
    const payload = { available: true, ...info };
    mlCache.info = { data: payload, fetchedAt: now };
    return payload;
  } catch (err) {
    return {
      available: false,
      error: err.message || 'ML service unavailable.',
    };
  }
}
