import WaterSource from '../models/WaterSource.js';
import SystemConfig from '../models/SystemConfig.js';
import { logIntegrationError, logIntegrationSuccess } from './integrationLogger.js';

const MUMBAI_COORDS = { lat: 19.076, lng: 72.8777, name: 'Mumbai' };

const cache = {
  mumbai: { data: null, fetchedAt: 0 },
  reservoirs: { data: null, fetchedAt: 0 },
};

function getCacheTtlMs() {
  const mins = Number(process.env.WEATHER_CACHE_MINUTES || 30);
  return Math.max(1, mins) * 60 * 1000;
}

const WEATHER_FETCH_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'Mumbai-WRMS/1.0 (+https://github.com/vaibhavavhad264/BMC-WRM-system)',
};

export function mapWmoCode(code) {
  const c = Number(code);
  if (c === 0) return { key: 'clear', icon: 'sun' };
  if ([1, 2].includes(c)) return { key: 'partly_cloudy', icon: 'cloud-sun' };
  if (c === 3) return { key: 'overcast', icon: 'cloud' };
  if ([45, 48].includes(c)) return { key: 'fog', icon: 'cloud-fog' };
  if ([51, 53, 55, 56, 57].includes(c)) return { key: 'drizzle', icon: 'cloud-drizzle' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(c)) return { key: 'rain', icon: 'cloud-rain' };
  if ([95, 96, 99].includes(c)) return { key: 'thunderstorm', icon: 'cloud-lightning' };
  return { key: 'cloudy', icon: 'cloud' };
}

