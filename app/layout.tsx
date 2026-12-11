import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "AI DSA Mentor",
  description: "Practice data structures and algorithms with an AI mentor",
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`antialiased bg-background text-foreground font-sans selection:bg-primary/20 selection:text-foreground`}>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
