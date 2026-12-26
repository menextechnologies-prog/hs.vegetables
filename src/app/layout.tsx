import type { Metadata, Viewport } from 'next';
import './globals.css';
import { ToastProvider } from '@/components/ToastProvider';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'H.S. Vegetable — Wholesale Billing & Khata',
  description:
    'Vegetable wholesale mandi billing, khata (hisab), crate tracking, A4/A5 invoice printing, and daily cash dashboard.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#16A34A',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface text-slate-900">
        <ToastProvider>
          <div id="app-root">
            <AppShell>{children}</AppShell>
          </div>
          <div id="print-portal" />
        </ToastProvider>
      </body>
    </html>
  );
}
