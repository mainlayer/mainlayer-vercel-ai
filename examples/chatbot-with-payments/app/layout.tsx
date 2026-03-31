import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'AI Chatbot with Mainlayer Payments',
  description: 'Streaming AI chat with payment-gated access powered by Mainlayer',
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
