import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  Mic,
  MicOff,
  Sparkles,
  CheckCircle2,
  Lightbulb,
  ChevronRight,
  Clock,
  Award,
  AlertCircle,
} from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';

export default function InterviewsPage() {
  const { user, profile } = useAuth();
  const [role, setRole] = useState(profile?.targetRole || 'Full Stack Software Engineer');
  const [type, setType] = useState('Technical');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [focusAreas, setFocusAreas] = useState('');
  const [count, setCount] = useState(5);

  const [history, setHistory] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answerText, setAnswerText] = useState('');
  const [showHint, setShowHint] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile?.targetRole) {
      setRole(profile.targetRole);
    }
  }, [profile?.targetRole]);

  useEffect(() => {
    if (!user || !db) return undefined;
    const q = query(collection(db, 'users', user.uid, 'interviews'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setHistory(list);
      if (activeSession) {
        const updated = list.find((item) => item.id === (activeSession.interviewId || activeSession.id));
        if (updated) {
          setActiveSession(updated);
        }
      }
    });
  }, [user, activeSession?.id, activeSession?.interviewId]);

  const handleStartInterview = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const session = await careerApi.generateInterview({
        role,
        type,
        difficulty,
        focusAreas,
        count,
      });
      setActiveSession({ ...session, id: session.interviewId });
      setCurrentIdx(0);
      setAnswerText('');
      setShowHint(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const toggleVoiceInput = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError('Voice recognition is not supported in this browser. Please type your answer.');
      return;
    }
    if (listening) return;

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setAnswerText((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const currentQuestion = activeSession?.questions?.[currentIdx];
  const currentEvaluation = activeSession?.answers?.find(
    (a) => a.questionId === currentQuestion?.id
  )?.evaluation;

  const handleEvaluate = async () => {
    if (!currentQuestion || !answerText.trim()) return;
    setError('');
    setEvaluating(true);
    try {
      const res = await careerApi.evaluateInterviewAnswer({
        interviewId: activeSession.id || activeSession.interviewId,
        questionId: currentQuestion.id,
        question: currentQuestion.question,
        expectedKeyPoints: currentQuestion.expectedKeyPoints,
        answer: answerText,
        role: activeSession.role,
        type: activeSession.type,
        difficulty: activeSession.difficulty,
      });

      setActiveSession((prev) => {
        if (!prev) return prev;
        const filtered = (prev.answers || []).filter((a) => a.questionId !== currentQuestion.id);
        return {
          ...prev,
          overallScore: res.overallScore,
          status: res.status,
          answers: [
            ...filtered,
            {
              questionId: currentQuestion.id,
              question: currentQuestion.question,
              answer: answerText,
              evaluation: res.evaluation,
            },
          ],
        };
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setEvaluating(false);
    }
  };

  const selectQuestion = (idx) => {
    setCurrentIdx(idx);
    setShowHint(false);
    const q = activeSession?.questions?.[idx];
    const existing = activeSession?.answers?.find((a) => a.questionId === q?.id);
    setAnswerText(existing?.answer || '');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Smart Mock Interview Simulator</h1>
          <p className="text-sm text-slate-400">
            Generate tailored interview rounds and receive instant Gemini rubric evaluations.
          </p>
        </div>
        {activeSession && (
          <button
            type="button"
            onClick={() => setActiveSession(null)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
          >
            + Configure New Interview
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {!activeSession ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Setup Form */}
          <form
            onSubmit={handleStartInterview}
            className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-400" /> Configure Mock Interview
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Job Role</label>
                <input
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g., Frontend React Engineer"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Interview Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option>Technical</option>
                  <option>HR &amp; Culture Fit</option>
                  <option>Behavioral (STAR)</option>
                  <option>System Design</option>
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

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Questions Count</label>
                <select
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value={3}>3 Questions (Quick)</option>
                  <option value={5}>5 Questions (Standard)</option>
                  <option value={8}>8 Questions (Full Round)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Optional Focus Topics (comma-separated)
              </label>
              <input
                type="text"
                value={focusAreas}
                onChange={(e) => setFocusAreas(e.target.value)}
                placeholder="e.g., React hooks, REST APIs, database indexing, conflict resolution"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
            >
              <Sparkles className="h-4 w-4" />
              {generating ? 'Generating Questions with Gemini...' : 'Start Mock Interview'}
            </button>
          </form>

          {/* Past Sessions */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-400" /> Recent Interview Sessions
            </h2>
            <div className="mt-4 space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">No interviews recorded yet.</p>
              ) : (
                history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveSession(item);
                      setCurrentIdx(0);
                      const firstAns = item.answers?.find((a) => a.questionId === item.questions?.[0]?.id);
                      setAnswerText(firstAns?.answer || '');
                    }}
                    className="w-full rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left hover:border-indigo-500/40 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white truncate max-w-[170px]">
                        {item.role}
                      </span>
                      <span className="rounded-lg bg-indigo-500/15 px-2 py-0.5 text-[11px] font-bold text-indigo-300">
                        {item.overallScore || 0}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {item.type} · {item.difficulty} · {item.answers?.length || 0}/{item.questions?.length || 0}{' '}
                      answered
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Active Interview Runner */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Question Navigator */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-300">{activeSession.type}</span>
                <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-white">
                  Avg Score: {activeSession.overallScore || 0}%
                </span>
              </div>
              <h2 className="mt-2 text-base font-bold text-white">{activeSession.title || activeSession.role}</h2>

              <div className="mt-4 space-y-2">
                {(activeSession.questions || []).map((q, idx) => {
                  const answered = activeSession.answers?.find((a) => a.questionId === q.id);
                  const active = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => selectQuestion(idx)}
                      className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs transition ${
                        active
                          ? 'bg-indigo-600/20 border border-indigo-500/40 text-white'
                          : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span className="truncate pr-2">
                        Q{idx + 1}. {q.question}
                      </span>
                      {answered ? (
                        <span className="shrink-0 font-bold text-emerald-400">
                          {answered.evaluation?.overallScore}%
                        </span>
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Question & Evaluation Panel */}
          <div className="lg:col-span-8 space-y-5">
            {currentQuestion && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Question {currentIdx + 1} of {activeSession.questions.length} · {currentQuestion.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowHint((v) => !v)}
                    className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {showHint ? 'Hide Hint' : 'Show Hint'}
                  </button>
                </div>

                <h3 className="mt-3 text-lg font-bold leading-snug text-white">{currentQuestion.question}</h3>

                {showHint && currentQuestion.hint && (
                  <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                    <strong>Hint:</strong> {currentQuestion.hint}
                  </div>
                )}

                <div className="mt-5">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-medium text-slate-300">Your Answer</label>
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                        listening
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                      {listening ? 'Listening...' : 'Voice Answer'}
                    </button>
                  </div>

                  <textarea
                    rows={6}
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Structure your answer clearly (use STAR for behavioral or trade-offs & complexity for technical)..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                  />

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleEvaluate}
                      disabled={evaluating || !answerText.trim()}
                      className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
                    >
                      <Award className="h-4 w-4" />
                      {evaluating ? 'Evaluating with Gemini...' : 'Evaluate Answer'}
                    </button>

                    {currentIdx < activeSession.questions.length - 1 && (
                      <button
                        type="button"
                        onClick={() => selectQuestion(currentIdx + 1)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                      >
                        Next Question <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {currentEvaluation && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <span className="text-xs font-medium text-slate-400">Gemini Evaluation Verdict</span>
                    <h4 className="text-xl font-extrabold text-white">{currentEvaluation.verdict}</h4>
                  </div>
                  <div className="rounded-2xl bg-indigo-500/15 border border-indigo-500/30 px-4 py-2 text-center">
                    <span className="block text-[11px] text-indigo-300">Score</span>
                    <span className="text-2xl font-extrabold text-white">{currentEvaluation.overallScore}/100</span>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Technical Accuracy', val: currentEvaluation.metrics?.technicalAccuracy },
                    { label: 'Communication', val: currentEvaluation.metrics?.communicationClarity },
                    { label: 'Depth & Examples', val: currentEvaluation.metrics?.depthAndExamples },
                    { label: 'Structure', val: currentEvaluation.metrics?.structure },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                      <p className="text-[11px] text-slate-400">{m.label}</p>
                      <p className="mt-1 text-lg font-bold text-indigo-300">{m.val ?? 0}%</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                    <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Strengths
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {(currentEvaluation.strengths || []).map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
                    <p className="text-xs font-bold text-amber-300">Areas to Improve</p>
                    <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                      {(currentEvaluation.improvements || []).map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <p className="text-xs font-bold text-indigo-300">Ideal High-Scoring Answer</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                    {currentEvaluation.idealAnswer}
                  </p>
                </div>

                {currentEvaluation.followUpQuestion && (
                  <p className="text-xs text-slate-400">
                    <strong className="text-slate-200">Likely Follow-up:</strong>{' '}
                    {currentEvaluation.followUpQuestion}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
