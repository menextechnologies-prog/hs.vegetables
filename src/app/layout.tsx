import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Gujarati } from 'next/font/google';
import './globals.css';
import { ToastProvider } from '@/components/ToastProvider';
import { AppShell } from '@/components/AppShell';
import { PwaRegister } from '@/components/PwaRegister';
import { LanguageProvider } from '@/context/LanguageContext';
import { TopBarProvider } from '@/context/TopBarContext';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter-google',
  display: 'swap',
});

const notoGujarati = Noto_Sans_Gujarati({
  subsets: ['gujarati'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-noto-gujarati-google',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'H.S. Vegetable — Wholesale Billing & Khata',
  description:
    'Vegetable wholesale mandi billing, khata (hisab), crate tracking, A4/A5 invoice printing, and daily cash dashboard.',
  manifest: '/manifest.json',
  applicationName: 'H.S. Vegetable',
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/icon.png?v=2', sizes: '48x48', type: 'image/png' },
      { url: '/icons/icon-192x192.png?v=2', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512x512.png?v=2', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: [
      { url: '/apple-touch-icon.png?v=2', sizes: '180x180', type: 'image/png' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'H.S. Vegetable',
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#F4F7F5',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoGujarati.variable}`}
    >
      <body className="min-h-screen overflow-x-clip bg-[#F4F7F5] text-slate-900">
        <PwaRegister />
        <LanguageProvider>
          <ToastProvider>
            <TopBarProvider>
              <div id="app-root" className="overflow-x-clip">
                <AppShell>{children}</AppShell>
              </div>
              <div id="print-portal" />
            </TopBarProvider>
          </ToastProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
