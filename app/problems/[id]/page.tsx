'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Play, Send, ChevronDown, Check } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSession } from 'next-auth/react';
import type { MentorMode } from '@/lib/mentorModes';
import Editor from '@monaco-editor/react';
import { Markdown } from '@/components/Markdown';
import { BottomSheetChat } from '@/components/BottomSheetChat';
import { VisualizationRenderer } from '@/components/VisualizationRenderer';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

type Problem = {
  id: string;
  title: string;
  slug: string;
  difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  statementMd: string;
  constraintsMd: string | null;
  solutionMd?: string | null;
  hints: string[];
  starterCode?: Partial<Record<SupportedLanguage, string>>;
  testCases?: TestCase[];
};

type TestCase = {
  id: string;
  order: number;
  input: string;
  expected: string;
  isSample: boolean;
};

type SupportedLanguage = 'javascript' | 'python' | 'java' | 'cpp';

const LANGUAGE_CONFIG: Record<SupportedLanguage, { label: string; ext: string; monacoLang: string }> = {
  javascript: { label: 'JavaScript', ext: 'js', monacoLang: 'javascript' },
  python: { label: 'Python', ext: 'py', monacoLang: 'python' },
  java: { label: 'Java', ext: 'java', monacoLang: 'java' },
  cpp: { label: 'C++', ext: 'cpp', monacoLang: 'cpp' },
};

const starter: Record<SupportedLanguage, string> = {
  javascript: "const input = require('node:fs').readFileSync(0, 'utf8');\n// Write your solution and print the result.\n",
  python: "import sys\n\ninput_text = sys.stdin.read()\n# Write your solution and print the result.\n",
  java: "import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner input = new Scanner(System.in);\n        // Write your solution and print the result.\n    }\n}\n",
  cpp: "#include <iostream>\n\nint main() {\n    // Read from std::cin and print to std::cout.\n}\n",
};

type TestResult = {
  order: number;
  isHidden: boolean;
  passed: boolean | null;
  output?: string;
  expected?: string;
  error?: string;
  status: string | null;
};

