import Link from 'next/link';
import { ArrowRight, BookOpen, Code2, MessageSquare } from 'lucide-react';
import Navbar from '@/components/Navbar';
import { Button } from '@/components/ui/button';

const steps = [
  { title: 'Pick a problem', text: 'Practice by topic and difficulty. Open a hint when you need a starting point.', icon: BookOpen },
  { title: 'Test your ideas', text: 'Write Java, Python, C++, or JavaScript and check your solution against examples and hidden tests.', icon: Code2 },
  { title: 'Review your reasoning', text: 'Ask the mentor for a dry run or code review, or practice explaining your approach in a timed interview.', icon: MessageSquare },
];

export default function Home() {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-6xl px-5 py-12 sm:py-20">
        <section className="rounded-3xl border bg-secondary p-8 sm:p-14">
          <h1 className="max-w-2xl text-5xl leading-tight sm:text-7xl">Practice DSA with an AI mentor</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">Work through coding problems, get step-by-step guidance, and track the patterns you’ve learned.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild><Link href="/problems">Browse problems <ArrowRight size={16} /></Link></Button>
            <Button size="lg" variant="outline" asChild><Link href="/auth/register">Create an account</Link></Button>
          </div>
        </section>
        <section aria-label="Practice tools" className="mt-5 grid gap-4 md:grid-cols-3">
          {steps.map(({ title, text, icon: Icon }) => <article key={title} className="rounded-2xl border p-6">
            <Icon className="mb-5" size={22} />
            <h2 className="mb-2 text-2xl">{title}</h2>
            <p className="text-muted-foreground">{text}</p>
          </article>)}
        </section>
        <div className="mt-8 flex flex-wrap gap-5 text-sm">
          <Link className="underline" href="/roadmap">Learning roadmap</Link>
          <Link className="underline" href="/community">Community</Link>
        </div>
      </main>
    </>
  );
}
