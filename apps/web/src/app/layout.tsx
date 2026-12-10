import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/footer/footer';
import { AnalyticsTracker } from '@/components/analytics/analytics-tracker';
import { siteConfig } from '@/lib/site-config';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: ['cybersecurity', 'programming', 'hacking', 'security research', 'web security', 'malware analysis', 'cryptography', 'devops security'],
  authors: [{ name: 'Hackers Colony Community' }],
  creator: 'Hackers Colony',
  publisher: 'Hackers Colony',
  // Deliberately no site-wide `robots` here: Next automatically emits
  // `noindex` for not-found pages, and a root `index, follow` produced two
  // conflicting robots tags on every 404. Per-page noindex (e.g. /login) is set
  // where it is needed instead.
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
    images: [
      {
        url: siteConfig.ogImage,
        width: 1200,
        height: 630,
        alt: siteConfig.name,
      },
      // Square brand icon, so scrapers that want a logo/social icon get the
      // same asset as the favicon and home-screen icon.
      {
        url: siteConfig.logo,
        width: 512,
        height: 512,
        alt: `${siteConfig.name} logo`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.name,
    description: siteConfig.description,
    images: [siteConfig.ogImage, siteConfig.logo],
    creator: siteConfig.twitterHandle,
  },
  icons: {
    // /favicon.ico is served by the app-directory file convention
    // (src/app/favicon.ico); these are the PNG fallbacks for every surface.
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#07090B' },
    { media: '(prefers-color-scheme: dark)', color: '#07090B' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" />
      </head>
      <body className="min-h-screen flex flex-col bg-background text-foreground antialiased">
        {/* Fixed ambient grid (pure CSS, painted once, behind all content). */}
        <div className="hc-bg" aria-hidden="true" />
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
        <AnalyticsTracker />
        <ins className="adsbygoogle"></ins>
        <script>
          (adsbygoogle = window.adsbygoogle || []).push({});
        </script>
        <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5729305116723043" crossOrigin="anonymous"></script>
      </body>
    </html>
  );
}