import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import LearningShell from '@/components/LearningShell';

const dayMs = 86_400_000;
const tiers = ['EASY', 'MEDIUM', 'HARD'] as const;

export default async function Dashboard() {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect('/auth/login?callbackUrl=/dashboard');

  const today = Math.floor(Date.now() / dayMs);
  const [problems, solved, activeDays, recent, chats] = await Promise.all([
    prisma.problem.findMany({
      where: { isPublished: true },
      orderBy: [{ difficulty: 'asc' }, { title: 'asc' }],
      select: { id: true, slug: true, title: true, difficulty: true, patterns: { select: { pattern: { select: { name: true } } } } },
    }),
    prisma.userProblemStats.findMany({ where: { userId, solvedAt: { not: null } }, select: { problemId: true } }),
    prisma.$queryRaw<{ day: number; count: number }[]>`
      SELECT floor(extract(epoch FROM "createdAt") / 86400)::int AS day, count(*)::int AS count
      FROM "CodeSubmission" WHERE "userId" = ${userId} GROUP BY day ORDER BY day DESC
    `,
    prisma.codeSubmission.findMany({
      where: { userId }, orderBy: { createdAt: 'desc' }, take: 5,
      select: { id: true, status: true, problem: { select: { title: true, slug: true } } },
    }),
    prisma.mentorSession.findMany({
      where: { userId, messages: { some: { role: 'assistant' } } },
      orderBy: { updatedAt: 'desc' }, take: 5, select: { problemId: true },
    }),
  ]);

  const solvedIds = new Set(solved.map((row) => row.problemId));
  const activity = new Map(activeDays.map(({ day, count }) => [day, count]));
  const week = Array.from({ length: 7 }, (_, index) => today - 6 + index);
  const max = Math.max(1, ...week.map((day) => activity.get(day) ?? 0));
  let streak = 0;
  for (let day = activity.has(today) ? today : today - 1; activity.has(day); day--) streak++;

  const topics = new Map<string, { total: number; solved: number }>();
  for (const problem of problems) {
    for (const { pattern } of problem.patterns) {
      const progress = topics.get(pattern.name) ?? { total: 0, solved: 0 };
      progress.total++;
      if (solvedIds.has(problem.id)) progress.solved++;
      topics.set(pattern.name, progress);
    }
  }
  const next = problems.find((problem) => !solvedIds.has(problem.id));

  return (
    <LearningShell title="Practice dashboard">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border p-4"><p>Problems solved</p><strong className="text-2xl">{problems.filter((problem) => solvedIds.has(problem.id)).length}</strong></div>
        {tiers.map((tier) => <div key={tier} className="rounded-xl border p-4"><p className="capitalize">{tier.toLowerCase()}</p><strong className="text-2xl">{problems.filter((p) => p.difficulty === tier && solvedIds.has(p.id)).length}</strong></div>)}
        <div className="rounded-xl border p-4"><p>Submission streak</p><strong className="text-2xl">{streak} days</strong></div>
      </div>
      {next && <section className="rounded-xl border bg-secondary p-5"><h2 className="text-xl">Recommended next</h2><Link className="underline" href={`/problems/${next.slug}`}>{next.title}</Link></section>}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border p-5">
          <h2 className="mb-4 text-xl">Weekly submissions (UTC)</h2>
          <ol className="grid grid-cols-7 gap-2 text-center text-xs">
            {week.map((day) => {
              const count = activity.get(day) ?? 0;
              return <li key={day}><div className="flex h-24 items-end justify-center"><div className="w-full rounded-t bg-primary" style={{ height: `${Math.max(2, count / max * 100)}%` }} /></div><div>{new Date(day * dayMs).toLocaleDateString('en', { weekday: 'short', timeZone: 'UTC' })}</div><div>{count}</div></li>;
            })}
          </ol>
        </section>
        <section className="rounded-xl border p-5">
          <h2 className="mb-4 text-xl">Topic progress</h2>
          {topics.size === 0 && <p>Add published problems to populate the roadmap.</p>}
          {[...topics].map(([name, progress]) => <div key={name} className="mb-2"><div className="flex justify-between gap-2 text-sm"><span>{name}</span><span>{progress.solved}/{progress.total}</span></div><progress className="w-full accent-primary" aria-label={name} value={progress.solved} max={progress.total} /></div>)}
          <Link className="underline" href="/roadmap">View roadmap</Link>
        </section>
        <section className="rounded-xl border p-5">
          <h2 className="mb-4 text-xl">Recent submissions</h2>
          {recent.length ? recent.map((row) => <p key={row.id}><Link className="underline" href={`/problems/${row.problem.slug}`}>{row.problem.title}</Link> · {row.status}</p>) : <p>No submissions yet.</p>}
          <Link className="block pt-3 underline" href="/submissions">View history</Link>
        </section>
        <section className="rounded-xl border p-5">
          <h2 className="mb-4 text-xl">Mentor conversations</h2>
          {chats.length ? chats.map(({ problemId }) => {
            const problem = problems.find((item) => item.id === problemId);
            return problem && <Link key={problemId} className="block underline" href={`/problems/${problem.slug}`}>{problem.title}</Link>;
          }) : <p>No saved conversations yet.</p>}
        </section>
      </div>
    </LearningShell>
  );
}
