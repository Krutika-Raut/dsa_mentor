import Link from 'next/link';
import type { ReactNode } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';

export default function LearningShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh"><Sidebar /></div>
      <div className="min-w-0 flex-1">
        <Navbar />
        <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-8">
          <nav aria-label="Learning" className="flex flex-wrap gap-4 text-sm">
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/problems">Problems</Link>
            <Link href="/roadmap">Roadmap</Link>
            <Link href="/submissions">Submissions</Link>
            <Link href="/mentor">Mentor</Link>
            <Link href="/interview">Mock interview</Link>
          </nav>
          <h1 className="text-4xl">{title}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}
