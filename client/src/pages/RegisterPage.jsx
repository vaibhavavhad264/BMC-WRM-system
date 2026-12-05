import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, UserPlus, ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandLogo from '../components/BrandLogo';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { Button, Input } from '../components/ui';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [smsConsent, setSmsConsent] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        smsConsent: Boolean(smsConsent && phone.trim()),
        preferredLanguage: i18n.language || 'en',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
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

        <div className="max-w-md w-full mx-auto py-8 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-navy">{t('auth.registerTitle')}</h1>
            <p className="text-sm text-ink-muted mt-1">{t('auth.registerSubtitle')}</p>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-control bg-water-50 border border-water-200 text-xs text-water-800">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-water-600" />
            <span>{t('auth.citizenOnlyNote')}</span>
          </div>

          {error && (
            <div className="p-3 rounded-control border border-red-200 bg-red-50 text-xs text-red-800" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              id="reg-name"
              label={t('auth.fullName')}
              required
              placeholder="e.g., Rohan Kulkarni"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              id="reg-email"
              type="email"
              label={t('auth.email')}
              required
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              id="reg-phone"
              type="tel"
              label={t('auth.mobileLabel')}
              hint={t('auth.mobileHint')}
              placeholder="+9198XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            {phone.trim() && (
              <label className="flex items-start gap-2.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsConsent}
                  onChange={(e) => setSmsConsent(e.target.checked)}
                  className="mt-0.5 rounded border-line text-water-600"
                />
                <span>{t('auth.smsConsentLabel')}</span>
              </label>
            )}

            <div>
              <label htmlFor="reg-pass" className="block text-sm font-medium text-ink mb-1.5">
                {t('auth.password')} <span className="text-status-critical">*</span>
              </label>
              <div className="relative">
                <input
                  id="reg-pass"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-10 rounded-control border border-line bg-white pl-3 pr-10 text-sm text-ink focus:border-water-600 focus:outline-none focus:ring-2 focus:ring-water-600/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-ink-muted hover:text-ink"
                  aria-label="Toggle password visibility"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Input
              id="reg-confirm"
              type={showPass ? 'text' : 'password'}
              label={t('auth.confirmPassword')}
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="••••••••"
            />

            <Button type="submit" variant="water" size="lg" className="w-full" disabled={submitting}>
              <UserPlus className="h-4 w-4" />
              {submitting ? t('auth.creatingAccount') : t('auth.registerBtn')}
            </Button>
          </form>

          <p className="text-xs text-center text-ink-muted">
            {t('auth.alreadyRegistered')}{' '}
            <Link to="/login" className="font-semibold text-water-600 hover:underline">
              {t('nav.signIn')}
            </Link>
          </p>
        </div>

        <p className="text-[11px] text-ink-muted text-center">{t('dashboard.recentComplaintsSub')}</p>
      </div>

      <div className="hidden lg:flex lg:col-span-6 flex-col justify-center p-12 bg-navy text-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-20 contour-bg pointer-events-none" />
        <div className="relative z-10 max-w-lg space-y-5">
          <h2 className="text-3xl font-bold leading-snug">{t('landing.workflowTitle')}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{t('landing.workflowDesc')}</p>
        </div>
      </div>
    </div>
  );
}
