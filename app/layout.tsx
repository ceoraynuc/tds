import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Header } from '@/components/header';

export const metadata: Metadata = {
  title: { default: 'The Delegate Suite: find and register for Model UN in Pakistan', template: '%s · The Delegate Suite' },
  description: 'Compare Model UN conferences across Pakistan, pick your committees, pay securely and get your portfolio and QR entry pass. Hosts run registration, payments and check-in in one place.',
  applicationName: 'The Delegate Suite',
};
export const viewport: Viewport = { themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f4f6f2' }, { media: '(prefers-color-scheme: dark)', color: '#0f1a17' }], width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Header />
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
