import WaterSource from '../models/WaterSource.js';
import SourceReading from '../models/SourceReading.js';
import WardWaterRecord from '../models/WardWaterRecord.js';
import Complaint from '../models/Complaint.js';
import SystemConfig from '../models/SystemConfig.js';
import { getMumbaiWeather } from '../services/weatherService.js';

export async function getActiveConfig() {
  let config = await SystemConfig.findOne({ key: 'thresholds' });
  if (!config) {
    config = await SystemConfig.create({ key: 'thresholds' });
  }
  return config;
}

export function classifySourceLevel(latestReading, config) {
  if (!latestReading) {
    return { status: 'No recent data', reason: 'No observations recorded for this source.' };
  }
  const ageDays = (Date.now() - new Date(latestReading.observedAt).getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays > (config?.staleReadingDays ?? 14)) {
    return {
      status: 'No recent data',
      reason: `Latest observation is ${Math.floor(ageDays)} days old (exceeds ${config.staleReadingDays}-day freshness rule).`,
    };
  }
  if (latestReading.percentage === null || latestReading.percentage === undefined) {
    return {
      status: 'No percentage',
      reason: 'Value recorded without verified percentage baseline.',
    };
  }
  const pct = latestReading.percentage;
  const warnMin = config?.sourceWarningMinPct ?? 30;
  const normMin = config?.sourceNormalMinPct ?? 50;
  if (pct < warnMin) {
    return { status: 'Critical', reason: `${pct}% is below configured ${warnMin}% Critical rule.` };
  }
  if (pct <= normMin) {
    return {
      status: 'Warning',
      reason: `${pct}% is within configured ${warnMin}–${normMin}% Warning rule.`,
    };
  }
  return { status: 'Normal', reason: `${pct}% exceeds configured ${normMin}% Normal rule.` };
}

export function evaluateQualityReading(reading, config) {
  const ranges = config?.qualityRanges || { phMin: 6.5, phMax: 8.5, turbidityMax: 5, tdsMax: 500 };
  const hasAny = reading.pH !== null && reading.pH !== undefined
    || reading.turbidity !== null && reading.turbidity !== undefined
    || reading.tds !== null && reading.tds !== undefined;

  if (!hasAny) {
    return { reviewStatus: 'Data unavailable', flagReasons: ['No parameter measurements provided'] };
  }

  const flagReasons = [];
  if (reading.pH !== null && reading.pH !== undefined) {
    if (reading.pH < ranges.phMin || reading.pH > ranges.phMax) {
      flagReasons.push(`pH ${reading.pH} outside configured range (${ranges.phMin}–${ranges.phMax})`);
    }
  }
  if (reading.turbidity !== null && reading.turbidity !== undefined) {
    if (reading.turbidity > ranges.turbidityMax) {
      flagReasons.push(`Turbidity ${reading.turbidity} NTU exceeds configured max (${ranges.turbidityMax} NTU)`);
    }
  }
  if (reading.tds !== null && reading.tds !== undefined) {
    if (reading.tds > ranges.tdsMax) {
      flagReasons.push(`TDS ${reading.tds} mg/L exceeds configured max (${ranges.tdsMax} mg/L)`);
    }
  }

  return {
    reviewStatus: flagReasons.length > 0 ? 'Review required' : 'Within configured range',
    flagReasons,
  };
}

/**
 * Transparent rule-based Water Shortage Risk Indicator (FR9).
 * Never uses AI/ML or guarantees future supply; explains exact rules & records evaluated.
 */
