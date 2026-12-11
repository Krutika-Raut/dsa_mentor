import { judge } from '@/lib/judge';

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return judge(request, (await params).slug, false);
}
