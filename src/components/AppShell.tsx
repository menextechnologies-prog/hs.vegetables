'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  FilePlus2,
  ReceiptText,
  Users,
  Sprout,
  Wallet,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  MoreHorizontal,
  X,
  Plus,
} from 'lucide-react';
import { InstallAppButton } from './InstallAppButton';
import { LanguageToggle } from './LanguageToggle';
import { useLanguage } from '@/context/LanguageContext';
import type { TranslationKey } from '@/lib/translations';

const NAV_ITEMS: Array<{
  href: string;
  labelKey: TranslationKey;
  shortKey: TranslationKey;
  icon: typeof LayoutDashboard;
}> = [
  { href: '/', labelKey: 'navDashboard', shortKey: 'navDashboard', icon: LayoutDashboard },
  { href: '/billing', labelKey: 'navNewBill', shortKey: 'navNewBill', icon: FilePlus2 },
  { href: '/bills', labelKey: 'navBillsFull', shortKey: 'navHistory', icon: ReceiptText },
  { href: '/clients', labelKey: 'navClientsFull', shortKey: 'navClients', icon: Users },
  { href: '/items', labelKey: 'navItemsFull', shortKey: 'navItems', icon: Sprout },
  { href: '/expenses', labelKey: 'navExpenses', shortKey: 'navExpenses', icon: Wallet },
  { href: '/settings', labelKey: 'navSettingsFull', shortKey: 'navSettings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { lang, toggleLang, t } = useLanguage();
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shopName, setShopName] = useState('H.S. Vegetable');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('hsveg_sidebar_collapsed');
      if (saved === '1') setCollapsed(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/settings', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.settings?.shopName) {
          setShopName(data.settings.shopName);
        }
      })
      .catch(() => {});

    const onSettingsUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ shopName?: string }>).detail;
      if (detail?.shopName) setShopName(detail.shopName);
    };
    window.addEventListener('hsveg:settings-updated', onSettingsUpdated);
    return () => {
      active = false;
      window.removeEventListener('hsveg:settings-updated', onSettingsUpdated);
    };
  }, []);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hsveg_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const getMobilePageTitle = (): string => {
    if (pathname === '/') return t('dashTitle');
    if (pathname.startsWith('/billing')) return t('navNewBill');
    if (pathname.startsWith('/bills')) return t('navBillsFull');
    if (pathname.startsWith('/clients/')) return t('khata');
    if (pathname.startsWith('/clients')) return t('navClients');
    if (pathname.startsWith('/items')) return t('navItems');
    if (pathname.startsWith('/expenses')) return t('navExpenses');
    if (pathname.startsWith('/settings')) return t('navSettings');
    return shopName;
  };

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-surface">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`no-print sticky top-0 hidden h-screen shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 md:flex ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-slate-100 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <Link
            href="/"
            className={`flex items-center gap-2.5 overflow-hidden ${
              collapsed ? 'justify-center' : ''
            }`}
            title={shopName}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <img
                src="/logo.png?v=2"
                alt={shopName}
                className="h-full w-full object-contain p-0.5"
              />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight text-slate-900">
                  {shopName}
                </p>
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {t('wholesaleAndKhata')}
                </p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="space-y-2.5 px-3 pt-4">
          <Link
            href="/billing"
            className={`btn-primary w-full ${
              collapsed ? 'px-0 py-2.5' : 'py-2.5'
            }`}
            title={t('navNewBill')}
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{t('navNewBill')}</span>}
          </Link>

          {collapsed ? (
            <button
              type="button"
              onClick={toggleLang}
              className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-slate-50 py-1.5 text-[11px] font-bold text-brand-700 hover:bg-brand-50"
              title="Switch EN / ગુજરાતી"
            >
              {lang === 'en' ? 'ગુ' : 'EN'}
            </button>
          ) : (
            <LanguageToggle fullWidth />
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? t(item.labelKey) : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  collapsed ? 'justify-center px-0' : ''
                } ${
                  active
                    ? 'bg-brand-50 font-semibold text-brand-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    active ? 'text-brand-600' : 'text-slate-400'
                  }`}
                />
                {!collapsed && (
                  <span className="truncate">{t(item.labelKey)}</span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3">
          {collapsed ? (
            <>
              <InstallAppButton variant="sidebar-collapsed" />
              <button
                type="button"
                onClick={toggleCollapsed}
                className="flex w-full items-center justify-center rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <InstallAppButton variant="sidebar" />
              <div className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                <p className="font-semibold text-slate-700">
                  {t('mandiBillingPro')}
                </p>
                <p>{t('printTagline')}</p>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        {/* Sticky Mobile Top Header with Logo, Page Title & EN | ગુજરાતી Toggle */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-3 backdrop-blur md:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
              <img
                src="/logo.png?v=2"
                alt={shopName}
                className="h-full w-full object-contain p-0.5"
              />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {shopName}
              </p>
              <p className="truncate text-sm font-bold text-slate-900">
                {getMobilePageTitle()}
              </p>
            </div>
          </Link>
          <LanguageToggle compact />
        </header>

        <main className="flex-1 overflow-x-hidden px-3 pb-24 pt-4 sm:px-6 md:px-8 md:pb-6 md:pt-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar (5 core tabs: Dashboard, New Bill, Clients, History, More) */}
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(15,23,42,0.06)] md:hidden"
        aria-label="Primary mobile navigation"
      >
        <Link
          href="/"
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold ${
            isActive('/') ? 'text-brand-600' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span className="truncate max-w-full">{t('navDashboard')}</span>
        </Link>

        <Link
          href="/billing"
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-bold ${
            isActive('/billing') ? 'text-brand-700' : 'text-slate-600'
          }`}
        >
          <span className="-mt-4 flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-white shadow-md ring-4 ring-white">
            <Plus className="h-6 w-6" />
          </span>
          <span className="truncate max-w-full">{t('navNewBill')}</span>
        </Link>

        <Link
          href="/clients"
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold ${
            isActive('/clients') ? 'text-brand-600' : 'text-slate-500'
          }`}
        >
          <Users className="h-5 w-5" />
          <span className="truncate max-w-full">{t('navClients')}</span>
        </Link>

        <Link
          href="/bills"
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold ${
            isActive('/bills') ? 'text-brand-600' : 'text-slate-500'
          }`}
        >
          <ReceiptText className="h-5 w-5" />
          <span className="truncate max-w-full">{t('navHistory')}</span>
        </Link>

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold ${
            isActive('/items') ||
            isActive('/expenses') ||
            isActive('/settings')
              ? 'text-brand-600'
              : 'text-slate-500'
          }`}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span className="truncate max-w-full">{t('navMore')}</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex items-end bg-slate-900/40 md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl bg-white p-5 pb-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">
                {t('moreModules')}
              </p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
                aria-label={t('close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { href: '/expenses', labelKey: 'navExpenses' as TranslationKey, icon: Wallet },
                { href: '/items', labelKey: 'navItemsFull' as TranslationKey, icon: Sprout },
                { href: '/settings', labelKey: 'navSettings' as TranslationKey, icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center text-xs font-semibold transition ${
                      active
                        ? 'border-brand-300 bg-brand-50 text-brand-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </div>
            <div className="mt-4">
              <InstallAppButton variant="card" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
