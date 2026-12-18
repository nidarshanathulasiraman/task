import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  AlertCircle,
  Play,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';

const PRESET_TOPICS = {
  Quantitative: 'Percentages, Profit & Loss, Probability, Time & Work',
  Logical: 'Syllogisms, Seating Arrangement, Number Series, Coding-Decoding',
  Verbal: 'Reading Comprehension, Sentence Correction, Synonyms & Inference',
  Technical: 'Data Structures, Algorithms, DBMS, OS & Computer Networks',
  Mixed: 'Campus Placement Aptitude & Core CS Fundamentals',
};

export default function AssessmentsPage() {
  const { user } = useAuth();
  const [category, setCategory] = useState('Technical');
  const [topic, setTopic] = useState(PRESET_TOPICS.Technical);
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [count, setCount] = useState(8);

  const [history, setHistory] = useState([]);
  const [activeTest, setActiveTest] = useState(null);
  const [answers, setAnswers] = useState({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [result, setResult] = useState(null);

  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || !db) return undefined;
    const q = query(collection(db, 'users', user.uid, 'assessments'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
      setHistory(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [user]);

  useEffect(() => {
    if (!activeTest || result) return undefined;
    const timer = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [activeTest, result]);

  const handleCategoryChange = (cat) => {
    setCategory(cat);
    setTopic(PRESET_TOPICS[cat] || '');
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    setResult(null);
    setAnswers({});
    setElapsedSeconds(0);
    try {
      const test = await careerApi.generateAssessment({ category, topic, difficulty, count });
      setActiveTest({ ...test, id: test.assessmentId });
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!activeTest) return;
    setError('');
    setSubmitting(true);
    try {
      const graded = await careerApi.submitAssessment({
        assessmentId: activeTest.id || activeTest.assessmentId,
        userAnswers: answers,
        timeSpentSeconds: elapsedSeconds,
      });
      setResult(graded);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const chartData = result
    ? [
        { name: 'Correct', value: result.score, fill: '#10b981' },
        { name: 'Incorrect', value: result.totalQuestions - result.score, fill: '#f43f5e' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Aptitude &amp; Technical Assessments</h1>
          <p className="text-sm text-slate-400">
            Practice placement-grade quantitative, logical, verbal, and CS tests with AI explanations.
          </p>
        </div>
        {activeTest && (
          <button
            type="button"
            onClick={() => {
              setActiveTest(null);
              setResult(null);
            }}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
          >
            + New Assessment
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!activeTest ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-emerald-400" /> Configure Assessment
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Category</label>
                <select
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value="Technical">Technical CS</option>
                  <option value="Quantitative">Quantitative Aptitude</option>
                  <option value="Logical">Logical Reasoning</option>
                  <option value="Verbal">Verbal Ability</option>
                  <option value="Mixed">Mixed Placement Prep</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option>Beginner</option>
                  <option>Intermediate</option>
                  <option>Advanced</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Topics</label>
              <input
                type="text"
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Number of Questions</label>
              <select
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="w-full sm:w-56 rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value={5}>5 Questions (~10 mins)</option>
                <option value={8}>8 Questions (~16 mins)</option>
                <option value={10}>10 Questions (~20 mins)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition"
            >
              <Play className="h-4 w-4" />
              {generating ? 'Generating Test with Gemini...' : 'Start Timed Assessment'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-400" /> Past Assessments
            </h2>
            <div className="mt-4 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No assessments taken yet.</p>
              ) : (
                history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTest(item);
                      setAnswers(item.userAnswers || {});
                      if (item.status === 'completed') {
                        setResult({
                          score: item.score,
                          totalQuestions: item.totalQuestions,
                          accuracy: item.accuracy,
                          timeSpentSeconds: item.timeSpentSeconds,
                          questions: item.questions,
                          userAnswers: item.userAnswers || {},
                        });
                      } else {
                        setResult(null);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left hover:border-emerald-500/40 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white truncate max-w-[175px]">
                        {item.title || item.category}
                      </span>
                      <span className="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                        {item.accuracy || 0}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {item.score || 0}/{item.totalQuestions || 0} correct · {item.difficulty}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : result ? (
        /* Results View */
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 flex flex-col justify-center">
              <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">
                Assessment Complete
              </span>
              <h2 className="mt-1 text-4xl font-extrabold text-white">{result.accuracy}%</h2>
              <p className="mt-2 text-sm text-slate-300">
                Scored <strong>{result.score}</strong> out of <strong>{result.totalQuestions}</strong> questions in{' '}
                <strong>{formatTime(result.timeSpentSeconds || 0)}</strong>.
              </p>
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Score Distribution
              </h3>
              <div className="h-40 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical">
                    <XAxis type="number" allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                    <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={12} width={80} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="value" radius={[0, 8, 8, 0]}>
                      {chartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {(result.questions || []).map((q, idx) => {
              const chosen = result.userAnswers?.[q.id];
              const isCorrect = Number(chosen) === Number(q.correctIndex);
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-5 ${
                    isCorrect
                      ? 'border-emerald-500/30 bg-emerald-500/5'
                      : 'border-rose-500/30 bg-rose-500/5'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-sm font-bold text-white">
                      Q{idx + 1}. {q.question}
                    </h4>
                    {isCorrect ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                    ) : (
                      <XCircle className="h-5 w-5 text-rose-400 shrink-0" />
                    )}
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {(q.options || []).map((opt, optIdx) => {
                      const isRightOpt = optIdx === q.correctIndex;
                      const isChosenOpt = Number(chosen) === optIdx;
                      return (
                        <div
                          key={optIdx}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            isRightOpt
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 font-semibold'
                              : isChosenOpt
                              ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                              : 'border-slate-800 bg-slate-950/60 text-slate-400'
                          }`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-300">
                    <strong className="text-indigo-300">Explanation:</strong> {q.explanation}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Active Quiz Runner */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-bold text-white">{activeTest.title}</h2>
              <p className="text-xs text-slate-400">
                Answered {Object.keys(answers).length} of {activeTest.questions?.length || 0}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-mono text-indigo-300">
                <Clock className="h-3.5 w-3.5" /> {formatTime(elapsedSeconds)}
              </span>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {submitting ? 'Grading...' : 'Submit Assessment'}
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {(activeTest.questions || []).map((q, idx) => (
              <div key={q.id} className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span>Question {idx + 1}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px]">{q.topic}</span>
                </div>
                <p className="text-sm font-semibold text-white">{q.question}</p>

                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {(q.options || []).map((opt, optIdx) => {
                    const selected = Number(answers[q.id]) === optIdx;
                    return (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        className={`rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                          selected
                            ? 'border-indigo-500 bg-indigo-500/20 text-white font-semibold'
                            : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="font-mono text-indigo-300 mr-2">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
