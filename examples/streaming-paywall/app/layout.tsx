import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Streaming AI Paywall — Mainlayer',
  description: 'Streaming AI responses gated by Mainlayer payment infrastructure',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
