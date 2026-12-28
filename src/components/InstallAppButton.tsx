'use client';

import React, { useEffect, useState } from 'react';
import { Download, CheckCircle2, Smartphone } from 'lucide-react';
import { useToast } from './ToastProvider';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface InstallAppButtonProps {
  variant?: 'sidebar' | 'sidebar-collapsed' | 'card';
}

export function InstallAppButton({ variant = 'sidebar' }: InstallAppButtonProps) {
  const { success } = useToast();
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
    const iosDevice = /iPad|iPhone|iPod/.test(ua);
    setIsIOS(iosDevice);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onInstalled = () => {
      setDeferredPrompt(null);
      setIsInstalled(true);
      success('H.S. Vegetable installed to your home screen!');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [success]);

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
          <span>App is already installed on this device.</span>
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
                Install H.S. Vegetable App
              </p>
              <p className="text-xs text-slate-500">
                Add to your phone or desktop home screen for instant one-tap billing.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleInstall}
            disabled={installing}
            className="btn-primary shrink-0"
          >
            <Download className="h-4 w-4" />
            {installing ? 'Opening...' : 'Install App'}
          </button>
        </div>
      );
    }

    if (isIOS) {
      return (
        <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
          <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p>
            To install on iPhone/iPad: tap <strong>Share</strong> in Safari, then
            select <strong>Add to Home Screen</strong>.
          </p>
        </div>
      );
    }

    return (
      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
        <p>
          Open this app in Chrome/Edge on Android or desktop to install it with one tap.
        </p>
      </div>
    );
  }

  // Subtle sidebar button: render only when browser provides beforeinstallprompt
  if (isInstalled || !deferredPrompt) {
    return null;
  }

  if (variant === 'sidebar-collapsed') {
    return (
      <button
        type="button"
        onClick={handleInstall}
        disabled={installing}
        title="Install App"
        aria-label="Install App"
        className="mb-1.5 flex w-full items-center justify-center rounded-lg border border-brand-200 bg-brand-50 p-2 text-brand-700 transition hover:bg-brand-100"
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
      className="mb-2 flex w-full items-center justify-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 transition hover:bg-brand-100"
    >
      <Download className="h-3.5 w-3.5" />
      {installing ? 'Installing...' : 'Install App'}
    </button>
  );
}