export async function computeShortageRisk() {
  const config = await getActiveConfig();
  const sources = await WaterSource.find({ active: true }).lean();
  const latestBySource = [];

  for (const src of sources) {
    const latest = await SourceReading.findOne({ sourceId: src._id })
      .sort({ observedAt: -1 })
      .lean();
    const classification = classifySourceLevel(latest, config);
    latestBySource.push({ source: src, latest, classification });
  }

  const validSourceReadings = latestBySource.filter(
    (s) => s.latest && s.classification.status !== 'No recent data' && s.latest.percentage !== null && s.latest.percentage !== undefined
  );

  const criticalSources = validSourceReadings.filter((s) => s.classification.status === 'Critical');
  const warningSources = validSourceReadings.filter((s) => s.classification.status === 'Warning');

  const unresolvedLeakages = await Complaint.countDocuments({
    category: { $in: ['pipeline_leakage', 'low_supply'] },
    status: { $in: ['Submitted', 'Verified', 'In Progress'] },
  });

  const wardRecordsCount = await WardWaterRecord.countDocuments();
  let weatherSummary = null;
  try {
    const w = await getMumbaiWeather();
    if (w?.available) {
      const next7Total = (w.forecast7Days || []).reduce((sum, d) => sum + (d.precipitationMm || 0), 0);
      weatherSummary = {
        provider: w.provider,
        todayRainfallMm: w.todayRainfallMm,
        forecast7DayTotalMm: Number(next7Total.toFixed(1)),
      };
    }
  } catch {
    // Weather unavailable does not block risk evaluation
  }

  if (validSourceReadings.length < 3) {
    return {
      level: 'Insufficient data to assess risk',
      recommendation: 'Record fresh percentage observations for at least 3 of the 7 principal reservoirs.',
      recordsConsidered: {
        reservoirsWithValidReadings: validSourceReadings.length,
        totalReservoirs: sources.length,
        criticalSources: criticalSources.map((c) => c.source.name),
        warningSources: warningSources.map((w) => w.source.name),
        unresolvedLeakageOrSupplyComplaints: unresolvedLeakages,
        wardRecordsAvailable: wardRecordsCount,
        weatherSummary,
        rainfallNote: config.rainfallSummaryNote,
      },
      rulesApplied: [
        `Normal > ${config.sourceNormalMinPct}%, Warning ${config.sourceWarningMinPct}–${config.sourceNormalMinPct}%, Critical < ${config.sourceWarningMinPct}%.`,
        `Freshness window: ${config.staleReadingDays} days.`,
      ],
      disclaimer:
        'Rule-based threshold indicator using stored observations and Open-Meteo weather context — not an AI forecast or official BMC notice.',
    };
  }

  let level = 'Low';
  let recommendation = 'No configured source thresholds are breached and indicators are stable.';

  if (criticalSources.length >= 1 || warningSources.length >= 3 || (warningSources.length >= 2 && unresolvedLeakages >= 5)) {
    level = 'High';
    recommendation = 'Recommend officer verification and field investigation of affected sources and ward complaints.';
  } else if (warningSources.length >= 1 || unresolvedLeakages >= 4) {
    level = 'Moderate';
    recommendation = 'Recommend officer review of warning-level reservoir readings and open supply/leakage complaints.';
  }

  return {
    level,
    recommendation,
    recordsConsidered: {
      reservoirsWithValidReadings: validSourceReadings.length,
      totalReservoirs: sources.length,
      criticalSources: criticalSources.map((c) => `${c.source.name} (${c.latest.percentage}%)`),
      warningSources: warningSources.map((w) => `${w.source.name} (${w.latest.percentage}%)`),
      unresolvedLeakageOrSupplyComplaints: unresolvedLeakages,
      wardRecordsAvailable: wardRecordsCount,
      weatherSummary,
      rainfallNote: config.rainfallSummaryNote,
    },
    rulesApplied: [
      `Critical source threshold: < ${config.sourceWarningMinPct}% (High risk if >= 1 critical source)`,
      `Warning source threshold: ${config.sourceWarningMinPct}–${config.sourceNormalMinPct}% (Moderate if >= 1 warning; High if >= 3 warning or >= 2 warning with >= 5 open leakage/low-supply complaints)`,
      `Open leakage / low-supply complaint trigger: >= 4 unresolved complaints contributes to Moderate risk`,
    ],
    disclaimer:
      'Rule-based threshold indicator using configured project rules and Open-Meteo weather context — not an AI forecast or guaranteed supply schedule.',
  };
}
