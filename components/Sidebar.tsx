'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  Compass,
  MessageSquare,
  Target,
  Award,
  Settings,
  UserCircle,
  ChevronDown,
  Terminal
} from 'lucide-react';

export default function Sidebar() {
  const pathname = usePathname();

  const links = [
    ['/dashboard', 'Dashboard', LayoutDashboard],
    ['/problems', 'Problem library', BookOpen],
    ['/roadmap', 'Roadmap', Compass],
    ['/mentor', 'AI mentor', MessageSquare],
    ['/interview', 'Mock interview', Terminal],
    ['/submissions', 'Submissions', Target],
    ['/leaderboard', 'Leaderboard', Award],
    ['/profile', 'Profile', UserCircle],
    ['/settings', 'Settings', Settings],
  ] as const;

  const [collapsed, setCollapsed] = React.useState(false);
  return (
    <aside className={`hidden h-full shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground lg:flex ${collapsed ? 'w-16' : 'w-56'}`}>
      <div className="flex items-center gap-2 border-b p-3">
        {!collapsed && <Link className="flex flex-1 items-center gap-2 text-sm font-semibold" href="/"><Terminal size={18} /> DSA Mentor</Link>}
        <button type="button" aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)} className="rounded p-2 hover:bg-sidebar-accent">
          <ChevronDown size={16} className={collapsed ? '-rotate-90' : 'rotate-90'} />
        </button>
      </div>
      <nav aria-label="Main navigation" className="space-y-1 overflow-y-auto p-2">
        {links.map(([href, label, Icon]) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} href={href} aria-label={label} aria-current={active ? 'page' : undefined} title={collapsed ? label : undefined} className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-sidebar-accent ${active ? 'bg-sidebar-accent font-semibold' : ''}`}><Icon size={18} />{!collapsed && label}</Link>;
        })}
      </nav>
    </aside>
  );
}
