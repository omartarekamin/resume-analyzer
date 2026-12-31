import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import './globals.css';
import { Instrument_Sans, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import { cn } from '@/lib/utils';

const instrumentSans = Instrument_Sans({
  subsets: ['latin'],
  variable: '--font-instrument-sans',
});

const instrumentSerif = Instrument_Serif({
  weight: '400',
  subsets: ['latin'],
  variable: '--font-instrument-serif',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
});

export const metadata: Metadata = {
  title: 'Resume Analyzer',
  description: 'Get clear feedback on your resume for a target job.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={cn(
        'font-sans',
        instrumentSans.variable,
        instrumentSerif.variable,
        jetbrainsMono.variable,
      )}
    >
      <body>{children}</body>
    </html>
  );
}
