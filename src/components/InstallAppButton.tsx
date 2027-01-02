'use client';

import React, { useEffect, useState } from 'react';
import { Download, CheckCircle2, Smartphone } from 'lucide-react';
import { useToast } from './ToastProvider';
import { useLanguage } from '@/context/LanguageContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallAppButtonProps {
  variant?: 'sidebar' | 'sidebar-collapsed' | 'card';
}

export function InstallAppButton({ variant = 'sidebar' }: InstallAppButtonProps) {
  const { success } = useToast();
  const { t } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window.navigator as any).standalone);

    if (standalone) {
      setIsInstalled(true);
      return;
    }

    const ua = window.navigator.userAgent || '';
    setIsIOS(/iPad|iPhone|iPod/.test(ua));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      success(t('alreadyInstalled'));
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [success, t]);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  };

  if (variant === 'card') {
    if (isInstalled) {
      return (
        <div className="flex items-center gap-2.5 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-600" />
          <span>{t('alreadyInstalled')}</span>
        </div>
      );
    }

    if (deferredPrompt) {
      return (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png?v=2"
              alt="H.S. Vegetable"
              className="h-10 w-10 rounded-xl border border-slate-200 bg-white object-cover"
            />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {t('installTitle')}
              </p>
              <p className="text-xs text-slate-500">{t('installDesc')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="btn-primary shrink-0"
          >
            <Download className="h-4 w-4" />
            {installing ? t('installing') : t('installApp')}
          </button>
        </div>
      );
    }

    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
        <Smartphone
          className={`mt-0.5 h-4 w-4 shrink-0 ${
            isIOS ? 'text-brand-600' : 'text-slate-400'
          }`}
        />
        <p>{isIOS ? t('installIosTip') : t('installChromeTip')}</p>
      </div>
    );
  }

  if (isInstalled || !deferredPrompt) return null;

  if (variant === 'sidebar-collapsed') {
    return (
      <button
        type="button"
        onClick={handleInstall}
        disabled={installing}
        title={t('installApp')}
        aria-label={t('installApp')}
        className="mb-1.5 flex w-full items-center justify-center rounded-lg border border-white/20 bg-white/10 p-2 text-emerald-100 transition hover:bg-white/20"
      >
        <Download className="h-4 w-4" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleInstall}
      disabled={installing}
      className="mb-2 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/20 px-3 py-2 text-xs font-semibold text-emerald-50 transition hover:bg-emerald-500/30"
    >
      <Download className="h-3.5 w-3.5" />
      {installing ? t('installing') : t('installApp')}
    </button>
  );
}
