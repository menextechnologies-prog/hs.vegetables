'use client';

import React from 'react';
import { useLanguage } from '@/context/LanguageContext';

interface LanguageToggleProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export function LanguageToggle({
  compact = false,
  fullWidth = false,
}: LanguageToggleProps) {
  const { lang, setLang } = useLanguage();

  return (
    <div
      role="group"
      aria-label="Language switcher"
      className={`inline-flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 font-semibold ${
        fullWidth ? 'w-full' : ''
      } ${compact ? 'text-[11px]' : 'text-xs'}`}
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        className={`rounded-md transition ${
          fullWidth ? 'flex-1 py-1.5' : compact ? 'min-h-[34px] px-2.5' : 'px-2.5 py-1'
        } ${
          lang === 'en'
            ? 'bg-white text-brand-700 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('gu')}
        aria-pressed={lang === 'gu'}
        className={`rounded-md font-gujarati transition ${
          fullWidth ? 'flex-1 py-1.5' : compact ? 'min-h-[34px] px-2.5' : 'px-2.5 py-1'
        } ${
          lang === 'gu'
            ? 'bg-white text-brand-700 shadow-sm'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        ગુજરાતી
      </button>
    </div>
  );
}
