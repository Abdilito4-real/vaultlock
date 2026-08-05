import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import ServiceWorkerRegister from './(components)/sw-register';

export const metadata: Metadata = {
  title: 'VaultLock',
  description: 'A zero-knowledge, end-to-end encrypted password manager with optional cross-device sync.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0a0a0b',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        {/*
          The manifest link and Apple PWA meta tags are hand-written here
          rather than via the `metadata` export above. Next.js 15's
          streaming metadata (triggered by the icon.svg/apple-icon.png
          file-convention icons) renders metadata tags into a body-level
          boundary and relies on a client-side script to relocate them
          into <head> afterwards — but that repair script only handles
          `link[rel=icon]`/`link[rel=apple-touch-icon]`, not `manifest`
          or the apple-mobile-web-app-* metas. Left to the metadata API,
          the manifest link ends up sitting in <body>, which browsers
          correctly treat as invalid and refuse to detect — breaking PWA
          installability entirely. Authoring these directly here
          guarantees they're part of the initial synchronous <head>.
        */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="VaultLock" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-body antialiased">
        {children}
        <Toaster />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
