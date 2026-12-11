import Link from 'next/link';
import prisma from '@/lib/prisma';
import LearningShell from '@/components/LearningShell';

export const dynamic = 'force-dynamic';

export default async function Mentor() {
  const problems = await prisma.problem.findMany({
    where: { isPublished: true }, orderBy: { title: 'asc' },
    select: { slug: true, title: true, difficulty: true },
  });
  return <LearningShell title="AI mentor">
    <p>Choose a problem to get hints, review code, or walk through an example.</p>
    <ul className="divide-y rounded-xl border px-4">
      {problems.map((problem) => <li key={problem.slug} className="flex justify-between gap-4 py-3"><Link className="underline" href={`/problems/${problem.slug}?mentor=1`}>{problem.title}</Link><span className="text-sm text-muted-foreground">{problem.difficulty}</span></li>)}
    </ul>
    {!problems.length && <p>Publish a problem to start a conversation.</p>}
  </LearningShell>;
}
