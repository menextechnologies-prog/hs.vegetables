'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Plus,
  ReceiptText,
  Users,
  Box,
  Wallet,
  Settings,
  Menu,
  Bell,
  User,
  MoreHorizontal,
  X,
  LayoutDashboard,
  FilePlus2,
  Sprout,
} from 'lucide-react';
import { InstallAppButton } from './InstallAppButton';
import { useLanguage } from '@/context/LanguageContext';
import { useTopBar } from '@/context/TopBarContext';
import type { TranslationKey } from '@/lib/translations';

const NAV_ITEMS: Array<{
  href: string;
  labelKey: TranslationKey;
  icon: typeof Home;
}> = [
  { href: '/', labelKey: 'navDashboard', icon: Home },
  { href: '/billing', labelKey: 'navNewBill', icon: Plus },
  { href: '/bills', labelKey: 'navBillsFull', icon: ReceiptText },
  { href: '/clients', labelKey: 'navClientsFull', icon: Users },
  { href: '/items', labelKey: 'navItemsFull', icon: Box },
  { href: '/expenses', labelKey: 'navExpenses', icon: Wallet },
  { href: '/settings', labelKey: 'navSettings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  const { actions: topBarActions } = useTopBar();
  const [collapsed, setCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [shopName, setShopName] = useState('H.S. Vegetable');
  const [hasPendingBaki, setHasPendingBaki] = useState(false);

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

    fetch('/api/dashboard', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.stats) {
          setHasPendingBaki((data.stats.totalMarketBaki || 0) > 0);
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
  }, [pathname]);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const shopInitials = (() => {
    const cleaned = shopName.replace(/[^A-Za-z0-9\s]/g, ' ').trim();
    const parts = cleaned.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    return 'HS';
  })();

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
    <div className="flex min-h-screen w-full overflow-x-clip bg-[#F4F7F5]">
      {/* Dark Forest Green Desktop Sidebar — Fixed full-height so never leaves blank gap on scroll */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 hidden h-[100dvh] flex-col overflow-hidden bg-gradient-to-b from-[#0C3C1D] via-[#093218] to-[#092A15] text-white transition-[width] duration-200 md:flex ${
          collapsed ? 'w-[76px]' : 'w-[244px]'
        }`}
      >
        {/* Brand Header */}
        <div
          className={`relative z-10 flex h-20 items-center ${
            collapsed ? 'justify-center px-2' : 'gap-3 px-5'
          }`}
        >
          <Link
            href="/"
            className={`flex items-center gap-3 overflow-hidden ${
              collapsed ? 'justify-center' : ''
            }`}
            title={shopName}
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FDF5E8] shadow-md ring-2 ring-white/25">
              <img
                src="/logo.png?v=2"
                alt={shopName}
                className="h-full w-full object-cover"
              />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-[15px] font-bold leading-tight text-white">
                  {shopName}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-medium text-emerald-200/80">
                  {t('wholesaleAndKhata')}
                </p>
              </div>
            )}
          </Link>
        </div>

        {/* Navigation Items */}
        <nav className="relative z-10 flex-1 space-y-1 overflow-y-auto px-3 pt-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? t(item.labelKey) : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[14px] transition-all ${
                  collapsed ? 'justify-center px-0' : ''
                } ${
                  active
                    ? 'bg-gradient-to-r from-[#23A455] to-[#16A34A] font-semibold text-white shadow-[0_6px_16px_rgba(22,163,74,0.35)]'
                    : 'font-medium text-emerald-50/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon
                  className={`h-[19px] w-[19px] shrink-0 ${
                    active ? 'text-white' : 'text-emerald-100/80'
                  }`}
                />
                {!collapsed && (
                  <span className="truncate">{t(item.labelKey)}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Decorative Vegetable Basket + Glass Info Card */}
        <div className="relative mt-auto shrink-0 pt-2">
          {!collapsed && (
            <div
              aria-hidden="true"
              className="pointer-events-none relative -mb-2 h-40 w-full overflow-hidden"
            >
              <img
                src="/sidebar-veggies.png"
                alt=""
                className="h-full w-full object-cover object-center"
                style={{
                  maskImage:
                    'linear-gradient(to bottom, transparent 0%, black 22%, black 85%, transparent 100%)',
                  WebkitMaskImage:
                    'linear-gradient(to bottom, transparent 0%, black 22%, black 85%, transparent 100%)',
                }}
              />
            </div>
          )}

          <div className="relative z-10 px-3 pb-3.5">
            {collapsed ? (
              <InstallAppButton variant="sidebar-collapsed" />
            ) : (
              <>
                <InstallAppButton variant="sidebar" />
                <Link
                  href="/settings"
                  className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur-sm transition hover:bg-white/15"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-emerald-100">
                    <ReceiptText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {shopName}
                    </p>
                    <p className="truncate text-[10px] text-emerald-100/75">
                      {t('printTagline')}
                    </p>
                  </div>
                </Link>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex min-w-0 flex-1 flex-col overflow-x-clip transition-[padding] duration-200 ${
          collapsed ? 'md:pl-[76px]' : 'md:pl-[244px]'
        }`}
      >
        {/* Clean White Desktop Top Bar */}
        <header className="no-print sticky top-0 z-30 hidden h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white px-5 md:flex lg:px-7">
          <button
            type="button"
            onClick={toggleCollapsed}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label="Toggle sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex min-w-0 items-center gap-2.5">
            {topBarActions ?? (
              <Link
                href="/billing"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#1E9B4B] to-[#15803D] px-4 text-sm font-semibold text-white shadow-sm transition hover:brightness-105"
              >
                <Plus className="h-4 w-4" />
                {t('navNewBill')}
              </Link>
            )}

            <div className="ml-1 flex items-center gap-2 border-l border-slate-200 pl-3">
              <Link
                href="/clients"
                className="relative flex h-9 w-9 items-center justify-center rounded-full text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                title={t('totalMarketBaki')}
              >
                <Bell className="h-[18px] w-[18px]" />
                {hasPendingBaki && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white" />
                )}
              </Link>
              <Link
                href="/settings"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-200 hover:text-slate-900"
                title={t('navSettingsFull')}
              >
                <User className="h-[18px] w-[18px]" />
              </Link>
            </div>
          </div>
        </header>

        {/* Light Blended Mobile Top Header */}
        <header className="no-print sticky top-0 z-40 flex h-14 items-center justify-between gap-2 border-b border-slate-200/60 bg-[#F4F7F5]/90 px-4 backdrop-blur-md md:hidden">
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FDF5E8] shadow-sm ring-1 ring-slate-200/80">
              <img
                src="/logo.png?v=2"
                alt={shopName}
                className="h-full w-full object-cover"
              />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold leading-tight text-slate-900">
                {shopName}
              </p>
              <p className="truncate text-[11px] leading-tight text-slate-500">
                {pathname === '/'
                  ? t('wholesaleAndKhata')
                  : getMobilePageTitle()}
              </p>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/clients"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/70 bg-white/80 p-2 text-slate-700 transition active:bg-slate-100"
              aria-label={t('totalMarketBaki')}
            >
              <Bell className="h-[18px] w-[18px]" />
              {hasPendingBaki && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white" />
              )}
            </Link>
            <Link
              href="/settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-emerald-200/80 bg-emerald-50 text-[11px] font-bold tracking-wide text-emerald-700 transition active:bg-emerald-100"
              aria-label={t('navSettingsFull')}
            >
              {shopInitials}
            </Link>
          </div>
        </header>

        <main className="flex-1 overflow-x-hidden px-4 pb-24 pt-3 sm:px-6 md:px-6 md:pb-8 md:pt-5 lg:px-7">
          <div className="mx-auto w-full max-w-[1380px]">{children}</div>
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
              <LayoutDashboard
                className={isActive('/') ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
              />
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
              <Users
                className={
                  isActive('/clients') ? 'h-4 w-4' : 'h-[18px] w-[18px]'
                }
              />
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
              <FilePlus2
                className={
                  isActive('/billing') ? 'h-4 w-4' : 'h-[18px] w-[18px]'
                }
              />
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
              <ReceiptText
                className={isActive('/bills') ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
              />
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
                {
                  href: '/expenses',
                  labelKey: 'navExpenses' as TranslationKey,
                  icon: Wallet,
                },
                {
                  href: '/items',
                  labelKey: 'navItemsFull' as TranslationKey,
                  icon: Sprout,
                },
                {
                  href: '/settings',
                  labelKey: 'navSettings' as TranslationKey,
                  icon: Settings,
                },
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
