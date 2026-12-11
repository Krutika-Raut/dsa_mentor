import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import LearningShell from '@/components/LearningShell';
import InterviewWorkspace from './workspace';

export default async function Interview() {
  if (!(await auth())?.user?.id) redirect('/auth/login?callbackUrl=/interview');
  const topics = await prisma.pattern.findMany({
    where: { problems: { some: { problem: { isPublished: true } } } },
    select: { name: true }, orderBy: { name: 'asc' },
  });
  return <LearningShell title="Mock interview"><InterviewWorkspace topics={topics.map(({ name }) => name)} /></LearningShell>;
}
