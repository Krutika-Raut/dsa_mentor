'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Markdown } from '@/components/Markdown';

type Session = {
  id: string;
  deadline: string;
  problem: { title: string; statementMd: string; constraintsMd: string | null };
  turns: { role: 'user' | 'assistant'; content: string }[];
  feedback: Record<string, string> | null;
};

export default function InterviewWorkspace({ topics }: { topics: string[] }) {
  const [history, setHistory] = useState<Session[]>([]);
  const [active, setActive] = useState<Session>();
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [now, setNow] = useState(0);

  useEffect(() => {
    fetch('/api/interviews').then(async (response) => {
      if (!response.ok) throw new Error('Could not load interview history.');
      setHistory(await response.json());
    }).catch((failure: Error) => setError(failure.message));
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function update(body: Record<string, unknown>) {
    setPending(true);
    setError('');
    try {
      const response = await fetch('/api/interviews', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setNow(Date.now());
      setActive(result);
      setHistory((rows) => [result, ...rows.filter((row) => row.id !== result.id)]);
      setAnswer('');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Interview request failed.');
    } finally {
      setPending(false);
    }
  }

  function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    void update({ action: 'start', topic: fields.get('topic'), difficulty: fields.get('difficulty'), minutes: Number(fields.get('minutes')) });
  }

  const seconds = active ? Math.max(0, Math.ceil((Date.parse(active.deadline) - (now || Date.now())) / 1000)) : 0;
  return <div className="space-y-5">
    <form className="flex flex-wrap items-end gap-4 rounded-xl border p-4" onSubmit={start}>
      <label className="grid gap-1 text-sm">Topic<select name="topic" className="rounded border bg-background p-2"><option value="">Any topic</option>{topics.map((topic) => <option key={topic}>{topic}</option>)}</select></label>
      <label className="grid gap-1 text-sm">Difficulty<select name="difficulty" className="rounded border bg-background p-2"><option value="EASY">Easy</option><option value="MEDIUM">Medium</option><option value="HARD">Hard</option></select></label>
      <label className="grid gap-1 text-sm">Time (minutes)<input className="w-24 rounded border bg-background p-2" type="number" name="minutes" min={5} max={90} defaultValue={30} required /></label>
      <Button disabled={pending}>Start interview</Button>
    </form>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {active && <section className="space-y-4 rounded-xl border p-5">
      <div className="flex items-center justify-between gap-3"><h2 className="text-2xl">{active.problem.title}</h2>{!active.feedback && <time>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</time>}</div>
      <Markdown md={active.problem.statementMd} />
      {active.problem.constraintsMd && <Markdown md={active.problem.constraintsMd} />}
      {active.turns.map((turn, index) => <article key={index} className="rounded bg-secondary p-3"><strong>{turn.role === 'assistant' ? 'Interviewer' : 'You'}</strong><Markdown md={turn.content} /></article>)}
      {active.feedback ? <div><h3 className="mb-2 text-xl">AI feedback</h3>
        {Object.entries({ correctness: 'Correctness', optimization: 'Optimization', problemSolving: 'Problem solving', communication: 'Communication' }).map(([key, label]) => <p className="mb-2" key={key}><strong>{label}</strong> {active.feedback?.[key]}</p>)}
      </div> : <>
        <textarea aria-label="Approach or code" placeholder="Explain your approach or include your code…" className="min-h-36 w-full rounded-lg border p-3 font-mono" maxLength={30000} value={answer} onChange={(event) => setAnswer(event.target.value)} disabled={!seconds || pending} />
        <div className="flex flex-wrap gap-2"><Button disabled={!seconds || !answer.trim() || pending} onClick={() => update({ action: 'reply', id: active.id, answer })}>Send answer</Button><Button variant="outline" disabled={pending || (!answer.trim() && !active.turns.some((turn) => turn.role === 'user'))} onClick={() => update({ action: 'finish', id: active.id, answer })}>Get feedback</Button></div>
      </>}
    </section>}
    <section className="rounded-xl border p-4"><h2 className="mb-3 text-xl">Past interviews</h2>
      {history.length ? history.map((session) => <button type="button" disabled={pending} key={session.id} className="block w-full rounded px-2 py-2 text-left hover:bg-secondary" onClick={() => { setNow(Date.now()); setActive(session); setAnswer(''); }}>{session.problem.title} · {session.feedback ? 'Feedback ready' : 'In progress'}</button>) : <p>No interviews yet.</p>}
    </section>
  </div>;
}
