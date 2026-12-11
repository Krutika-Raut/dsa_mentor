'use client';

import Link from 'next/link';
import { useState } from 'react';

type Problem = {
  id: string;
  slug: string;
  title: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  topics: string[];
  solved: boolean;
};

export default function ProblemCatalog({ problems }: { problems: Problem[] }) {
  const [query, setQuery] = useState('');
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const topics = [...new Set(problems.flatMap((problem) => problem.topics))].sort();
  const term = query.trim().toLowerCase();
  const results = problems.filter((problem) =>
    (!difficulty || problem.difficulty === difficulty)
    && (!topic || problem.topics.includes(topic))
    && (!term || [problem.title, ...problem.topics].some((label) => label.toLowerCase().includes(term))),
  );
  return <>
    <div className="grid gap-3 rounded-xl border p-4 sm:grid-cols-3">
      <label className="grid gap-1 text-sm">Search<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Problem title or topic" className="rounded border bg-background p-2" /></label>
      <label className="grid gap-1 text-sm">Difficulty<select value={difficulty} onChange={(event) => setDifficulty(event.target.value)} className="rounded border bg-background p-2"><option value="">Any difficulty</option><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label>
      <label className="grid gap-1 text-sm">Topic<select value={topic} onChange={(event) => setTopic(event.target.value)} className="rounded border bg-background p-2"><option value="">Any topic</option>{topics.map((name) => <option key={name}>{name}</option>)}</select></label>
    </div>
    <p className="text-sm text-muted-foreground" aria-live="polite">{results.length} {results.length === 1 ? 'problem' : 'problems'}</p>
    <ul className="divide-y rounded-xl border">
      {results.map((problem) => <li key={problem.id}><Link href={`/problems/${problem.slug}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-secondary">
        <div><strong>{problem.title}</strong><p className="text-sm text-muted-foreground">{problem.topics.join(', ')}</p></div>
        <div className="flex items-center gap-3 text-sm">{problem.solved && <span>Solved</span>}<span className="rounded bg-secondary px-2 py-1 capitalize">{problem.difficulty.toLowerCase()}</span></div>
      </Link></li>)}
    </ul>
    {!results.length && <p>{problems.length ? 'No matching problems. Try another search or filter.' : 'No published problems. Run the seed to add practice problems.'}</p>}
  </>;
}
