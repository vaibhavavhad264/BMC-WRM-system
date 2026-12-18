function mapWmoCode(code) {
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

// Browser-side fallback used only if the hosted backend shares a rate-limited cloud IP with Open-Meteo
export async function fetchMumbaiWeatherFallback(heavyThresholdMm = 50) {
  const params = new URLSearchParams({
    latitude: '19.076',
    longitude: '72.8777',
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max',
    timezone: 'Asia/Kolkata',
    forecast_days: '7',
    past_days: '7',
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) return null;
  const raw = await res.json();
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

  const historicalRainfall = allDays.filter((d) => d.isHistorical);
  const forecast7Days = allDays.filter((d) => !d.isHistorical).slice(0, 7);
  const significantRainDays = forecast7Days.filter((d) => (d.precipitationMm ?? 0) >= heavyThresholdMm);

  return {
    available: true,
    provider: 'Open-Meteo',
    attribution: 'Weather data by Open-Meteo.com',
    location: 'Mumbai',
    timezone: 'Asia/Kolkata',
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
        ? { active: true, thresholdMm: heavyThresholdMm, days: significantRainDays }
        : { active: false, thresholdMm: heavyThresholdMm, days: [] },
  };
}

export async function fetchReservoirWeatherFallback(sources) {
  const withCoords = (sources || []).filter((s) => s.coordinates?.lat != null && s.coordinates?.lng != null);
  if (withCoords.length === 0) return [];
  const params = new URLSearchParams({
    latitude: withCoords.map((s) => s.coordinates.lat).join(','),
    longitude: withCoords.map((s) => s.coordinates.lng).join(','),
    current: 'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
    daily: 'precipitation_sum,precipitation_probability_max',
    timezone: 'Asia/Kolkata',
    forecast_days: '3',
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) return [];
  const json = await res.json();
  const resultsArray = Array.isArray(json) ? json : [json];

  return withCoords.map((src, idx) => {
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
}
