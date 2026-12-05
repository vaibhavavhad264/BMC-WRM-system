import i18n from '../i18n';

function getLocale() {
  const lang = i18n.language || 'en';
  if (lang === 'hi') return 'hi-IN';
  if (lang === 'mr') return 'mr-IN';
  return 'en-IN';
}

export function formatDate(dateVal, includeTime = false) {
  if (!dateVal) return i18n.t('common.dataUnavailable');
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return i18n.t('common.dataUnavailable');
  return d.toLocaleDateString(getLocale(), {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function formatShortDate(dateVal) {
  if (!dateVal) return '';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(getLocale(), {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
  });
}

export function formatNumber(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '—';
  return Number(val).toLocaleString(getLocale());
}

export const COMPLAINT_CATEGORIES = {
  pipeline_leakage: 'Pipeline Leakage / Wastage',
  low_supply: 'Low / Irregular Water Supply',
  water_contamination: 'Suspected Contamination (Colour/Smell/Taste)',
  damaged_infrastructure: 'Damaged Public Pipeline or Valve',
  overflowing_tank: 'Overflowing Public Tank / Main',
};

export function getCategoryLabel(cat) {
  const translated = i18n.t(`categories.${cat}`);
  if (translated && translated !== `categories.${cat}`) return translated;
  return COMPLAINT_CATEGORIES[cat] || cat;
}

export function getDataSourceLabel(src) {
  switch (src) {
    case 'sample':
      return i18n.t('common.sampleReading');
    case 'manual':
    case 'manual_field':
    case 'manual_lab':
      return i18n.t('common.manualEntry');
    case 'imported':
      return i18n.t('common.importedData');
    default:
      return i18n.t('common.recordedObs');
  }
}
