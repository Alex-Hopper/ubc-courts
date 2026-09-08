import type { Metadata } from 'next';
import './globals.css';

const deploymentUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export const metadata: Metadata = {
  metadataBase: new URL(deploymentUrl),
  title: 'UBC Court Availability',
  description: 'See open courts at the UBC Tennis Centre in one simple view.',
  openGraph: {
    title: 'UBC Court Availability',
    description: 'See every open court at the UBC Tennis Centre in one simple view.',
    images: [{ url: '/og.png', width: 1536, height: 1024, alt: 'UBC Court Availability' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'UBC Court Availability',
    description: 'See every open court at the UBC Tennis Centre in one simple view.',
    images: ['/og.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
