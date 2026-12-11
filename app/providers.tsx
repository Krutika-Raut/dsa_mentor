'use client';

import { ThemeProvider } from 'next-themes';
import { SessionProvider } from 'next-auth/react';
import { Toaster } from '@/components/ui/sonner';
import { VoiceChatProvider } from '@/components/VoiceChatProvider';
import VoiceChatButton from '@/components/VoiceChatButton';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <VoiceChatProvider>
        {children}
        <VoiceChatButton />
        <Toaster />
      </VoiceChatProvider>
      </ThemeProvider>
    </SessionProvider>
  );
}
