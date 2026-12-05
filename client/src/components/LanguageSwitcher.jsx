import React from 'react';
import { useTranslation } from 'react-i18next';
import { Globe } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'mr', label: 'मराठी' },
];

export default function LanguageSwitcher({ dark = false, compact = false }) {
  const { i18n } = useTranslation();
  const { user, updatePreferences } = useAuth();
  const current = ['en', 'hi', 'mr'].includes(i18n.language) ? i18n.language : 'en';

  const handleChange = async (code) => {
    await i18n.changeLanguage(code);
    if (user) {
      updatePreferences({ preferredLanguage: code }).catch(() => {});
    }
  };

  return (
    <div
      className={`inline-flex items-center rounded-control border p-0.5 text-xs font-medium ${
        dark ? 'border-white/20 bg-white/10 text-white' : 'border-line bg-slate-50 text-ink'
      }`}
      role="group"
      aria-label="Language switcher"
    >
      {!compact && (
        <Globe className={`h-3.5 w-3.5 mx-1.5 shrink-0 ${dark ? 'text-aqua' : 'text-water-600'}`} aria-hidden="true" />
      )}
      {LANGUAGES.map((lang) => {
        const active = current === lang.code;
        return (
          <button
            key={lang.code}
            type="button"
            onClick={() => handleChange(lang.code)}
            className={`px-2 py-1 rounded-md transition-colors whitespace-nowrap ${
              active
                ? dark
                  ? 'bg-water-600 text-white'
                  : 'bg-navy text-white shadow-sm'
                : dark
                ? 'text-slate-200 hover:bg-white/10'
                : 'text-ink-muted hover:text-ink hover:bg-white'
            }`}
            aria-pressed={active}
          >
            {lang.label}
          </button>
        );
      })}
    </div>
  );
}
