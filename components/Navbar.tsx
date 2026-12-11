'use client';

import Link from 'next/link';
import { useSession, signOut } from 'next-auth/react';
import { useTheme } from 'next-themes';
import { Moon, Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';

const links = [
  ['/dashboard', 'Dashboard'], ['/problems', 'Problems'], ['/roadmap', 'Roadmap'],
  ['/mentor', 'Mentor'], ['/interview', 'Mock interview'], ['/submissions', 'Submissions'], ['/profile', 'Profile'], ['/settings', 'Settings'],
];

export default function Navbar() {
  const { data: session } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between gap-2 border-b bg-background px-3 sm:px-6">
      <div className="flex items-center gap-3">
        <details className="relative lg:hidden">
          <summary aria-label="Navigation" className="cursor-pointer list-none rounded-md p-2 hover:bg-secondary"><Menu size={20} /></summary>
          <nav className="absolute left-0 top-full grid w-44 gap-1 rounded-lg border bg-popover p-2 shadow">
            {links.map(([href, label]) => <Link key={href} className="rounded p-2 text-sm hover:bg-secondary" href={href}>{label}</Link>)}
          </nav>
        </details>
        <Link href="/problems" className="text-sm font-semibold">DSA Mentor</Link>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" aria-label="Toggle color theme" onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}><Moon size={18} /></Button>
        {session ? <><Link href="/profile" className="hidden text-sm sm:block">{session.user?.name || 'Profile'}</Link><Button variant="outline" size="sm" onClick={() => signOut({ redirectTo: '/' })}>Sign out</Button></> : <Button size="sm" asChild><Link href="/auth/login">Sign in</Link></Button>}
      </div>
    </header>
  );
}
