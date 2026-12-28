'use client';

import { useLanguage } from '@/context/LanguageContext';

export default function Loading() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6">
      <div className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <img
          src="/logo.png?v=2"
          alt="H.S. Vegetable"
          className="h-full w-full object-contain p-1"
        />
      </div>
      <div className="h-1 w-24 overflow-hidden rounded-full bg-brand-100">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-brand-600" />
      </div>
      <p className="text-xs font-semibold text-slate-500">{t('loadingApp')}</p>
    </div>
  );
}
