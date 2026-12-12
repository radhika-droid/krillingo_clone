import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Krillingo — Joyful Gamified Language Learning',
  description:
    'Learn Spanish, French, Japanese, and German with bite-sized interactive lessons, daily streaks, quests, and leagues on Krillingo.',
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-white text-slate-800 antialiased selection:bg-[#E8F9D9] selection:text-[#2E7D00]">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
