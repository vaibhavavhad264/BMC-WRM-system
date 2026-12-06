import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Droplets,
  MapPin,
  ArrowRight,
  MessageSquarePlus,
  ShieldCheck,
  Building2,
  Sprout,
  CheckCircle2,
  ClipboardCheck,
  Wrench,
  Clock,
  CloudRain,
} from 'lucide-react';
import api from '../services/api';
import { fetchMumbaiWeatherFallback } from '../utils/openMeteoClient';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import ReservoirCard from '../components/ReservoirCard';
import { Button, Badge } from '../components/ui';

export default function LandingPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [sources, setSources] = useState([]);
  const [tips, setTips] = useState([]);
  const [weather, setWeather] = useState(null);

  useEffect(() => {
    api.get('/sources').then((res) => setSources(res.data.sources || [])).catch(() => {});
    api.get('/conservation-tips').then((res) => setTips((res.data.tips || []).slice(0, 3))).catch(() => {});
    api
      .get('/weather/mumbai')
      .then(async (res) => {
        if (res.data?.available) {
          setWeather(res.data);
        } else {
          const fallback = await fetchMumbaiWeatherFallback().catch(() => null);
          setWeather(fallback || res.data);
        }
      })
      .catch(async () => {
        const fallback = await fetchMumbaiWeatherFallback().catch(() => null);
        if (fallback) setWeather(fallback);
      });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link to="/" className="min-w-0 flex-1 lg:flex-initial">
            <BrandLogo />
          </Link>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-ink-muted whitespace-nowrap">
            <a href="#reservoirs" className="hover:text-navy transition-colors">
              {t('nav.reservoirs')}
            </a>
            <a href="#workflow" className="hover:text-navy transition-colors">
              {t('nav.complaintProcess')}
            </a>
            <Link to="/weather" className="hover:text-navy transition-colors">
              {t('nav.weather')}
            </Link>
            <Link to="/map" className="hover:text-navy transition-colors">
              {t('nav.map')}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <LanguageSwitcher compact />
            </div>
            {user ? (
              <Link to="/dashboard">
                <Button variant="primary" size="sm">
                  {t('common.openDashboard')}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="secondary" size="sm">
                    {t('nav.signIn')}
                  </Button>
                </Link>
                <Link to="/dashboard" className="hidden sm:inline-flex">
                  <Button variant="water" size="sm">
                    {t('nav.dashboard')}
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
        {/* Mobile language switcher bar */}
        <div className="sm:hidden border-t border-line px-4 py-2 bg-slate-50 flex justify-center">
          <LanguageSwitcher />
        </div>
      </header>

      {/* Hero Section */}
      <section className="contour-bg border-b border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16 grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-water-50 border border-water-200 text-xs font-semibold text-water-700">
              <MapPin className="h-3.5 w-3.5" />
              {t('landing.badge')}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold text-navy tracking-tight">
              {t('landing.heroTitle')}
            </h1>

            <p className="text-base sm:text-lg text-ink-muted max-w-2xl leading-relaxed">
              {t('landing.heroDesc')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link to="/dashboard">
                <Button variant="primary" size="lg">
                  <Droplets className="h-4 w-4" />
                  {t('landing.ctaDashboard')}
                </Button>
              </Link>
              <Link to={user?.role === 'citizen' ? '/complaints/new' : '/register'}>
                <Button variant="water" size="lg">
                  <MessageSquarePlus className="h-4 w-4" />
                  {t('landing.ctaReport')}
                </Button>
              </Link>
              <Link to="/map">
                <Button variant="secondary" size="lg">
                  <MapPin className="h-4 w-4" />
                  {t('landing.ctaMap')}
                </Button>
              </Link>
            </div>
          </div>

          {/* Right Mumbai Summary Card */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-line rounded-2xl shadow-elevated p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-water-700">
                    {t('landing.sourceInventory')}
                  </div>
                  <div className="text-base font-bold text-navy mt-0.5">
                    {t('nav.reservoirs')}
                  </div>
                </div>
                {weather?.available && (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-water-50 border border-water-100 text-xs font-semibold text-navy">
                    <CloudRain className="h-3.5 w-3.5 text-water-600" />
                    Mumbai: {weather.current?.temperature}°C · {weather.todayRainfallMm ?? 0} mm
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-water-50/70 border border-water-100">
                  <div className="text-ink-muted">{t('common.withinMumbai')}</div>
                  <div className="text-lg font-bold text-navy mt-0.5">2</div>
                  <div className="text-ink-muted mt-0.5">Vihar &amp; Tulsi</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-line">
                  <div className="text-ink-muted">{t('common.outsideMumbai')}</div>
                  <div className="text-lg font-bold text-navy mt-0.5">5</div>
                  <div className="text-ink-muted mt-0.5">Tansa, Vaitarna &amp; Bhatsa</div>
                </div>
              </div>

              <div className="space-y-2">
                {sources.slice(0, 4).map((s) => (
                  <div
                    key={s._id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 border border-line text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-ink truncate">{s.name}</div>
                      <div className="text-[11px] text-ink-muted">
                        {s.withinMumbai ? t('common.withinMumbai') : t('common.outsideMumbai')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-semibold text-navy">
                        {s.latestReading?.percentage !== null && s.latestReading?.percentage !== undefined
                          ? `${s.latestReading.percentage}%`
                          : 'N/A'}
                      </span>
                      <Badge status={s.thresholdStatus} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Seven Principal Reservoirs */}
      <section id="reservoirs" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6 w-full">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-navy">{t('landing.sevenReservoirsTitle')}</h2>
            <p className="text-sm text-ink-muted mt-1 max-w-2xl">{t('landing.sevenReservoirsDesc')}</p>
          </div>
          <Link to="/sources">
            <Button variant="secondary" size="sm">
              {t('landing.inspectReadings')}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {sources.map((src) => (
            <ReservoirCard key={src._id} source={src} />
          ))}
        </div>
      </section>

      {/* Citizen Complaint Process */}
      <section id="workflow" className="bg-white border-y border-line">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-navy">{t('landing.workflowTitle')}</h2>
            <p className="text-sm text-ink-muted mt-1">{t('landing.workflowDesc')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: t('landing.step1'), title: t('landing.step1Title'), desc: t('landing.step1Desc'), icon: Clock },
              { step: t('landing.step2'), title: t('landing.step2Title'), desc: t('landing.step2Desc'), icon: ClipboardCheck },
              { step: t('landing.step3'), title: t('landing.step3Title'), desc: t('landing.step3Desc'), icon: Wrench },
              { step: t('landing.step4'), title: t('landing.step4Title'), desc: t('landing.step4Desc'), icon: CheckCircle2 },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="rounded-card border border-line bg-canvas/60 p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-water-700">{item.step}</span>
                    <div className="h-8 w-8 rounded-lg bg-water-50 text-water-600 flex items-center justify-center">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-navy">{item.title}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Governance & Conservation */}
      <section id="conservation" className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-6 w-full">
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="rounded-card border border-line bg-navy text-white p-6 space-y-4">
            <div className="h-10 w-10 rounded-xl bg-water-600/30 border border-water-500/40 flex items-center justify-center text-aqua">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-bold">{t('landing.wardsBoxTitle')}</h3>
            <p className="text-xs text-slate-300 leading-relaxed">{t('landing.wardsBoxDesc')}</p>
            <div className="pt-2 flex items-center gap-2 text-xs text-aqua">
              <ShieldCheck className="h-4 w-4" />
              <span>{t('dashboard.recentComplaintsSub')}</span>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sprout className="h-5 w-5 text-teal-600" />
                <h3 className="text-lg font-bold text-navy">{t('landing.conservationTitle')}</h3>
              </div>
              <Link to="/conservation" className="text-xs font-semibold text-water-600 hover:underline">
                {t('common.viewAll')} →
              </Link>
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              {tips.map((tip) => (
                <div key={tip._id} className="bg-white border border-line rounded-card p-4 shadow-card space-y-2">
                  <Badge tone="info">{tip.category}</Badge>
                  <h4 className="text-sm font-bold text-navy">{tip.title}</h4>
                  <p className="text-xs text-ink-muted leading-relaxed">{tip.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Clean Civic Footer */}
      <footer className="mt-auto bg-navy text-slate-300 border-t border-navy-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <div className="font-bold text-white">
              {t('app.name')} — {t('app.tagline')}
            </div>
            <p className="text-slate-400 max-w-2xl">{t('app.nonOfficialNotice')}</p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <Link to="/dashboard" className="hover:text-white">
              {t('nav.dashboard')}
            </Link>
            <Link to="/weather" className="hover:text-white">
              {t('nav.weather')}
            </Link>
            <Link to="/map" className="hover:text-white">
              {t('nav.map')}
            </Link>
            <Link to="/login" className="hover:text-white">
              {t('nav.signIn')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
