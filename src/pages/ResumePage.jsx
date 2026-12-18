import { useEffect, useState } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  FileText,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Wand2,
  ExternalLink,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from 'recharts';
import { db, storage } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';

export default function ResumePage() {
  const { user, profile } = useAuth();
  const [tab, setTab] = useState('analyzer');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || 'Full Stack Software Engineer');
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState('');
  const [storageInfo, setStorageInfo] = useState({ storagePath: '', downloadURL: '' });
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [activeReport, setActiveReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  // Bullet Enhancer state
  const [bulletInput, setBulletInput] = useState('');
  const [bulletContext, setBulletContext] = useState('');
  const [enhancing, setEnhancing] = useState(false);
  const [enhancedResult, setEnhancedResult] = useState(null);

  useEffect(() => {
    if (!user || !db) return undefined;
    const q = query(collection(db, 'users', user.uid, 'resumes'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setHistory(items);
      if (!activeReport && items.length > 0) {
        setActiveReport(items[0]);
      }
    });
  }, [user]);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setError('');
    setUploading(true);
    setFileName(file.name);

    try {
      let uploadedPath = '';
      let uploadedURL = '';
      if (storage) {
        const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const storageRef = ref(storage, `resumes/${user.uid}/${safeName}`);
        await uploadBytes(storageRef, file);
        uploadedURL = await getDownloadURL(storageRef);
        uploadedPath = `resumes/${user.uid}/${safeName}`;
      }
      setStorageInfo({ storagePath: uploadedPath, downloadURL: uploadedURL });

      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const reader = new FileReader();
        reader.onload = async () => {
          try {
            const parsed = await careerApi.parsePdfResume(reader.result);
            setResumeText(parsed.text || '');
          } catch (err) {
            setError(err.message);
          } finally {
            setUploading(false);
          }
        };
        reader.readAsDataURL(file);
        return;
      }

      const text = await file.text();
      setResumeText(text);
    } catch (err) {
      setError(err.message || 'Failed to upload resume file.');
    } finally {
      if (!file.name.toLowerCase().endsWith('.pdf')) {
        setUploading(false);
      }
    }
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    setAnalyzing(true);
    try {
      const res = await careerApi.analyzeResume({
        resumeText,
        targetRole,
        fileName: fileName || 'Pasted Resume',
        storagePath: storageInfo.storagePath,
        downloadURL: storageInfo.downloadURL,
      });
      setActiveReport(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleEnhanceBullet = async (e) => {
    e.preventDefault();
    if (!bulletInput.trim()) return;
    setError('');
    setEnhancing(true);
    try {
      const res = await careerApi.enhanceResumeBullet({
        bulletText: bulletInput,
        targetRole,
        context: bulletContext,
      });
      setEnhancedResult(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnhancing(false);
    }
  };

  const analysis = activeReport?.analysis;
  const sectionRadar = analysis?.sectionScores
    ? [
        { section: 'Impact', score: analysis.sectionScores.impactAndMetrics },
        { section: 'Keywords', score: analysis.sectionScores.keywordAlignment },
        { section: 'Clarity', score: analysis.sectionScores.clarityAndFormatting },
        { section: 'Tech Depth', score: analysis.sectionScores.technicalDepth },
        { section: 'Relevance', score: analysis.sectionScores.experienceRelevance },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Resume Studio &amp; ATS Analyzer</h1>
          <p className="text-sm text-slate-400">
            Upload your PDF/TXT resume to Firebase Storage and run deep ATS analysis with Gemini.
          </p>
        </div>
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setTab('analyzer')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'analyzer' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            ATS Analyzer
          </button>
          <button
            type="button"
            onClick={() => setTab('enhancer')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              tab === 'enhancer' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            AI Bullet Enhancer
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {tab === 'analyzer' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Upload & Paste Panel */}
          <div className="lg:col-span-5 space-y-5">
            <form
              onSubmit={handleAnalyze}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Job Role</label>
                <input
                  type="text"
                  required
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/50 p-5 text-center hover:border-indigo-500/60 transition">
                <Upload className="h-6 w-6 text-indigo-400" />
                <span className="mt-2 text-xs font-semibold text-white">
                  {uploading ? 'Uploading & extracting text...' : fileName || 'Upload PDF or TXT Resume'}
                </span>
                <span className="mt-1 text-[11px] text-slate-400">Stored securely in Firebase Storage</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.doc,.docx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Resume Text (auto-filled on upload or paste directly)
                </label>
                <textarea
                  rows={8}
                  required
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your resume text here..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={analyzing || uploading || resumeText.trim().length < 30}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
              >
                <Sparkles className="h-4 w-4" />
                {analyzing ? 'Analyzing Resume with Gemini...' : 'Analyze Resume'}
              </button>
            </form>

            {/* Saved History */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Saved Analyses</h3>
              <div className="mt-3 space-y-2 max-h-56 overflow-y-auto pr-1">
                {history.length === 0 ? (
                  <p className="text-xs text-slate-500">No resumes analyzed yet.</p>
                ) : (
                  history.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveReport(item)}
                      className={`flex w-full items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                        activeReport?.id === item.id || activeReport?.resumeId === item.id
                          ? 'border-indigo-500/40 bg-indigo-500/10'
                          : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0 pr-2">
                        <p className="font-semibold text-white truncate">{item.fileName}</p>
                        <p className="text-[11px] text-slate-400 truncate">{item.targetRole}</p>
                      </div>
                      <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                        {item.analysis?.atsScore ?? 0}%
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Analysis Report */}
          <div className="lg:col-span-7 space-y-5">
            {analysis ? (
              <>
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-semibold text-indigo-300">
                        ATS Evaluation · {activeReport.targetRole}
                      </span>
                      <h2 className="mt-1 text-lg font-bold text-white flex items-center gap-2">
                        <FileText className="h-5 w-5 text-amber-400" />
                        {activeReport.fileName}
                      </h2>
                      {activeReport.downloadURL && (
                        <a
                          href={activeReport.downloadURL}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-indigo-400 hover:underline"
                        >
                          View Uploaded File <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-3 text-center">
                      <span className="block text-[11px] text-amber-200">ATS Score</span>
                      <span className="text-3xl font-extrabold text-white">{analysis.atsScore}/100</span>
                    </div>
                  </div>

                  <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-300">
                    {analysis.overallSummary}
                  </p>

                  <div className="mt-5 h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={sectionRadar}>
                        <PolarGrid stroke="#334155" />
                        <PolarAngleAxis dataKey="section" stroke="#cbd5e1" fontSize={11} />
                        <Radar
                          name="Section Score"
                          dataKey="score"
                          stroke="#f59e0b"
                          fill="#f59e0b"
                          fillOpacity={0.35}
                        />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-5">
                    <h3 className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Key Strengths
                    </h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                      {(analysis.strengths || []).map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5">
                    <h3 className="text-xs font-bold text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" /> Gaps to Fix
                    </h3>
                    <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                      {(analysis.weaknesses || []).map((w, i) => (
                        <li key={i}>• {w}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Missing Role Keywords
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {(analysis.missingKeywords || []).map((kw, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-200"
                      >
                        + {kw}
                      </span>
                    ))}
                  </div>
                </div>

                {(analysis.bulletImprovements || []).length > 0 && (
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
                    <h3 className="text-sm font-bold text-white">AI Bullet-Point Rewrites</h3>
                    {analysis.bulletImprovements.map((b, i) => (
                      <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2 text-xs">
                        <p className="text-rose-300/90 line-through">{b.original}</p>
                        <p className="text-emerald-300 font-medium">{b.improved}</p>
                        <p className="text-slate-400 italic">Why: {b.reason}</p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center">
                <FileText className="h-10 w-10 text-slate-500" />
                <h3 className="mt-3 text-base font-bold text-white">No Resume Analysis Selected</h3>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  Upload a PDF/TXT resume or paste your resume content on the left to unlock ATS scoring and
                  AI-powered rewrite suggestions.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* AI Bullet Enhancer */
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleEnhanceBullet}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-indigo-400" /> Upgrade Resume Bullet or Summary
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Target Role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Original Bullet Point</label>
              <textarea
                rows={4}
                required
                value={bulletInput}
                onChange={(e) => setBulletInput(e.target.value)}
                placeholder="e.g., Worked on backend APIs using Node.js and helped improve database queries."
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Optional Tech Stack / Metrics Context
              </label>
              <input
                type="text"
                value={bulletContext}
                onChange={(e) => setBulletContext(e.target.value)}
                placeholder="e.g., Express, PostgreSQL, reduced latency from 400ms to 120ms"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={enhancing || !bulletInput.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {enhancing ? 'Rewriting...' : 'Generate High-Impact Options'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
            <h3 className="text-sm font-bold text-white">Enhanced Versions</h3>
            {enhancedResult ? (
              <div className="space-y-3">
                {(enhancedResult.improvedOptions || []).map((opt, idx) => (
                  <div key={idx} className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-4 text-xs text-slate-200 leading-relaxed">
                    <span className="font-bold text-indigo-300 mr-1.5">Option {idx + 1}:</span>
                    {opt}
                  </div>
                ))}
                {enhancedResult.explanation && (
                  <p className="text-xs text-slate-400 pt-2">
                    <strong className="text-slate-200">Why this works:</strong> {enhancedResult.explanation}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Enter any resume bullet on the left to generate 3 action-oriented, ATS-optimized rewrites.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