export default function ProblemDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: problemId } = React.use(params);
  const { resolvedTheme } = useTheme();
  const { data: session } = useSession();
  const [dbProblem, setDbProblem] = useState<Problem | null>(null);
  const [mode, setMode] = useState<MentorMode>('Hint');
  const [mentorInput, setMentorInput] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [isMentorLoading, setIsMentorLoading] = useState(false);
  const [activeLeftTab, setActiveLeftTab] = useState<'problem' | 'ai'>('problem');
  const [activeRightTab, setActiveRightTab] = useState<'editor' | 'testcases' | 'output'>('editor');
  const [language, setLanguage] = useState<SupportedLanguage>('java');
  const [code, setCode] = useState(starter.java);
  const [custom, setCustom] = useState(false);
  const [stdin, setStdin] = useState('');
  const [loadError, setLoadError] = useState('');
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [output, setOutput] = useState<string>('');
  const [showLangDropdown, setShowLangDropdown] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [currentVisualization, setCurrentVisualization] = useState<{type: string; data: unknown} | null>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/problems/${problemId}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(res.status === 404 ? 'Problem not found.' : 'Could not load this problem.');
        return res.json();
      })
      .then(({ problem }) => {
        setDbProblem(problem);
        setCode(problem.starterCode?.java || starter.java);
      })
      .catch((error) => setLoadError(error.message));
  }, [problemId]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('mentor') === '1') setIsChatOpen(true);
  }, []);

  useEffect(() => {
    if (session?.user?.id && dbProblem?.id) {
      fetch(`/api/mentor/history?problemId=${dbProblem.id}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.ok && data.history) {
            setMessages(data.history);
          }
        })
        .catch((err) => console.error('Failed to fetch mentor history:', err));
    }
  }, [dbProblem?.id, session?.user?.id]);

  const evaluate = async (submit: boolean) => {
    if (!dbProblem || !code.trim() || isRunning || isSubmitting) return;
    const setPending = submit ? setIsSubmitting : setIsRunning;
    setPending(true);
    setActiveRightTab('output');
    setTestResults([]);
    setOutput(submit ? 'Checking all test cases…' : 'Running code…');
    try {
      const response = await fetch(`/api/problems/${dbProblem.slug}/${submit ? 'submit' : 'run'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language, ...(!submit && custom ? { stdin } : {}) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Code evaluation failed.');
      setTestResults(result.results);
      setOutput(!submit && custom ? result.status : `${result.status} · ${result.passedCount}/${result.total} tests passed`);
    } catch (error) {
      setOutput(error instanceof Error ? error.message : 'Code evaluation failed.');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="flex h-screen bg-background text-foreground font-sans overflow-hidden">
      <Sidebar />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Navbar />

        <main className="flex-1 flex flex-col overflow-y-auto p-3 gap-4 lg:flex-row lg:overflow-hidden">
          
          {/* Left Panel: Description */}
          <Card className="w-full shrink-0 lg:w-[40%] lg:resize-x lg:min-w-72 lg:max-w-[55%] flex flex-col border-border/60 bg-card overflow-hidden rounded-3xl shadow-sm">
            <div className="flex items-center gap-6 px-8 pt-6 border-b border-border/50">
               {(['problem', 'ai'] as const).map((tab) => (
                 <button 
                  key={tab}
                  onClick={() => setActiveLeftTab(tab)}
                  className={`pb-4 text-xs font-bold uppercase tracking-widest transition-all relative ${
                    activeLeftTab === tab ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  }`}
                 >
                   {tab === 'problem' ? 'Description' : 'Mentor history'}
                   {activeLeftTab === tab && <div className="absolute bottom-[-1px] left-0 w-full h-[2px] bg-primary rounded-full shadow-[0_0_8px_rgba(217,119,87,0.4)]" />}
                 </button>
               ))}
            </div>

            <div className="flex-1 overflow-y-auto px-10 py-10 selection:bg-primary/10 custom-scrollbar">
              {activeLeftTab === 'problem' ? (
                <div className="space-y-10 animate-in fade-in duration-500">
                  <div className="space-y-4">
                    <h1 className="text-4xl font-serif font-semibold tracking-tight leading-tight">
                      {dbProblem?.title || loadError || 'Loading problem…'}
                    </h1>
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary" className="bg-secondary/50 text-[10px] font-bold">{dbProblem?.difficulty}</Badge>
                    </div>
                  </div>

                  <div className="text-lg text-foreground font-serif leading-relaxed">
                    {dbProblem ? <Markdown md={dbProblem.statementMd} /> : <p className="italic text-muted-foreground"></p>}
                  </div>

                  {dbProblem?.constraintsMd && (
                    <div className="space-y-6 pt-10 border-t border-border/50">
                      <span className="text-[10px] font-bold tracking-[0.3em] text-muted-foreground uppercase">Constraints</span>
                      <div className="bg-secondary/40 p-6 rounded-2xl border border-border/40 font-mono text-sm text-foreground">
                        <Markdown md={dbProblem.constraintsMd} />
                      </div>
                    </div>
                  )}

                  {dbProblem?.hints.map((hint, index) => (
                    <details key={index} className="rounded-lg border p-3">
                      <summary className="cursor-pointer">Hint {index + 1}</summary>
                      <Markdown md={hint} />
                    </details>
                  ))}
                  {dbProblem?.solutionMd && <details className="rounded-lg border p-3">
                    <summary className="cursor-pointer">Reveal solution explanation</summary>
                    <Markdown md={dbProblem.solutionMd} />
                  </details>}
                  {currentVisualization && (
                    <div className="space-y-6 pt-10 border-t border-border/50">
                      <span className="text-[10px] font-bold tracking-[0.3em] text-primary uppercase">Neural Projection</span>
                      <VisualizationRenderer type={currentVisualization.type} data={currentVisualization.data} />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-8 animate-in fade-in duration-500">
                  <div className="flex items-center gap-3">
                    <Sparkles size={18} className="text-primary" />
                    <span className="text-[10px] font-bold tracking-[0.3em] text-primary uppercase">AI Mentor Feedback</span>
                  </div>
                  {!messages.length && <p className="text-muted-foreground">Ask for a hint or share your approach to begin.</p>}
                  {messages.length > 0 && (
                    <div className="space-y-6">
                      {messages.slice(-3).map((msg, i) => (
                        <div key={i} className={`p-6 rounded-2xl border ${msg.role === 'user' ? 'bg-secondary/20 border-border/40' : 'bg-card border-border shadow-sm'}`}>
                          <span className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground mb-3 block">{msg.role === 'user' ? 'You' : 'Mentor'}</span>
                          <div className="font-serif leading-relaxed text-foreground"><Markdown md={msg.content} /></div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-border/50 bg-secondary/20 flex justify-between items-center">
              <Button onClick={() => setIsChatOpen(true)} size="sm" className="rounded-full px-6 gap-2 shadow-lg shadow-primary/20">
                <Sparkles size={14} />
                Ask mentor
              </Button>
            </div>
          </Card>

          {/* Right Panel: Workspace */}
          <div className="flex-1 min-w-0 flex flex-col gap-4 lg:overflow-hidden">
            {/* Top Editor Card */}
            <Card className="flex-1 flex flex-col border-border/60 bg-card overflow-hidden rounded-3xl shadow-sm">
              <div className="border-b border-border/50 flex flex-wrap items-center justify-between gap-2 p-3 bg-secondary/30">
                <div className="flex items-center gap-4">
                  <div className="relative" ref={langDropdownRef}>
                    <button onClick={() => setShowLangDropdown(!showLangDropdown)} className="flex items-center gap-2 px-4 py-2 bg-background border border-border/60 rounded-xl text-xs font-bold text-foreground hover:border-primary transition-all">
                      {LANGUAGE_CONFIG[language].label}
                      <ChevronDown size={14} className={`transition-transform ${showLangDropdown ? 'rotate-180' : ''}`} />
                    </button>
                    {showLangDropdown && (
                      <Card className="absolute top-full left-0 mt-2 w-48 z-50 p-1 border-border shadow-xl rounded-xl">
                        {(Object.keys(LANGUAGE_CONFIG) as SupportedLanguage[]).map(lang => (
                          <button key={lang} onClick={() => { setLanguage(lang); setCode(dbProblem?.starterCode?.[lang] || starter[lang]); setShowLangDropdown(false); }} className={`w-full px-4 py-2.5 text-left text-xs font-medium rounded-lg hover:bg-secondary transition-colors ${language === lang ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}>
                            {LANGUAGE_CONFIG[lang].label}
                          </button>
                        ))}
                      </Card>
                    )}
                  </div>
                  <div className="h-4 w-px bg-border/50" />
                  <span className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">workspace.{LANGUAGE_CONFIG[language].ext}</span>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button variant="ghost" onClick={() => setCode(dbProblem?.starterCode?.[language] || starter[language])}>Reset</Button>
                  <Button onClick={() => evaluate(false)} disabled={isRunning || isSubmitting || !dbProblem} variant="outline" className="rounded-xl px-6 h-9 font-bold text-xs gap-2">
                    {isRunning ? <div className="w-3 h-3 border-2 border-primary border-t-transparent animate-spin rounded-full" /> : <Play size={14} />}
                    Run
                  </Button>
                  <Button onClick={() => evaluate(true)} disabled={isRunning || isSubmitting || !dbProblem} className="rounded-xl px-8 h-9 font-bold text-xs gap-2">
                    {isSubmitting ? <div className="w-3 h-3 border-2 border-background border-t-transparent animate-spin rounded-full" /> : <Send size={14} />}
                    Submit
                  </Button>
                </div>
              </div>

              <div className="min-h-72 flex-1 overflow-hidden relative">
                 <Editor
                    height="100%"
                    language={LANGUAGE_CONFIG[language].monacoLang}
                    theme={resolvedTheme === 'dark' ? 'vs-dark' : 'vs-light'}
                    value={code}
                    onChange={val => setCode(val || '')}
                    options={{
                      fontSize: 14,
                      fontFamily: 'var(--font-mono)',
                      minimap: { enabled: false },
                      padding: { top: 20 },
                      lineHeight: 24,
                      renderLineHighlight: 'all',
                      cursorStyle: 'block',
                      smoothScrolling: true,
                    }}
                 />
              </div>
            </Card>

            {/* Bottom Output Card */}
            <Card className="min-h-52 lg:h-[34%] border-border/60 bg-card flex flex-col rounded-3xl shadow-sm overflow-hidden">
               <div className="flex items-center gap-8 px-8 pt-4 border-b border-border/50">
                 {(['testcases', 'output'] as const).map(tab => (
                   <button 
                    key={tab}
                    onClick={() => setActiveRightTab(tab)}
                    className={`pb-3 text-[10px] font-bold uppercase tracking-[0.2em] transition-all relative ${
                      activeRightTab === tab ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                    }`}
                   >
                     {tab === 'testcases' ? 'Test cases' : 'Output'}
                     {activeRightTab === tab && <div className="absolute bottom-[-1px] left-0 w-full h-[2px] bg-primary rounded-full shadow-[0_0_8px_rgba(217,119,87,0.4)]" />}
                   </button>
                 ))}
               </div>

               <div className="flex-1 overflow-y-auto p-8 font-mono text-sm custom-scrollbar">
                  {activeRightTab === 'testcases' ? (
                    <div className="space-y-4">
                      <label className="flex gap-2"><input type="checkbox" checked={custom} onChange={(event) => setCustom(event.target.checked)} /> Use custom input for Run</label>
                      {custom && <textarea aria-label="Custom standard input" className="w-full rounded border p-2" value={stdin} onChange={(event) => setStdin(event.target.value)} />}
                      {dbProblem?.testCases?.filter(tc => tc.isSample).map((tc, i) => (
                        <div key={i} className="p-4 rounded-2xl bg-secondary/30 border border-border/40 space-y-3">
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Case {i + 1}</span>
                            {testResults.find(r => r.order === tc.order && !r.isHidden)?.passed && <Check size={14} className="text-emerald-500" />}
                          </div>
                          <div className="grid grid-cols-2 gap-4">
                            <div><span className="text-[9px] text-muted-foreground uppercase mb-1 block">Input</span><pre className="text-xs p-2 bg-background rounded-lg border border-border/40 text-foreground">{tc.input}</pre></div>
                            <div><span className="text-[9px] text-muted-foreground uppercase mb-1 block">Expected</span><pre className="text-xs p-2 bg-background rounded-lg border border-border/40 text-foreground">{tc.expected}</pre></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-6">
                      <pre className="text-foreground leading-relaxed whitespace-pre-wrap">{output || 'Run code to see the results.'}</pre>
                      {testResults.length > 0 && (
                        <div className="space-y-px rounded-2xl border border-border overflow-hidden">
                          {testResults.map((r, i) => (
                            <div key={i} className="p-4 bg-background flex items-center justify-between border-b border-border/40 last:border-0 hover:bg-secondary/20 transition-colors">
                               <div className="flex items-center gap-4">
                                  <div className={`w-2 h-2 rounded-full ${r.passed ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]'}`} />
                                  <span className="text-[10px] font-bold uppercase tracking-widest">{r.isHidden ? 'Hidden test' : 'Test'} {i + 1}</span>
                               </div>
                               <span className={`text-[10px] font-bold uppercase tracking-widest ${r.passed ? 'text-emerald-600' : 'text-rose-600'}`}>{r.status || (r.passed === null ? 'Finished' : r.passed ? 'Passed' : 'Failed')}</span>
                               {!r.isHidden && <pre className="whitespace-pre-wrap break-all">{r.error || r.output}</pre>}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
               </div>
            </Card>
          </div>

        </main>
      </div>

      <BottomSheetChat
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
        messages={messages}
        input={mentorInput}
        onInputChange={setMentorInput}
        mode={mode}
        onModeChange={setMode}
        onSend={async () => {
          if (!mentorInput.trim() || !dbProblem || isMentorLoading) return;
          const newMsgs = [...messages, { role: 'user' as const, content: mentorInput }];
          setMessages(newMsgs); setMentorInput(''); setIsMentorLoading(true);
          try {
            const res = await fetch('/api/mentor', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ problemId: dbProblem.id, language, mode, userMessage: mentorInput, history: messages.slice(-16), userCode: code, problemTitle: dbProblem?.title, problemStatementMd: dbProblem?.statementMd }),
            });
            const data = await res.json();
            if (!res.ok || !data.message) throw new Error(data.error || 'Mentor unavailable.');
            setMessages([...newMsgs, { role: 'assistant' as const, content: data.message }]);
            if (data.visualization) setCurrentVisualization(data.visualization);
          } catch (err) {
            setMessages([...newMsgs, { role: 'assistant' as const, content: err instanceof Error ? err.message : 'Mentor unavailable.' }]);
          } finally { setIsMentorLoading(false); }
        }}
        isLoading={isMentorLoading}
        blurBackdrop={true}
      />
    </div>
  );
}