async function fetchOpenMeteo(lat, lng, includeHistory = true) {
  const tz = process.env.WEATHER_TIMEZONE || 'Asia/Kolkata';
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lng),
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
    timezone: tz,
    forecast_days: '7',
    ...(includeHistory ? { past_days: '7' } : {}),
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  let lastErr;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: WEATHER_FETCH_HEADERS });
      if (!res.ok) {
        const err = new Error(`Open-Meteo HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt === 1 && err.status !== 429) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

function normalizeDaily(raw) {
  const daily = raw?.daily || {};
  const dates = daily.time || [];
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

  const allDays = dates.map((date, i) => ({
    date,
    isHistorical: date < todayStr,
    weatherCode: daily.weather_code?.[i] ?? null,
    condition: mapWmoCode(daily.weather_code?.[i]),
    tempMax: daily.temperature_2m_max?.[i] ?? null,
    tempMin: daily.temperature_2m_min?.[i] ?? null,
    precipitationMm: daily.precipitation_sum?.[i] ?? 0,
    precipitationProb: daily.precipitation_probability_max?.[i] ?? null,
  }));

  return {
    historicalRainfall: allDays.filter((d) => d.isHistorical),
    forecast7Days: allDays.filter((d) => !d.isHistorical).slice(0, 7),
  };
}

export async function getMumbaiWeather({ forceRefresh = false } = {}) {
  if (process.env.WEATHER_ENABLED === 'false') {
    return { available: false, reason: 'disabled', provider: 'Open-Meteo' };
  }

  const now = Date.now();
  if (!forceRefresh && cache.mumbai.data && now - cache.mumbai.fetchedAt < getCacheTtlMs()) {
    return cache.mumbai.data;
  }

  try {
    const raw = await fetchOpenMeteo(MUMBAI_COORDS.lat, MUMBAI_COORDS.lng, true);
    const config = await SystemConfig.findOne({ key: 'thresholds' }).lean();
    const heavyThreshold = config?.heavyRainfallThresholdMm ?? 50;

    const { historicalRainfall, forecast7Days } = normalizeDaily(raw);
    const significantRainDays = forecast7Days.filter((d) => (d.precipitationMm ?? 0) >= heavyThreshold);

    const payload = {
      available: true,
      provider: 'Open-Meteo',
      attribution: 'Weather data by Open-Meteo.com',
      location: MUMBAI_COORDS.name,
      timezone: process.env.WEATHER_TIMEZONE || 'Asia/Kolkata',
      lastUpdatedAt: new Date().toISOString(),
      current: {
        temperature: raw.current?.temperature_2m ?? null,
        humidity: raw.current?.relative_humidity_2m ?? null,
        precipitationMm: raw.current?.precipitation ?? 0,
        windSpeedKmh: raw.current?.wind_speed_10m ?? null,
        weatherCode: raw.current?.weather_code ?? null,
        condition: mapWmoCode(raw.current?.weather_code),
      },
      todayRainfallMm: forecast7Days[0]?.precipitationMm ?? 0,
      todayRainProb: forecast7Days[0]?.precipitationProb ?? null,
      historicalRainfall,
      forecast7Days,
      rainfallAlert:
        significantRainDays.length > 0
          ? {
              active: true,
              thresholdMm: heavyThreshold,
              days: significantRainDays,
            }
          : { active: false, thresholdMm: heavyThreshold, days: [] },
    };

    cache.mumbai = { data: payload, fetchedAt: now };
    await logIntegrationSuccess('open-meteo');
    return payload;
  } catch (err) {
    await logIntegrationError('open-meteo', err.message);
    if (cache.mumbai.data) {
      return {
        ...cache.mumbai.data,
        stale: true,
        warning: 'Showing last cached weather observation; live refresh failed.',
      };
    }
    return {
      available: false,
      provider: 'Open-Meteo',
      lastUpdatedAt: null,
      error: `Weather service temporarily unavailable (${err.message}).`,
    };
  }
}

export async function getReservoirWeather({ forceRefresh = false } = {}) {
  if (process.env.WEATHER_ENABLED === 'false') {
    return { available: false, items: [], provider: 'Open-Meteo' };
  }

  const now = Date.now();
  if (!forceRefresh && cache.reservoirs.data && now - cache.reservoirs.fetchedAt < getCacheTtlMs()) {
    return cache.reservoirs.data;
  }

  try {
    const sources = await WaterSource.find({ active: true }).sort({ withinMumbai: -1, name: 1 }).lean();
    const withCoords = sources.filter((s) => s.coordinates?.lat != null && s.coordinates?.lng != null);

    // Fetch Open-Meteo multi-coordinate batch in a single request
    const lats = withCoords.map((s) => s.coordinates.lat).join(',');
    const lngs = withCoords.map((s) => s.coordinates.lng).join(',');
    const params = new URLSearchParams({
      latitude: lats,
      longitude: lngs,
      current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
      daily: 'precipitation_sum,precipitation_probability_max',
      timezone: process.env.WEATHER_TIMEZONE || 'Asia/Kolkata',
      forecast_days: '3',
    });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    let json;
    try {
      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
        signal: controller.signal,
        headers: WEATHER_FETCH_HEADERS,
      });
      if (!res.ok) throw new Error(`Open-Meteo batch HTTP ${res.status}`);
      json = await res.json();
    } finally {
      clearTimeout(timer);
    }

    const resultsArray = Array.isArray(json) ? json : [json];
    const items = withCoords.map((src, idx) => {
      const r = resultsArray[idx] || {};
      return {
        sourceId: src._id,
        name: src.name,
        withinMumbai: src.withinMumbai,
        region: src.region,
        temperature: r.current?.temperature_2m ?? null,
        humidity: r.current?.relative_humidity_2m ?? null,
        currentPrecipitationMm: r.current?.precipitation ?? 0,
        todayForecastRainMm: r.daily?.precipitation_sum?.[0] ?? 0,
        todayRainProb: r.daily?.precipitation_probability_max?.[0] ?? null,
        condition: mapWmoCode(r.current?.weather_code),
      };
    });

    const payload = {
      available: true,
      provider: 'Open-Meteo',
      lastUpdatedAt: new Date().toISOString(),
      items,
    };

    cache.reservoirs = { data: payload, fetchedAt: now };
    await logIntegrationSuccess('open-meteo');
    return payload;
  } catch (err) {
    await logIntegrationError('open-meteo', err.message);
    if (cache.reservoirs.data) {
      return { ...cache.reservoirs.data, stale: true };
    }
    return { available: false, provider: 'Open-Meteo', items: [], lastUpdatedAt: null };
  }
}
