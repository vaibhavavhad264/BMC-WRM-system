import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import AdminZone from '../models/AdminZone.js';
import Ward from '../models/Ward.js';
import WaterSource from '../models/WaterSource.js';
import SourceReading from '../models/SourceReading.js';
import WardWaterRecord from '../models/WardWaterRecord.js';
import QualityReading from '../models/QualityReading.js';
import Complaint from '../models/Complaint.js';
import Alert from '../models/Alert.js';
import ConservationTip from '../models/ConservationTip.js';
import SystemConfig from '../models/SystemConfig.js';
import { evaluateQualityReading } from '../utils/riskEngine.js';
import { syncSourceThresholdAlert, syncQualityReviewAlert, syncComplaintSlaAlerts } from '../utils/alertEngine.js';

const ZONES_SEED = [
  {
    zoneCode: 'ZONE-1',
    zoneName: 'Zone I – Island City South',
    wardCodes: ['A', 'B', 'C', 'D', 'E'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
  {
    zoneCode: 'ZONE-2',
    zoneName: 'Zone II – Island City North',
    wardCodes: ['F/S', 'F/N', 'G/S', 'G/N'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
  {
    zoneCode: 'ZONE-3',
    zoneName: 'Zone III – Western Suburbs South',
    wardCodes: ['H/E', 'H/W', 'K/E'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
  {
    zoneCode: 'ZONE-4',
    zoneName: 'Zone IV – Western Suburbs Central',
    wardCodes: ['K/W', 'P/S', 'P/N'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
  {
    zoneCode: 'ZONE-5',
    zoneName: 'Zone V – Eastern Suburbs South',
    wardCodes: ['L', 'M/E', 'M/W'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
  {
    zoneCode: 'ZONE-6',
    zoneName: 'Zone VI – Eastern Suburbs North',
    wardCodes: ['N', 'S', 'T'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
  {
    zoneCode: 'ZONE-7',
    zoneName: 'Zone VII – Western Suburbs North',
    wardCodes: ['R/S', 'R/C', 'R/N'],
    notes: 'Configurable BMC administrative zone reference (not a hydraulic distribution zone).',
  },
];

const WARDS_SEED = [
  { wardCode: 'A', wardName: 'Ward A', localities: 'Colaba, Cuffe Parade, Fort, Navy Nagar', adminZoneCode: 'ZONE-1', centroid: { lat: 18.922, lng: 72.831 } },
  { wardCode: 'B', wardName: 'Ward B', localities: 'Dongri, Masjid Bunder, Mohammed Ali Road', adminZoneCode: 'ZONE-1', centroid: { lat: 18.955, lng: 72.836 } },
  { wardCode: 'C', wardName: 'Ward C', localities: 'Marine Lines, Kalbadevi, Bhuleshwar', adminZoneCode: 'ZONE-1', centroid: { lat: 18.947, lng: 72.827 } },
  { wardCode: 'D', wardName: 'Ward D', localities: 'Grant Road, Malabar Hill, Tardeo, Girgaon', adminZoneCode: 'ZONE-1', centroid: { lat: 18.961, lng: 72.811 } },
  { wardCode: 'E', wardName: 'Ward E', localities: 'Byculla, Mazgaon, Mumbai Central, Agripada', adminZoneCode: 'ZONE-1', centroid: { lat: 18.976, lng: 72.832 } },
  { wardCode: 'F/S', wardName: 'Ward F/South', localities: 'Parel, Sewri, Lalbaug, Cotton Green', adminZoneCode: 'ZONE-2', centroid: { lat: 19.002, lng: 72.842 } },
  { wardCode: 'F/N', wardName: 'Ward F/North', localities: 'Matunga, Sion, Wadala, Antop Hill', adminZoneCode: 'ZONE-2', centroid: { lat: 19.035, lng: 72.861 } },
  { wardCode: 'G/S', wardName: 'Ward G/South', localities: 'Worli, Lower Parel, Prabhadevi', adminZoneCode: 'ZONE-2', centroid: { lat: 19.009, lng: 72.824 } },
  { wardCode: 'G/N', wardName: 'Ward G/North', localities: 'Dadar, Mahim, Dharavi', adminZoneCode: 'ZONE-2', centroid: { lat: 19.032, lng: 72.845 } },
  { wardCode: 'H/E', wardName: 'Ward H/East', localities: 'Bandra East, Santacruz East, Kalina', adminZoneCode: 'ZONE-3', centroid: { lat: 19.069, lng: 72.856 } },
  { wardCode: 'H/W', wardName: 'Ward H/West', localities: 'Bandra West, Khar West, Santacruz West', adminZoneCode: 'ZONE-3', centroid: { lat: 19.064, lng: 72.832 } },
  { wardCode: 'K/E', wardName: 'Ward K/East', localities: 'Andheri East, Jogeshwari East, Vile Parle East', adminZoneCode: 'ZONE-3', centroid: { lat: 19.115, lng: 72.866 } },
  { wardCode: 'K/W', wardName: 'Ward K/West', localities: 'Andheri West, Juhu, Versova, Vile Parle West', adminZoneCode: 'ZONE-4', centroid: { lat: 19.124, lng: 72.827 } },
  { wardCode: 'P/S', wardName: 'Ward P/South', localities: 'Goregaon East & West, Aarey Colony edge', adminZoneCode: 'ZONE-4', centroid: { lat: 19.164, lng: 72.849 } },
  { wardCode: 'P/N', wardName: 'Ward P/North', localities: 'Malad East & West, Marve, Madh', adminZoneCode: 'ZONE-4', centroid: { lat: 19.187, lng: 72.836 } },
  { wardCode: 'L', wardName: 'Ward L', localities: 'Kurla East & West, Saki Naka, Chandivali', adminZoneCode: 'ZONE-5', centroid: { lat: 19.082, lng: 72.885 } },
  { wardCode: 'M/E', wardName: 'Ward M/East', localities: 'Govandi, Mankhurd, Deonar, Trombay', adminZoneCode: 'ZONE-5', centroid: { lat: 19.054, lng: 72.922 } },
  { wardCode: 'M/W', wardName: 'Ward M/West', localities: 'Chembur, Tilak Nagar, Mahul', adminZoneCode: 'ZONE-5', centroid: { lat: 19.052, lng: 72.897 } },
  { wardCode: 'N', wardName: 'Ward N', localities: 'Ghatkopar East & West, Vikhroli West', adminZoneCode: 'ZONE-6', centroid: { lat: 19.086, lng: 72.909 } },
  { wardCode: 'S', wardName: 'Ward S', localities: 'Bhandup, Kanjurmarg, Vikhroli East, Powai area', adminZoneCode: 'ZONE-6', centroid: { lat: 19.144, lng: 72.931 } },
  { wardCode: 'T', wardName: 'Ward T', localities: 'Mulund East & West', adminZoneCode: 'ZONE-6', centroid: { lat: 19.172, lng: 72.952 } },
  { wardCode: 'R/S', wardName: 'Ward R/South', localities: 'Kandivali East & West, Charkop', adminZoneCode: 'ZONE-7', centroid: { lat: 19.204, lng: 72.845 } },
  { wardCode: 'R/C', wardName: 'Ward R/Central', localities: 'Borivali East & West, Gorai', adminZoneCode: 'ZONE-7', centroid: { lat: 19.229, lng: 72.857 } },
  { wardCode: 'R/N', wardName: 'Ward R/North', localities: 'Dahisar East & West', adminZoneCode: 'ZONE-7', centroid: { lat: 19.251, lng: 72.859 } },
];

const SOURCES_SEED = [
  {
    slug: 'vihar-lake',
    name: 'Vihar Lake',
    sourceType: 'Impounded Lake / Reservoir',
    withinMumbai: true,
    region: 'Sanjay Gandhi National Park, Mumbai',
    coordinates: { lat: 19.1467, lng: 72.9056 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'One of two principal potable-water supply lakes situated within Greater Mumbai.',
  },
  {
    slug: 'tulsi-lake',
    name: 'Tulsi Lake',
    sourceType: 'Impounded Lake / Reservoir',
    withinMumbai: true,
    region: 'Sanjay Gandhi National Park, Mumbai',
    coordinates: { lat: 19.1886, lng: 72.9114 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'Smallest of the seven principal potable-water reservoirs, located within Greater Mumbai.',
  },
  {
    slug: 'tansa',
    name: 'Tansa',
    sourceType: 'Impounded Reservoir',
    withinMumbai: false,
    region: 'Thane District (Outside Mumbai)',
    coordinates: { lat: 19.5384, lng: 73.2491 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'External reservoir in Thane district supplying Greater Mumbai.',
  },
  {
    slug: 'modak-sagar',
    name: 'Modak Sagar (Lower Vaitarna)',
    sourceType: 'Impounded Reservoir',
    withinMumbai: false,
    region: 'Thane / Palghar Region (Outside Mumbai)',
    coordinates: { lat: 19.6562, lng: 73.2571 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'External reservoir on the Vaitarna river basin supplying Greater Mumbai.',
  },
  {
    slug: 'upper-vaitarna',
    name: 'Upper Vaitarna',
    sourceType: 'Impounded Reservoir',
    withinMumbai: false,
    region: 'Nashik / Igatpuri Region (Outside Mumbai)',
    coordinates: { lat: 19.7845, lng: 73.4955 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'Upper catchment external reservoir supplying Mumbai’s Vaitarna system.',
  },
  {
    slug: 'middle-vaitarna',
    name: 'Middle Vaitarna',
    sourceType: 'Impounded Reservoir',
    withinMumbai: false,
    region: 'Palghar / Thane Region (Outside Mumbai)',
    coordinates: { lat: 19.7082, lng: 73.3219 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'External reservoir situated between Upper Vaitarna and Modak Sagar.',
  },
  {
    slug: 'bhatsa',
    name: 'Bhatsa',
    sourceType: 'Impounded Reservoir',
    withinMumbai: false,
    region: 'Thane District (Outside Mumbai)',
    coordinates: { lat: 19.5194, lng: 73.4182 },
    isDefaultReference: true,
    baselineNote: 'Illustrative demo reference; verify capacity/yield against BMC Hydraulic Engineer publications.',
    notes: 'Major external reservoir on the Bhatsa river supplying Greater Mumbai.',
  },
];

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

const CONSERVATION_TIPS_SEED = [
  {
    title: 'Install Dual-Flush & Low-Flow Aerators in Housing Societies',
    category: 'Housing Society',
    summary: 'Simple tap aerators and dual-flush cisterns reduce daily domestic draw by 25–40% without pressure loss.',
    body: 'Co-operative housing societies across Mumbai can audit common-area taps, install 4–6 LPM aerators in kitchen and washbasin faucets, and retrofit older single-flush toilets with dual-flush mechanisms.',
    active: true,
  },
  {
    title: 'Inspect Underground Sump & Overhead Tank Float Valves Monthly',
    category: 'Leak Prevention',
    summary: 'Faulty float valves cause silent overnight tank overflows—one of Mumbai’s largest avoidable domestic losses.',
    body: 'Society maintenance staff should inspect ball-cock / float valves on both underground suction tanks and terrace overhead tanks every month, and install high-level overflow alarm bells.',
    active: true,
  },
  {
    title: 'Monsoon Rooftop Rainwater Harvesting for Recharge & Flushing',
    category: 'Rainwater Harvesting',
    summary: 'Mumbai receives intense seasonal monsoon rainfall; capturing rooftop runoff reduces borewell stress.',
    body: 'Direct clean terrace rainwater through a first-flush diverter and sand-gravel filter into recharge pits or dedicated non-potable storage tanks for gardening and common-area washing.',
    active: true,
  },
  {
    title: 'Reuse RO Reject & Vegetable-Wash Water Responsibly',
    category: 'Household',
    summary: 'Collect RO reject water and kitchen rinse water for mopping floors, balcony cleaning, and watering plants.',
    body: 'RO purifiers discard 2–3 litres per litre purified. Placing a clean bucket beneath the reject outlet provides ready non-potable water for household cleaning.',
    active: true,
  },
];

export async function initProductionReference() {
  let config = await SystemConfig.findOne({ key: 'thresholds' });
  if (!config) {
    config = await SystemConfig.create({
      key: 'thresholds',
      sourceNormalMinPct: 50,
      sourceWarningMinPct: 30,
      staleReadingDays: 14,
      complaintSlaDays: 7,
      qualityRanges: { phMin: 6.5, phMax: 8.5, turbidityMax: 5.0, tdsMax: 500 },
      rainfallSummaryNote: 'Weather rainfall context provided by Open-Meteo (not a direct reservoir inflow sensor).',
    });
  }

  if ((await AdminZone.countDocuments()) === 0) {
    await AdminZone.insertMany(ZONES_SEED);
  }
  if ((await Ward.countDocuments()) === 0) {
    await Ward.insertMany(WARDS_SEED);
  }
  if ((await WaterSource.countDocuments()) === 0) {
    await WaterSource.insertMany(SOURCES_SEED);
  }
  if ((await ConservationTip.countDocuments()) === 0) {
    await ConservationTip.insertMany(CONSERVATION_TIPS_SEED);
  }

  const initEmail = (process.env.ADMIN_INIT_EMAIL || '').trim().toLowerCase();
  const initPass = process.env.ADMIN_INIT_PASSWORD || '';
  const initName = (process.env.ADMIN_INIT_NAME || 'Municipal Administrator').trim();
  if (initEmail && initPass.length >= 8) {
    const existingAdmin = await User.findOne({ email: initEmail }).select('_id').lean();
    if (!existingAdmin) {
      const passwordHash = await bcrypt.hash(initPass, 10);
      await User.create({
        name: initName,
        email: initEmail,
        passwordHash,
        role: 'admin',
        assignedZones: [],
        assignedWards: [],
      });
      console.log(`Initial production admin ensured for ${initEmail}.`);
    }
  }

  return { seeded: true, mode: 'production-reference', config };
}

export async function ensureRequiredUsers() {
  const defaults = [
    {
      name: 'Sanjay Patil (Municipal Admin)',
      email: 'admin@mumbaiwrms.demo',
      pass: 'PassSPIT@123',
      role: 'admin',
      assignedZones: [],
      assignedWards: [],
    },
    {
      name: 'Priya Kulkarni (Water Dept. Officer)',
      email: 'priya.kulkarni@waterdept.demo',
      pass: 'Demo@123',
      role: 'officer',
      assignedZones: ['ZONE-2', 'ZONE-3', 'ZONE-4'],
      assignedWards: ['G/N', 'G/S', 'H/E', 'H/W', 'K/E', 'K/W'],
    },
    {
      name: 'Aarav Mehta',
      email: 'aarav.mehta@citizen.demo',
      pass: 'Demo@123',
      role: 'citizen',
      assignedZones: [],
      assignedWards: [],
    },
  ];

  for (const acc of defaults) {
    const exists = await User.findOne({ email: acc.email }).select('_id').lean();
    if (!exists) {
      const passwordHash = await bcrypt.hash(acc.pass, 10);
      await User.create({
        name: acc.name,
        email: acc.email,
        passwordHash,
        role: acc.role,
        assignedZones: acc.assignedZones,
        assignedWards: acc.assignedWards,
      });
    }
  }
}

export async function ensureSeeded() {
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_ACCOUNTS !== 'true') {
    await initProductionReference();
    return { seeded: false, message: 'Production reference initialization ensured (demo credentials skipped).' };
  }

  const existingSources = await WaterSource.countDocuments();
  if (existingSources > 0) {
    await ensureRequiredUsers();
    return { seeded: false, message: 'Database already contains reference data.' };
  }

  console.log('Seeding Mumbai Water Resource Management System demo dataset...');

  const config = await SystemConfig.create({
    key: 'thresholds',
    sourceNormalMinPct: 50,
    sourceWarningMinPct: 30,
    staleReadingDays: 14,
    complaintSlaDays: 7,
    qualityRanges: { phMin: 6.5, phMax: 8.5, turbidityMax: 5.0, tdsMax: 500 },
    rainfallSummaryNote: 'Weather rainfall context provided by Open-Meteo (not a direct reservoir inflow sensor).',
  });

  const adminHash = await bcrypt.hash('PassSPIT@123', 10);
  const demoHash = await bcrypt.hash('Demo@123', 10);

  const [admin, officer1, officer2, citizen1, citizen2] = await User.create([
    {
      name: 'Sanjay Patil (Municipal Admin)',
      email: 'admin@mumbaiwrms.demo',
      passwordHash: adminHash,
      role: 'admin',
      assignedZones: [],
      assignedWards: [],
    },
    {
      name: 'Priya Kulkarni (Water Dept. Officer)',
      email: 'priya.kulkarni@waterdept.demo',
      passwordHash: demoHash,
      role: 'officer',
      assignedZones: ['ZONE-2', 'ZONE-3', 'ZONE-4'],
      assignedWards: ['G/N', 'G/S', 'H/E', 'H/W', 'K/E', 'K/W'],
    },
    {
      name: 'Rohan Deshmukh (Water Dept. Officer)',
      email: 'rohan.deshmukh@waterdept.demo',
      passwordHash: demoHash,
      role: 'officer',
      assignedZones: ['ZONE-1', 'ZONE-5', 'ZONE-6'],
      assignedWards: ['A', 'B', 'C', 'D', 'E', 'L', 'M/W', 'N'],
    },
    {
      name: 'Aarav Mehta',
      email: 'aarav.mehta@citizen.demo',
      passwordHash: demoHash,
      role: 'citizen',
    },
    {
      name: 'Sneha Joshi',
      email: 'sneha.joshi@citizen.demo',
      passwordHash: demoHash,
      role: 'citizen',
    },
  ]);

  await AdminZone.insertMany(ZONES_SEED);
  await Ward.insertMany(WARDS_SEED);
  const sources = await WaterSource.insertMany(SOURCES_SEED);

  // Sample historical + latest readings for the 7 reservoirs (clearly marked isSampleData: true)
  const readingSeries = {
    'vihar-lake': [
      { days: 21, value: 18400, unit: 'ML', pct: 66.4 },
      { days: 14, value: 17900, unit: 'ML', pct: 64.6 },
      { days: 7, value: 17350, unit: 'ML', pct: 62.6 },
      { days: 1, value: 16920, unit: 'ML', pct: 61.1 },
    ],
    'tulsi-lake': [
      { days: 21, value: 5300, unit: 'ML', pct: 65.8 },
      { days: 14, value: 4950, unit: 'ML', pct: 61.5 },
      { days: 7, value: 4520, unit: 'ML', pct: 56.2 },
      { days: 1, value: 4180, unit: 'ML', pct: 51.9 },
    ],
    tansa: [
      { days: 21, value: 78200, unit: 'ML', pct: 53.9 },
      { days: 14, value: 72100, unit: 'ML', pct: 49.7 },
      { days: 7, value: 66900, unit: 'ML', pct: 46.1 },
      { days: 2, value: 62800, unit: 'ML', pct: 43.3 },
    ],
    'modak-sagar': [
      { days: 21, value: 84100, unit: 'ML', pct: 65.2 },
      { days: 14, value: 80500, unit: 'ML', pct: 62.4 },
      { days: 7, value: 76900, unit: 'ML', pct: 59.6 },
      { days: 1, value: 73800, unit: 'ML', pct: 57.2 },
    ],
    'upper-vaitarna': [
      { days: 21, value: 84200, unit: 'ML', pct: 37.1 },
      { days: 14, value: 77400, unit: 'ML', pct: 34.1 },
      { days: 7, value: 70600, unit: 'ML', pct: 31.1 },
      { days: 2, value: 64100, unit: 'ML', pct: 28.2 },
    ],
    'middle-vaitarna': [
      { days: 21, value: 121400, unit: 'ML', pct: 62.7 },
      { days: 14, value: 117900, unit: 'ML', pct: 60.9 },
      { days: 7, value: 113100, unit: 'ML', pct: 58.4 },
      { days: 1, value: 109400, unit: 'ML', pct: 56.5 },
    ],
    bhatsa: [
      { days: 21, value: 425000, unit: 'ML', pct: 59.3 },
      { days: 14, value: 409000, unit: 'ML', pct: 57.0 },
      { days: 7, value: 392000, unit: 'ML', pct: 54.7 },
      { days: 1, value: 381000, unit: 'ML', pct: 53.1 },
    ],
  };

  for (const src of sources) {
    const entries = readingSeries[src.slug] || [];
    let latestReading = null;
    for (const item of entries) {
      const created = await SourceReading.create({
        sourceId: src._id,
        value: item.value,
        unit: item.unit,
        percentage: item.pct,
        observedAt: daysAgo(item.days),
        dataSource: 'sample',
        isSampleData: true,
        enteredBy: officer1._id,
        remarks: 'Sample demonstration reading (not an official live BMC sensor value).',
      });
      latestReading = created;
    }
    if (latestReading) {
      await syncSourceThresholdAlert(src, latestReading);
    }
  }

  // Sample periodic ward-level records (deliberately leave several wards without data to demonstrate "Data unavailable")
  const wardRecordsSeed = [
    { wardCode: 'A', adminZoneCode: 'ZONE-1', period: '2026-10', metricType: 'supply', quantity: 142, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'A', adminZoneCode: 'ZONE-1', period: '2026-11', metricType: 'supply', quantity: 138, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'D', adminZoneCode: 'ZONE-1', period: '2026-11', metricType: 'supply', quantity: 165, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'G/N', adminZoneCode: 'ZONE-2', period: '2026-10', metricType: 'supply', quantity: 218, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'G/N', adminZoneCode: 'ZONE-2', period: '2026-11', metricType: 'supply', quantity: 210, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'G/S', adminZoneCode: 'ZONE-2', period: '2026-11', metricType: 'consumption', quantity: 184, unit: 'MLD', notes: 'Sample estimated ward consumption summary' },
    { wardCode: 'H/W', adminZoneCode: 'ZONE-3', period: '2026-10', metricType: 'supply', quantity: 156, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'H/W', adminZoneCode: 'ZONE-3', period: '2026-11', metricType: 'supply', quantity: 149, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'K/E', adminZoneCode: 'ZONE-3', period: '2026-11', metricType: 'supply', quantity: 245, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'K/W', adminZoneCode: 'ZONE-4', period: '2026-11', metricType: 'supply', quantity: 229, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'L', adminZoneCode: 'ZONE-5', period: '2026-11', metricType: 'supply', quantity: 204, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'N', adminZoneCode: 'ZONE-6', period: '2026-11', metricType: 'supply', quantity: 176, unit: 'MLD', notes: 'Sample monthly supply summary' },
    { wardCode: 'R/C', adminZoneCode: 'ZONE-7', period: '2026-11', metricType: 'supply', quantity: 191, unit: 'MLD', notes: 'Sample monthly supply summary' },
  ];

  await WardWaterRecord.insertMany(
    wardRecordsSeed.map((r) => ({
      ...r,
      dataSource: 'sample',
      isSampleData: true,
      enteredBy: officer1._id,
    }))
  );

  // Sample quality observations
  const qualitySeed = [
    {
      wardCode: 'G/N',
      samplingLocation: 'Dadar TT Public Standpost',
      pH: 7.2,
      turbidity: 1.8,
      tds: 112,
      measuredAt: daysAgo(2),
      measurementSource: 'sample',
      officerNote: 'Sample field inspection record within configured reference bounds.',
    },
    {
      wardCode: 'H/W',
      samplingLocation: 'Pali Hill Overhead Tank Outlet',
      pH: 7.4,
      turbidity: 2.1,
      tds: 128,
      measuredAt: daysAgo(4),
      measurementSource: 'sample',
      officerNote: 'Sample inspection record; routine check.',
    },
    {
      wardCode: 'L',
      samplingLocation: 'Kurla West Pipeline Junction',
      pH: 6.9,
      turbidity: 6.4,
      tds: 245,
      measuredAt: daysAgo(1),
      measurementSource: 'sample',
      officerNote: 'Sample record with elevated turbidity after main repair — flagged for officer review.',
    },
    {
      wardCode: 'A',
      samplingLocation: 'Colaba Causeway Sampling Point',
      pH: 7.1,
      turbidity: 1.4,
      tds: 98,
      measuredAt: daysAgo(5),
      measurementSource: 'sample',
      officerNote: 'Sample routine check.',
    },
  ];

  for (const q of qualitySeed) {
    const evalRes = evaluateQualityReading(q, config);
    const created = await QualityReading.create({
      ...q,
      isSampleData: true,
      reviewStatus: evalRes.reviewStatus,
      flagReasons: evalRes.flagReasons,
      enteredBy: officer1._id,
    });
    await syncQualityReviewAlert(created);
  }

  // Sample citizen complaints spanning all workflow statuses + >7-day SLA demo
  const complaintsSeed = [
    {
      complaintCode: 'MWC-2026-1001',
      citizenId: citizen1._id,
      category: 'pipeline_leakage',
      description: 'Visible water leakage along the footpath main near Shivaji Park entrance causing morning water pooling.',
      wardCode: 'G/N',
      adminZoneCode: 'ZONE-2',
      locality: 'Near Shivaji Park Gate 3, Dadar West',
      approxCoordinates: { lat: 19.027, lng: 72.839 },
      status: 'In Progress',
      assignedTo: officer1._id,
      officerNotes: 'Valve joint gasket wear confirmed; repair crew scheduled.',
      isSampleData: true,
      createdAt: daysAgo(9),
      statusHistory: [
        { oldStatus: null, newStatus: 'Submitted', note: 'Citizen submitted complaint.', changedBy: citizen1._id, changedByName: citizen1.name, changedAt: daysAgo(9) },
        { oldStatus: 'Submitted', newStatus: 'Verified', note: 'Verified leakage site during morning inspection.', changedBy: officer1._id, changedByName: officer1.name, changedAt: daysAgo(7) },
        { oldStatus: 'Verified', newStatus: 'In Progress', note: 'Maintenance clamp & gasket work underway.', changedBy: officer1._id, changedByName: officer1.name, changedAt: daysAgo(3) },
      ],
    },
    {
      complaintCode: 'MWC-2026-1002',
      citizenId: citizen1._id,
      category: 'low_supply',
      description: 'Very low pressure during scheduled morning supply hours across three housing societies on Hill Road.',
      wardCode: 'H/W',
      adminZoneCode: 'ZONE-3',
      locality: 'Hill Road Junction, Bandra West',
      approxCoordinates: { lat: 19.055, lng: 72.831 },
      status: 'Submitted',
      assignedTo: null,
      officerNotes: '',
      isSampleData: true,
      createdAt: daysAgo(8),
      statusHistory: [
        { oldStatus: null, newStatus: 'Submitted', note: 'Citizen submitted complaint.', changedBy: citizen1._id, changedByName: citizen1.name, changedAt: daysAgo(8) },
      ],
    },
    {
      complaintCode: 'MWC-2026-1003',
      citizenId: citizen2._id,
      category: 'water_contamination',
      description: 'Slightly muddy discoloration noticed in initial 10 minutes of morning supply near Kurla Station road.',
      wardCode: 'L',
      adminZoneCode: 'ZONE-5',
      locality: 'Station Road, Kurla West',
      approxCoordinates: { lat: 19.068, lng: 72.878 },
      status: 'Verified',
      assignedTo: officer2._id,
      officerNotes: 'Sample turbidity check logged; flushing of branch line planned.',
      isSampleData: true,
      createdAt: daysAgo(3),
      statusHistory: [
        { oldStatus: null, newStatus: 'Submitted', note: 'Citizen submitted complaint.', changedBy: citizen2._id, changedByName: citizen2.name, changedAt: daysAgo(3) },
        { oldStatus: 'Submitted', newStatus: 'Verified', note: 'Site checked and field turbidity reading logged.', changedBy: officer2._id, changedByName: officer2.name, changedAt: daysAgo(1) },
      ],
    },
    {
      complaintCode: 'MWC-2026-1004',
      citizenId: citizen2._id,
      category: 'damaged_infrastructure',
      description: 'Damaged roadside sluice valve chamber cover posing pedestrian hazard near Andheri East metro lane.',
      wardCode: 'K/E',
      adminZoneCode: 'ZONE-3',
      locality: 'Chakala Metro Lane, Andheri East',
      approxCoordinates: { lat: 19.111, lng: 72.861 },
      status: 'Resolved',
      assignedTo: officer1._id,
      officerNotes: 'Chamber cover replaced and locked.',
      isSampleData: true,
      createdAt: daysAgo(12),
      statusHistory: [
        { oldStatus: null, newStatus: 'Submitted', note: 'Citizen submitted complaint.', changedBy: citizen2._id, changedByName: citizen2.name, changedAt: daysAgo(12) },
        { oldStatus: 'Submitted', newStatus: 'Verified', note: 'Confirmed missing cover.', changedBy: officer1._id, changedByName: officer1.name, changedAt: daysAgo(10) },
        { oldStatus: 'Verified', newStatus: 'In Progress', note: 'Fabricated replacement cover dispatched.', changedBy: officer1._id, changedByName: officer1.name, changedAt: daysAgo(8) },
        { oldStatus: 'In Progress', newStatus: 'Resolved', note: 'Valve cover installed and verified.', changedBy: officer1._id, changedByName: officer1.name, changedAt: daysAgo(5) },
      ],
    },
    {
      complaintCode: 'MWC-2026-1005',
      citizenId: citizen1._id,
      category: 'overflowing_tank',
      description: 'Reported overhead tank overflow near Colaba Market.',
      wardCode: 'A',
      adminZoneCode: 'ZONE-1',
      locality: 'Colaba Market Area',
      approxCoordinates: { lat: null, lng: null },
      status: 'Rejected',
      rejectionReason: 'Duplicate report — private society tank overflow outside municipal main jurisdiction.',
      assignedTo: officer2._id,
      officerNotes: 'Informed society committee to check float valve.',
      isSampleData: true,
      createdAt: daysAgo(6),
      statusHistory: [
        { oldStatus: null, newStatus: 'Submitted', note: 'Citizen submitted complaint.', changedBy: citizen1._id, changedByName: citizen1.name, changedAt: daysAgo(6) },
        { oldStatus: 'Submitted', newStatus: 'Rejected', note: 'Rejected: private society tank float valve issue.', changedBy: officer2._id, changedByName: officer2.name, changedAt: daysAgo(4) },
      ],
    },
    {
      complaintCode: 'MWC-2026-1006',
      citizenId: citizen2._id,
      category: 'pipeline_leakage',
      description: 'Continuous trickle from roadside distribution tee near Borivali West station.',
      wardCode: 'R/C',
      adminZoneCode: 'ZONE-7',
      locality: 'SV Road, Borivali West',
      approxCoordinates: { lat: 19.228, lng: 72.852 },
      status: 'Submitted',
      assignedTo: null,
      officerNotes: '',
      isSampleData: true,
      createdAt: daysAgo(2),
      statusHistory: [
        { oldStatus: null, newStatus: 'Submitted', note: 'Citizen submitted complaint.', changedBy: citizen2._id, changedByName: citizen2.name, changedAt: daysAgo(2) },
      ],
    },
  ];

  await Complaint.insertMany(complaintsSeed);
  await syncComplaintSlaAlerts();

  await ConservationTip.insertMany(
    CONSERVATION_TIPS_SEED.map((tip) => ({ ...tip, updatedBy: admin._id }))
  );

  console.log('Seed complete.');
  return { seeded: true, message: 'Demo Mumbai dataset seeded successfully.' };
}
