import { useState } from 'react';
import { Code2, Sparkles, Clock, Cpu, AlertTriangle, HelpCircle, AlertCircle } from 'lucide-react';
import { careerApi } from '../services/api';
import MarkdownRenderer from '../components/MarkdownRenderer';

const QUICK_TOPICS = [
  'Binary Search & Lower Bound',
  'Dynamic Programming Memoization',
  'React Virtual DOM & Reconciliation',
  'System Design: Rate Limiter',
  'SQL Indexing & B-Trees',
  'OAuth 2.0 & JWT Authentication',
];

export default function ExplainerPage() {
  const [topic, setTopic] = useState('System Design: Rate Limiter');
  const [level, setLevel] = useState('Intermediate');
  const [language, setLanguage] = useState('JavaScript');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [openAnswers, setOpenAnswers] = useState({});

  const fetchExplanation = async (topicOverride) => {
    const targetTopic = (topicOverride ?? topic).trim();
    if (!targetTopic) return;
    if (topicOverride) setTopic(topicOverride);
    setError('');
    setLoading(true);
    setOpenAnswers({});
    try {
      const res = await careerApi.explainConcept({ topic: targetTopic, level, language });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">AI Technical Concept Explainer</h1>
        <p className="text-sm text-slate-400">
          Deep-dive explanations with code examples, complexity breakdowns, and interview follow-ups.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchExplanation();
        }}
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
      >
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-6">
            <label className="block text-xs font-medium text-slate-300 mb-1">Concept or Topic</label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Dijkstra's Algorithm, Event Loop, CAP Theorem"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-300 mb-1">Depth Level</label>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-300 mb-1">Code Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              <option>JavaScript</option>
              <option>Python</option>
              <option>Java</option>
              <option>C++</option>
              <option>Go</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TOPICS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => fetchExplanation(t)}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-300 hover:border-indigo-500/40 hover:text-white transition"
              >
                {t}
              </button>
            ))}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Explaining...' : 'Explain Concept'}
          </button>
        </div>
      </form>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {data && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <Code2 className="h-5 w-5 text-indigo-400" /> {data.topic}
              </h2>
              {data.complexity && (
                <div className="flex gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-emerald-300">
                    <Clock className="h-3.5 w-3.5" /> Time: {data.complexity.time}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-sky-300">
                    <Cpu className="h-3.5 w-3.5" /> Space: {data.complexity.space}
                  </span>
                </div>
              )}
            </div>

            <div className="mt-4 rounded-xl border border-indigo-500/20 bg-indigo-500/10 p-4 text-xs sm:text-sm text-indigo-100">
              <strong>TL;DR: </strong>
              {data.tldr}
            </div>

            {data.realWorldAnalogy && (
              <p className="mt-4 text-xs sm:text-sm text-slate-300">
                <strong className="text-amber-300">Real-World Analogy: </strong>
                {data.realWorldAnalogy}
              </p>
            )}

            <div className="mt-5 border-t border-slate-800 pt-4">
              <MarkdownRenderer content={data.deepDive} />
            </div>

            {data.codeExample && (
              <div className="mt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                  {language} Reference Implementation
                </p>
                <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs leading-relaxed text-slate-200">
                  <code>{data.codeExample}</code>
                </pre>
              </div>
            )}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> Common Interview Pitfalls
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                {(data.commonPitfalls || []).map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="text-sm font-bold text-indigo-300 flex items-center gap-2">
                <HelpCircle className="h-4 w-4" /> Interview Follow-Up Flashcards
              </h3>
              <div className="mt-3 space-y-2.5">
                {(data.interviewQuestions || []).map((iq, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
                    <button
                      type="button"
                      onClick={() => setOpenAnswers((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                      className="w-full text-left font-semibold text-white hover:text-indigo-300"
                    >
                      Q{idx + 1}: {iq.question}
                    </button>
                    {openAnswers[idx] && (
                      <p className="mt-2 border-t border-slate-800 pt-2 text-slate-300 leading-relaxed">
                        {iq.shortAnswer}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
