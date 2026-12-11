import Link from 'next/link';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import LearningShell from '@/components/LearningShell';

const levels = { EASY: 'Beginner', MEDIUM: 'Intermediate', HARD: 'Advanced' } as const;

export default async function Roadmap() {
  const userId = (await auth())?.user?.id;
  const [problems, progress] = await Promise.all([
    prisma.problem.findMany({
      where: { isPublished: true },
      orderBy: [{ orderInPattern: 'asc' }, { title: 'asc' }],
      select: {
        id: true, slug: true, title: true, difficulty: true,
        patterns: {
          select: {
            pattern: {
              select: {
                name: true,
                PatternPrerequisite_PatternPrerequisite_patternIdToPattern: {
                  select: { Pattern_PatternPrerequisite_prerequisiteIdToPattern: { select: { name: true } } },
                },
              },
            },
          },
        },
      },
    }),
    userId ? prisma.userProblemStats.findMany({
      where: { userId }, select: { problemId: true, solvedAt: true, submitCount: true },
    }) : [],
  ]);
  const roadmap = problems.map((problem) => ({
    ...problem,
    prerequisites: [...new Set(problem.patterns.flatMap(({ pattern }) =>
      pattern.PatternPrerequisite_PatternPrerequisite_patternIdToPattern.map(
        (link) => link.Pattern_PatternPrerequisite_prerequisiteIdToPattern.name,
      ),
    ))],
  }));
  const solved = new Set(progress.filter((row) => row.solvedAt).map((row) => row.problemId));
  const review = new Set(progress.filter((row) => !row.solvedAt && row.submitCount >= 3).map((row) => row.problemId));
  return <LearningShell title="Learning roadmap">
    <p>Start with beginner problems, then build on those patterns with intermediate and advanced practice.</p>
    {Object.entries(levels).map(([difficulty, label]) => {
      const stage = roadmap.filter((problem) => problem.difficulty === difficulty);
      return <section key={difficulty} className="rounded-xl border p-5">
        <h2 className="text-2xl">{label}</h2>
        <p className="my-2 text-sm text-muted-foreground">{stage.filter((problem) => solved.has(problem.id)).length} of {stage.length} solved</p>
        <ul className="divide-y">
          {stage.map((problem) => <li key={problem.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><Link className="underline" href={`/problems/${problem.slug}`}>{problem.title}</Link><p className="text-sm text-muted-foreground">{problem.patterns.map(({ pattern }) => pattern.name).join(', ')}</p>{problem.prerequisites.length > 0 && <p className="text-sm text-muted-foreground">Prerequisites · {problem.prerequisites.join(', ')}</p>}</div>{solved.has(problem.id) ? <span>Solved</span> : review.has(problem.id) ? <span>Review recommended</span> : null}</li>)}
        </ul>
        {!stage.length && <p>No published problems at this level yet.</p>}
      </section>;
    })}
  </LearningShell>;
}
