// Shared piston execution utility.

export const LANGUAGE_CONFIG: Record<string, { language: string; preferredVersion?: string }> = {
  // NOTE: versions differ per Piston deployment; we treat these as preferences.
  javascript: { language: 'javascript', preferredVersion: '18.15.0' },
  python: { language: 'python', preferredVersion: '3.10.0' },
  java: { language: 'java', preferredVersion: '15.0.2' },
  cpp: { language: 'c++', preferredVersion: '10.2.0' },
};

type PistonExecuteResponse = {
  compile?: { stdout: string; stderr: string; code: number | null; signal: string | null };
  run: {
    stdout: string;
    stderr: string;
    code: number;
    signal: string | null;
    output?: string;
  };
};

type PistonRuntime = {
  language: string;
  version: string;
  aliases?: string[];
};

const runtimeCache = new Map<string, PistonRuntime[]>();

function semverKey(v: string) {
  // best-effort semver sorting (major.minor.patch...)
  return v
    .split(/[^0-9]+/g)
    .filter(Boolean)
    .map((x) => Number(x))
    .concat([0, 0, 0, 0])
    .slice(0, 4);
}

function compareSemverDesc(a: string, b: string) {
  const ak = semverKey(a);
  const bk = semverKey(b);
  for (let i = 0; i < Math.max(ak.length, bk.length); i++) {
    const d = (bk[i] ?? 0) - (ak[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

async function getRuntimes(apiUrl: string): Promise<PistonRuntime[]> {
  const headers = pistonHeaders();
  if (runtimeCache.has(apiUrl)) return runtimeCache.get(apiUrl)!;
  try {
    const res = await fetchWithTimeout(`${apiUrl}/runtimes`, {
      headers,
      timeoutMs: 10_000,
    });
    if (!res.ok) {
      return [];
    }
    const data = (await res.json()) as PistonRuntime[];
    runtimeCache.set(apiUrl, Array.isArray(data) ? data : []);
    return runtimeCache.get(apiUrl)!;
  } catch {
    // If runtime discovery fails (network/TLS/etc), fall back to configured versions.
    return [];
  }
}

async function resolveRuntime(apiUrl: string, languageKey: keyof typeof LANGUAGE_CONFIG) {
  const cfg = LANGUAGE_CONFIG[languageKey];
  const runtimes = await getRuntimes(apiUrl);

  const candidates = runtimes.filter((r) => {
    const aliases = r.aliases ?? [];
    return r.language === cfg.language || aliases.includes(cfg.language);
  });

  if (candidates.length === 0) {
    // Fallback: use preferred version if provided.
    return { language: cfg.language, version: cfg.preferredVersion ?? '' };
  }

  // Prefer configured version if it exists.
  if (cfg.preferredVersion) {
    const exact = candidates.find((c) => c.version === cfg.preferredVersion);
    if (exact) return { language: exact.language, version: exact.version };
  }

  // Otherwise pick the latest version.
  const sorted = [...candidates].sort((a, b) => compareSemverDesc(a.version, b.version));
  return { language: sorted[0]!.language, version: sorted[0]!.version };
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit & { timeoutMs?: number } = {}) {
  const { timeoutMs = 20_000, ...rest } = init;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    return await fetch(input, { ...rest, signal: ac.signal });
  } finally {
    clearTimeout(t);
  }
}

export async function runOnPiston({
  code,
  language,
  stdin,
}: {
  code: string;
  language: keyof typeof LANGUAGE_CONFIG;
  stdin: string;
}) {
  const langConfig = LANGUAGE_CONFIG[language];
  if (!langConfig) throw new Error(`Language ${language} not supported`);

  const tryUrls = [process.env.PISTON_API_URL, process.env.PISTON_API_URL_FALLBACK]
    .filter((url): url is string => Boolean(url))
    .map((url) => url.replace(/\/+$/, ''));
  if (!tryUrls.length) throw new Error('Set PISTON_API_URL to enable code execution.');

  let lastErr: Error | null = null;
  for (const apiUrl of tryUrls) {
    try {
      const runtime = await resolveRuntime(apiUrl, language);
      const res = await fetchWithTimeout(`${apiUrl}/execute`, {
        method: 'POST',
        headers: pistonHeaders(),
        body: JSON.stringify({
          language: runtime.language,
          version: runtime.version,
          files: [{ name: fileName(language), content: code }],
          stdin,
          compile_timeout: 10000,
          run_timeout: 3000,
        }),
        timeoutMs: 25_000,
      });

      if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Piston error: ${res.status} ${text ? `- ${text.slice(0, 300)}` : ''}`.trim());
      }

      const data = (await res.json()) as PistonExecuteResponse;
      const compileFailed = Boolean(data.compile && (data.compile.code !== 0 || data.compile.signal));
      if (!compileFailed && !data.run) throw new Error('Runner returned an invalid response.');
      const status = compileFailed ? 'Compilation Error'
        : data.run.code !== 0 || data.run.signal ? 'Runtime Error' : null;
      const stage = compileFailed ? data.compile : data.run;
      return { output: (stage?.stdout ?? '').trim(), error: stage?.stderr?.trim(), status, raw: data };
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error('Unknown piston error');
    }
  }

  throw lastErr ?? new Error('Piston error');
}

function pistonHeaders(): Record<string, string> {
  const token = process.env.PISTON_API_TOKEN;
  return token
    ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
    : { 'Content-Type': 'application/json' };
}

function fileName(language: keyof typeof LANGUAGE_CONFIG) {
  if (language === 'python') return 'main.py';
  if (language === 'java') return 'Main.java';
  if (language === 'cpp') return 'main.cpp';
  return 'main.js';
}
