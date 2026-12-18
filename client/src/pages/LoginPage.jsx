import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, LogIn, ArrowLeft, ShieldCheck, Droplets } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Button, Input } from '../components/ui';

const SHOW_QUICK_ROLES = import.meta.env.DEV || import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true';

const QUICK_ROLES = [
  { labelKey: 'Citizen', email: 'aarav.mehta@citizen.demo', pass: 'Demo@123' },
  { labelKey: 'Officer', email: 'priya.kulkarni@waterdept.demo', pass: 'Demo@123' },
  { labelKey: 'Admin', email: 'admin@mumbaiwrms.demo', pass: 'PassSPIT@123' },
];

function getDefaultRouteForRole(role) {
  if (role === 'admin') return '/admin';
  return '/dashboard';
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const requestedFrom = location.state?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      const target =
        requestedFrom && requestedFrom !== '/login' && requestedFrom !== '/register'
          ? requestedFrom
          : getDefaultRouteForRole(user.role);
      navigate(target, { replace: true });
    }
  }, [user, requestedFrom, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(t('auth.missingFields'));
      return;
    }
    setSubmitting(true);
    try {
      const loggedInUser = await login(email.trim(), password);
      const canAccessRequested =
        requestedFrom &&
        requestedFrom !== '/login' &&
        requestedFrom !== '/register' &&
        (!requestedFrom.startsWith('/admin') || loggedInUser.role === 'admin');

      navigate(canAccessRequested ? requestedFrom : getDefaultRouteForRole(loggedInUser.role), {
        replace: true,
      });
    } catch (err) {
      const status = err.response?.status;
      if (!err.response || status >= 500) {
        setError(t('auth.serverUnavailable'));
      } else if (status === 429) {
        setError(t('auth.tooManyAttempts'));
      } else if (status === 403) {
        setError(t('auth.accountDisabled'));
      } else if (status === 401) {
        setError(t('auth.invalidCredentials'));
      } else {
        setError(err.response?.data?.message || t('auth.invalidCredentials'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-canvas">
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10 bg-white border-r border-line">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/">
            <BrandLogo />
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitcher compact />
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-navy">
              <ArrowLeft className="h-3.5 w-3.5" />
              {t('common.backToHome')}
            </Link>
          </div>
        </div>

        <div className="max-w-md w-full mx-auto py-8 space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-navy">{t('auth.loginTitle')}</h1>
            <p className="text-sm text-ink-muted mt-1">{t('auth.loginSubtitle')}</p>
          </div>

          {error && (
            <div className="p-3 rounded-control border border-red-200 bg-red-50 text-xs text-red-800" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="login-email"
              type="email"
              label={t('auth.email')}
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-ink mb-1.5">
                {t('auth.password')} <span className="text-status-critical">*</span>
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  className="w-full h-10 rounded-control border border-line bg-white pl-3 pr-10 text-sm text-ink focus:border-water-600 focus:outline-none focus:ring-2 focus:ring-water-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-ink-muted hover:text-ink"
                  aria-label={showPass ? t('auth.hidePassword') : t('auth.showPassword')}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" disabled={submitting}>
              <LogIn className="h-4 w-4" />
              {submitting ? t('auth.signingIn') : t('nav.signIn')}
            </Button>
          </form>

          {/* Quick Role Access (Local Development / Opt-In Demo Mode Only) */}
          {SHOW_QUICK_ROLES && (
            <div className="rounded-card border border-line bg-slate-50 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-navy">{t('auth.quickAccess')}</div>
              <div className="grid grid-cols-3 gap-2">
                {QUICK_ROLES.map((acc) => (
                  <button
                    key={acc.labelKey}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      setError('');
                    }}
                    className="px-2.5 py-2 rounded-lg border border-line bg-white hover:border-water-500 hover:bg-water-50 text-left transition-colors"
                  >
                    <div className="text-xs font-semibold text-navy">{t(`roles.${acc.labelKey}`)}</div>
                    <div className="text-[10px] text-ink-muted truncate">{acc.email}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-center text-ink-muted">
            {t('auth.newCitizen')}{' '}
            <Link to="/register" className="font-semibold text-water-600 hover:underline">
              {t('auth.createCitizen')}
            </Link>
          </p>
        </div>

        <p className="text-[11px] text-ink-muted text-center">{t('app.nonOfficialNotice')}</p>
      </div>

      <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-12 bg-navy text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 contour-bg pointer-events-none" />
        <div className="relative z-10 space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-aqua text-xs font-medium">
            <Droplets className="h-3.5 w-3.5" />
            {t('app.name')}
          </span>
          <h2 className="text-3xl font-bold leading-snug">{t('app.tagline')}</h2>
          <p className="text-sm text-slate-300 max-w-lg leading-relaxed">{t('landing.heroDesc')}</p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-4">
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <ShieldCheck className="h-5 w-5 text-aqua" />
            <div className="text-sm font-semibold">{t('landing.wardsBoxTitle')}</div>
            <p className="text-xs text-slate-300">{t('dashboard.recentComplaintsSub')}</p>
          </div>
          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-1">
            <Droplets className="h-5 w-5 text-aqua" />
            <div className="text-sm font-semibold">{t('nav.reservoirs')}</div>
            <p className="text-xs text-slate-300">{t('weather.attribution')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
