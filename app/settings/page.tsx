'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import LearningShell from '@/components/LearningShell';

const providers = ['server', 'groq', 'openai', 'google', 'openrouter', 'ollama'] as const;
const labels = { server: 'Server default', groq: 'Groq', openai: 'OpenAI', google: 'Google Gemini', openrouter: 'OpenRouter', ollama: 'Ollama' };
type Provider = typeof providers[number];

export default function SettingsPage() {
  const router = useRouter();
  const { status } = useSession();
  const [provider, setProvider] = useState<Provider>('server');
  const [model, setModel] = useState('');
  const [key, setKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/auth/login?callbackUrl=/settings');
    if (status !== 'authenticated') return;
    fetch('/api/settings/ai').then(async (response) => {
      if (!response.ok) throw new Error('Could not load your AI settings.');
      const data = await response.json();
      setProvider(providers.includes(data.apiProvider) ? data.apiProvider : 'server');
      setModel(data.ollamaModel ?? '');
    }).catch((error: Error) => setLoadError(error.message)).finally(() => setLoading(false));
  }, [router, status]);

  async function save(event: FormEvent) {
    event.preventDefault();
    const keyRequired = provider !== 'server' && provider !== 'ollama';
    setSaving(true);
    try {
      const response = await fetch('/api/settings/ai', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiProvider: provider,
          ...(provider === 'ollama' && { ollamaModel: model.trim() }),
          ...(keyRequired && key.trim() && { [`${provider}ApiKey`]: key.trim() }),
        }),
      });
      if (!response.ok) throw new Error('Could not save AI settings.');
      setKey('');
      toast.success('Settings saved.');
    } catch {
      toast.error('Could not save AI settings.');
    } finally {
      setSaving(false);
    }
  }

  return <LearningShell title="AI settings">
    {loading ? <div className="h-40 animate-pulse rounded-xl bg-secondary" role="status" aria-label="Loading settings" /> : loadError ? <p role="alert">{loadError}</p> :
      <form className="grid max-w-lg gap-5 rounded-xl border p-5" onSubmit={save}>
        <label className="grid gap-2 text-sm">Provider
          <select className="rounded border bg-background p-2" value={provider} onChange={(event) => { setProvider(event.target.value as Provider); setKey(''); }}>
            {providers.map((name) => <option key={name} value={name}>{labels[name]}</option>)}
          </select>
        </label>
        {provider === 'ollama' && <label className="grid gap-2 text-sm">Model name
          <input className="rounded border bg-background p-2" value={model} onChange={(event) => setModel(event.target.value)} placeholder="Name of your installed Ollama model" maxLength={120} required />
          <span className="text-muted-foreground">Set OLLAMA_BASE_URL in the server environment before using Ollama.</span>
        </label>}
        {provider !== 'server' && provider !== 'ollama' && <label className="grid gap-2 text-sm">API key
          <input className="rounded border bg-background p-2" type="password" autoComplete="off" value={key} onChange={(event) => setKey(event.target.value)} />
          <span className="text-muted-foreground">Leave blank to keep a previously saved key.</span>
        </label>}
        <Button className="justify-self-start" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</Button>
      </form>}
  </LearningShell>;
}
