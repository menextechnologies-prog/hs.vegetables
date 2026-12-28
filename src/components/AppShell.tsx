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
  const { t } = useLanguage();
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

        <div className="px-3 pt-4">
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
        {/* Sticky Mobile Top Header with Logo & Page Title */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center border-b border-slate-200 bg-white/95 px-3 backdrop-blur md:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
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
        </header>

        <main className="flex-1 overflow-x-hidden px-3 pb-24 pt-4 sm:px-6 md:px-8 md:pb-6 md:pt-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Slim Floating Curved Pill Mobile Bottom Navigation Bar */}
      <nav
        className="no-print fixed bottom-2.5 left-3 right-3 z-50 rounded-full border border-slate-100 bg-white/95 shadow-[0_6px_24px_rgb(0,0,0,0.12)] backdrop-blur-md md:hidden"
        aria-label="Primary mobile navigation"
      >
        <div className="grid grid-cols-5 items-center px-1.5 py-1.5">
          {/* 1. Dashboard */}
          <Link
            href="/"
            className="flex flex-col items-center justify-center px-0.5"
          >
            <span
              className={
                isActive('/')
                  ? 'flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all'
                  : 'flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-all'
              }
            >
              <LayoutDashboard className={isActive('/') ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
            </span>
            <span
              className={
                isActive('/')
                  ? 'mt-0.5 max-w-full truncate text-[10px] font-semibold leading-tight text-emerald-600'
                  : 'mt-0.5 max-w-full truncate text-[10px] font-medium leading-tight text-slate-700'
              }
            >
              {t('navDashboard')}
            </span>
          </Link>

          {/* 2. Clients */}
          <Link
            href="/clients"
            className="flex flex-col items-center justify-center px-0.5"
          >
            <span
              className={
                isActive('/clients')
                  ? 'flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all'
                  : 'flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-all'
              }
            >
              <Users className={isActive('/clients') ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
            </span>
            <span
              className={
                isActive('/clients')
                  ? 'mt-0.5 max-w-full truncate text-[10px] font-semibold leading-tight text-emerald-600'
                  : 'mt-0.5 max-w-full truncate text-[10px] font-medium leading-tight text-slate-700'
              }
            >
              {t('navClients')}
            </span>
          </Link>

          {/* 3. New Bill (Center) */}
          <Link
            href="/billing"
            className="flex flex-col items-center justify-center px-0.5"
          >
            <span
              className={
                isActive('/billing')
                  ? 'flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all'
                  : 'flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 transition-all'
              }
            >
              <FilePlus2 className={isActive('/billing') ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
            </span>
            <span
              className={
                isActive('/billing')
                  ? 'mt-0.5 max-w-full truncate text-[10px] font-semibold leading-tight text-emerald-600'
                  : 'mt-0.5 max-w-full truncate text-[10px] font-medium leading-tight text-slate-700'
              }
            >
              {t('navNewBill')}
            </span>
          </Link>

          {/* 4. History */}
          <Link
            href="/bills"
            className="flex flex-col items-center justify-center px-0.5"
          >
            <span
              className={
                isActive('/bills')
                  ? 'flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all'
                  : 'flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-all'
              }
            >
              <ReceiptText className={isActive('/bills') ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
            </span>
            <span
              className={
                isActive('/bills')
                  ? 'mt-0.5 max-w-full truncate text-[10px] font-semibold leading-tight text-emerald-600'
                  : 'mt-0.5 max-w-full truncate text-[10px] font-medium leading-tight text-slate-700'
              }
            >
              {t('navHistory')}
            </span>
          </Link>

          {/* 5. More */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="flex flex-col items-center justify-center px-0.5"
          >
            <span
              className={
                moreOpen ||
                isActive('/items') ||
                isActive('/expenses') ||
                isActive('/settings')
                  ? 'flex h-8 w-8 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm transition-all'
                  : 'flex h-8 w-8 items-center justify-center rounded-full text-slate-700 transition-all'
              }
            >
              <MoreHorizontal
                className={
                  moreOpen ||
                  isActive('/items') ||
                  isActive('/expenses') ||
                  isActive('/settings')
                    ? 'h-4 w-4'
                    : 'h-[18px] w-[18px]'
                }
              />
            </span>
            <span
              className={
                moreOpen ||
                isActive('/items') ||
                isActive('/expenses') ||
                isActive('/settings')
                  ? 'mt-0.5 max-w-full truncate text-[10px] font-semibold leading-tight text-emerald-600'
                  : 'mt-0.5 max-w-full truncate text-[10px] font-medium leading-tight text-slate-700'
              }
            >
              {t('navMore')}
            </span>
          </button>
        </div>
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
