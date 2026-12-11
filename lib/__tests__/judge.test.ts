import { judge } from '@/lib/judge';
import prisma from '@/lib/prisma';
import { runOnPiston } from '@/lib/piston';

jest.mock('@/lib/auth', () => ({ auth: async () => ({ user: { id: 'learner' } }) }));
jest.mock('@/lib/rateLimit', () => ({ incrementRateLimit: async () => ({ allowed: true }) }));
jest.mock('@/lib/piston', () => ({ runOnPiston: jest.fn() }));
jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: { problem: { findFirst: jest.fn() }, $transaction: jest.fn() },
}));

const publicCase = { order: 1, input: 'example', expected: 'ok', isHidden: false };
const hiddenCase = { order: 2, input: 'private input', expected: 'private output', isHidden: true };

function request(stdin?: string) {
  return new Request('http://localhost/test', {
    method: 'POST', body: JSON.stringify({ code: 'example program', language: 'java', stdin }),
  });
}

beforeEach(() => jest.clearAllMocks());

test('sample runs do not persist acceptance', async () => {
  jest.mocked(prisma.problem.findFirst).mockResolvedValue({ id: 'problem', testCases: [publicCase] } as never);
  jest.mocked(runOnPiston).mockResolvedValue({ output: 'ok', status: null } as never);
  const response = await judge(request(), 'problem', false);
  expect(await response.json()).toMatchObject({ passedCount: 1, total: 1 });
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('custom input runs once without adding a submission', async () => {
  jest.mocked(prisma.problem.findFirst).mockResolvedValue({ id: 'problem', testCases: [publicCase] } as never);
  jest.mocked(runOnPiston).mockResolvedValue({ output: 'custom output', status: null } as never);
  const response = await judge(request('custom input'), 'problem', false);
  expect(await response.json()).toMatchObject({ status: 'Finished', results: [{ output: 'custom output', passed: null }] });
  expect(runOnPiston).toHaveBeenCalledTimes(1);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test('a failing hidden test does not mark the problem solved or expose hidden output', async () => {
  const tx = {
    codeSubmission: { create: jest.fn() },
    userProblemStats: { upsert: jest.fn(), updateMany: jest.fn() },
  };
  jest.mocked(prisma.$transaction).mockImplementation((callback) => callback(tx as never));
  jest.mocked(prisma.problem.findFirst).mockResolvedValue({ id: 'problem', testCases: [publicCase, hiddenCase] } as never);
  jest.mocked(runOnPiston)
    .mockResolvedValueOnce({ output: 'ok', status: null } as never)
    .mockResolvedValueOnce({ output: 'private input', status: 'Runtime Error', error: 'private trace' } as never);
  const response = await judge(request(), 'problem', true);
  expect(await response.json()).toMatchObject({
    allPassed: false, passedCount: 1,
    results: [
      { output: 'ok' },
      { isHidden: true, status: 'Runtime Error', passed: false },
    ],
  });
  expect(tx.userProblemStats.updateMany).not.toHaveBeenCalled();
  expect(tx.codeSubmission.create).toHaveBeenCalledWith({ data: expect.objectContaining({ status: 'Runtime Error' }) });
});
