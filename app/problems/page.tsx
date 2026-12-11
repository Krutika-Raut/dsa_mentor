import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import LearningShell from '@/components/LearningShell';
import ProblemCatalog from './catalog';

export default async function ProblemsPage() {
  const userId = (await auth())?.user?.id;
  const [problems, progress] = await Promise.all([
    prisma.problem.findMany({
      where: { isPublished: true }, orderBy: [{ difficulty: 'asc' }, { title: 'asc' }],
      select: { id: true, slug: true, title: true, difficulty: true, patterns: { select: { pattern: { select: { name: true } } } } },
    }),
    userId ? prisma.userProblemStats.findMany({
      where: { userId, solvedAt: { not: null } }, select: { problemId: true },
    }) : [],
  ]);
  const solved = new Set(progress.map((row) => row.problemId));
  return <LearningShell title="Problem library">
    <ProblemCatalog problems={problems.map(({ patterns, ...problem }) => ({
      ...problem, solved: solved.has(problem.id), topics: patterns.map(({ pattern }) => pattern.name),
    }))} />
  </LearningShell>;
}
