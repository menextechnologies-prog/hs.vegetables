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

const NAV_ITEMS = [
  { href: '/', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { href: '/billing', label: 'New Bill', short: 'Bill', icon: FilePlus2 },
  { href: '/bills', label: 'Bill History', short: 'Bills', icon: ReceiptText },
  { href: '/clients', label: 'Clients & Khata', short: 'Khata', icon: Users },
  { href: '/items', label: 'Sabzi Master', short: 'Sabzi', icon: Sprout },
  { href: '/expenses', label: 'Expenses', short: 'Expense', icon: Wallet },
  { href: '/settings', label: 'Shop Settings', short: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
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

  return (
    <div className="flex min-h-screen bg-surface">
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
                  Wholesale & Khata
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
            title="New Wholesale Bill"
          >
            <Plus className="h-4 w-4 shrink-0" />
            {!collapsed && <span>New Bill</span>}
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
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  collapsed ? 'justify-center px-0' : ''
                } ${
                  active
                    ? 'bg-brand-50 text-brand-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    active ? 'text-brand-600' : 'text-slate-400'
                  }`}
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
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
                <p className="font-semibold text-slate-700">Mandi Billing Pro</p>
                <p>A4 / A5 Print • EN / ગુજરાતી</p>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
              <img
                src="/logo.png?v=2"
                alt={shopName}
                className="h-full w-full object-contain p-0.5"
              />
            </span>
            <span className="truncate text-sm font-bold text-slate-900">
              {shopName}
            </span>
          </Link>
          <Link
            href="/billing"
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            New Bill
          </Link>
        </header>

        <main className="flex-1 px-4 pb-24 pt-5 sm:px-6 md:px-8 md:pb-10 md:pt-6">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(15,23,42,0.06)] md:hidden"
        aria-label="Primary mobile navigation"
      >
        <Link
          href="/"
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
            isActive('/') ? 'text-brand-600' : 'text-slate-500'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>Home</span>
        </Link>

        <Link
          href="/clients"
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
            isActive('/clients') ? 'text-brand-600' : 'text-slate-500'
          }`}
        >
          <Users className="h-5 w-5" />
          <span>Khata</span>
        </Link>

        <Link
          href="/billing"
          className="flex flex-col items-center justify-center py-1"
        >
          <span className="flex h-11 w-11 -mt-4 items-center justify-center rounded-full bg-brand-600 text-white shadow-md ring-4 ring-white">
            <Plus className="h-6 w-6" />
          </span>
          <span
            className={`mt-0.5 text-[10px] font-bold ${
              isActive('/billing') ? 'text-brand-700' : 'text-slate-600'
            }`}
          >
            Bill
          </span>
        </Link>

        <Link
          href="/bills"
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
            isActive('/bills') ? 'text-brand-600' : 'text-slate-500'
          }`}
        >
          <ReceiptText className="h-5 w-5" />
          <span>Bills</span>
        </Link>

        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-semibold ${
            isActive('/items') ||
            isActive('/expenses') ||
            isActive('/settings')
              ? 'text-brand-600'
              : 'text-slate-500'
          }`}
        >
          <MoreHorizontal className="h-5 w-5" />
          <span>More</span>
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
              <p className="text-sm font-bold text-slate-900">More Modules</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { href: '/items', label: 'Sabzi Master', icon: Sprout },
                { href: '/expenses', label: 'Expenses', icon: Wallet },
                { href: '/settings', label: 'Settings', icon: Settings },
              ].map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-4 text-center text-xs font-semibold transition ${
                      active
                        ? 'border-brand-300 bg-brand-50 text-brand-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
