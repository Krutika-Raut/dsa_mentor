import Link from 'next/link';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import LearningShell from '@/components/LearningShell';

export default async function Submissions() {
  const userId = (await auth())?.user?.id;
  if (!userId) redirect('/auth/login?callbackUrl=/submissions');
  const rows = await prisma.codeSubmission.findMany({
    where: { userId }, orderBy: { createdAt: 'desc' }, take: 50,
    include: { problem: { select: { title: true, slug: true } } },
  });
  return <LearningShell title="Submission history">
    {!rows.length && <p>Your submissions will appear here after you submit a solution from the problem workspace.</p>}
    {rows.map((row) => <details key={row.id} className="rounded-xl border p-4">
      <summary className="cursor-pointer"><strong>{row.problem.title}</strong> · {row.status} · {row.passed}/{row.total} · {row.language} · {row.createdAt.toISOString().slice(0, 10)}</summary>
      <Link className="mt-3 inline-block underline" href={`/problems/${row.problem.slug}`}>Open problem</Link>
      <pre className="mt-3 max-h-96 overflow-auto rounded bg-secondary p-4 text-sm">{row.code}</pre>
    </details>)}
  </LearningShell>;
}
