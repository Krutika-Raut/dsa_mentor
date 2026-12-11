import { z } from 'zod';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { runOnPiston } from '@/lib/piston';
import { incrementRateLimit } from '@/lib/rateLimit';

const submission = z.object({
  code: z.string().trim().min(1).max(30000),
  language: z.enum(['javascript', 'python', 'java', 'cpp']),
  stdin: z.string().max(10000).optional(),
});

export async function judge(request: Request, slug: string, submit: boolean) {
  const userId = (await auth())?.user?.id;
  if (!userId) return Response.json({ error: 'Sign in to run code.' }, { status: 401 });

  const parsed = submission.safeParse(await request.json().catch(() => null));
  if (!parsed.success || (submit && parsed.data.stdin !== undefined)) {
    return Response.json({ error: 'Check the language, code length, and custom input.' }, { status: 400 });
  }

  const limit = await incrementRateLimit({ key: `judge:${userId}`, limit: 20, windowMs: 60_000 });
  if (!limit.allowed) return Response.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });

  const { code, language, stdin } = parsed.data;
  try {
    const problem = await prisma.problem.findFirst({
      where: { isPublished: true, OR: [{ slug }, { id: slug }] },
      select: {
        id: true,
        testCases: {
          where: submit ? undefined : { isHidden: false },
          orderBy: [{ isHidden: 'asc' }, { order: 'asc' }],
          select: { order: true, input: true, expected: true, isHidden: true },
        },
      },
    });
    if (!problem) return Response.json({ error: 'Problem not found.' }, { status: 404 });

    const cases = stdin === undefined
      ? problem.testCases
      : [{ order: 1, input: stdin, expected: null, isHidden: false }];
    if (!cases.length) return Response.json({ error: 'This problem has no test cases.' }, { status: 422 });

    const results = [];
    let executionError: string | null = null;
    for (const test of cases) {
      const run = await runOnPiston({ code, language, stdin: test.input });
      executionError ??= run.status;
      results.push({
        order: test.order,
        isHidden: test.isHidden,
        passed: test.expected === null ? null : !run.status && run.output === test.expected.trim(),
        output: test.isHidden ? undefined : run.output.slice(0, 8000),
        error: test.isHidden ? undefined : run.error?.slice(0, 8000),
        expected: test.isHidden ? undefined : test.expected,
        status: run.status,
      });
    }

    const passedCount = results.filter((result) => result.passed).length;
    const allPassed = stdin === undefined && passedCount === results.length;
    const status = executionError ?? (stdin !== undefined ? 'Finished' : allPassed ? 'Accepted' : 'Wrong Answer');

    if (submit) {
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        await tx.codeSubmission.create({
          data: { userId, problemId: problem.id, language, code, status, passed: passedCount, total: results.length },
        });
        const counters = {
          submitCount: 1,
          acceptedCount: allPassed ? 1 : 0,
          wrongAnswerCount: status === 'Wrong Answer' ? 1 : 0,
          runtimeErrorCount: executionError ? 1 : 0,
        };
        await tx.userProblemStats.upsert({
          where: { userId_problemId: { userId, problemId: problem.id } },
          create: { userId, problemId: problem.id, ...counters, firstAttemptAt: now, lastStatus: status, lastAt: now },
          update: {
            submitCount: { increment: counters.submitCount },
            acceptedCount: { increment: counters.acceptedCount },
            wrongAnswerCount: { increment: counters.wrongAnswerCount },
            runtimeErrorCount: { increment: counters.runtimeErrorCount },
            lastStatus: status,
            lastError: executionError,
            lastAt: now,
          },
        });
        if (allPassed) {
          await tx.userProblemStats.updateMany({
            where: { userId, problemId: problem.id, solvedAt: null },
            data: { solvedAt: now },
          });
        }
      });
    }

    return Response.json({ allPassed, passedCount, total: results.length, status, results, details: results });
  } catch (error) {
    console.error('Code evaluation failed', error);
    const message = process.env.PISTON_API_URL
      ? 'Code evaluation is temporarily unavailable. Check the runner and database configuration.'
      : 'Set PISTON_API_URL in the server environment to enable code execution.';
    return Response.json({ error: message }, { status: 503 });
  }
}
