import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
} from 'recharts';
import {
  Mic,
  ClipboardCheck,
  FileText,
  Map,
  Bot,
  Sparkles,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  Target,
} from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const [interviews, setInterviews] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [roadmaps, setRoadmaps] = useState([]);
  const [recommendations, setRecommendations] = useState(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recError, setRecError] = useState('');

  useEffect(() => {
    if (!user || !db) return undefined;

    const unsubInterviews = onSnapshot(
      query(collection(db, 'users', user.uid, 'interviews'), orderBy('createdAt', 'desc'), limit(10)),
      (snap) => setInterviews(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const unsubAssessments = onSnapshot(
      query(collection(db, 'users', user.uid, 'assessments'), orderBy('createdAt', 'desc'), limit(10)),
      (snap) => setAssessments(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const unsubResumes = onSnapshot(
      query(collection(db, 'users', user.uid, 'resumes'), orderBy('createdAt', 'desc'), limit(5)),
      (snap) => setResumes(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const unsubRoadmaps = onSnapshot(
      query(collection(db, 'users', user.uid, 'roadmaps'), orderBy('createdAt', 'desc'), limit(5)),
      (snap) => setRoadmaps(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
    const unsubRecs = onSnapshot(doc(db, 'users', user.uid, 'recommendations', 'latest'), (snap) => {
      if (snap.exists()) setRecommendations(snap.data());
    });

    return () => {
      unsubInterviews();
      unsubAssessments();
      unsubResumes();
      unsubRoadmaps();
      unsubRecs();
    };
  }, [user]);

  const metrics = useMemo(() => {
    const scoredInterviews = interviews.filter((i) => i.overallScore > 0);
    const avgInterviewScore = scoredInterviews.length
      ? Math.round(scoredInterviews.reduce((s, i) => s + i.overallScore, 0) / scoredInterviews.length)
      : 0;

    const completedAssessments = assessments.filter((a) => a.status === 'completed');
    const avgAssessmentAccuracy = completedAssessments.length
      ? Math.round(completedAssessments.reduce((s, a) => s + (a.accuracy || 0), 0) / completedAssessments.length)
      : 0;

    const latestAtsScore = resumes[0]?.analysis?.atsScore || 0;
    const latestRoadmapProgress = roadmaps[0]?.progress || 0;

    return {
      interviewsCount: interviews.length,
      avgInterviewScore,
      assessmentsCount: completedAssessments.length,
      avgAssessmentAccuracy,
      latestAtsScore,
      latestRoadmapProgress,
    };
  }, [interviews, assessments, resumes, roadmaps]);

  const trendData = useMemo(() => {
    const items = [];
    const maxLen = Math.max(interviews.length, assessments.length, 1);
    const revInterviews = [...interviews].reverse();
    const revAssessments = [...assessments].reverse();

    for (let i = 0; i < Math.min(maxLen, 7); i++) {
      items.push({
        session: `S${i + 1}`,
        interview: revInterviews[i]?.overallScore ?? null,
        assessment: revAssessments[i]?.accuracy ?? null,
      });
    }
    return items;
  }, [interviews, assessments]);

  const radarData = useMemo(
    () => [
      { subject: 'Interviews', score: metrics.avgInterviewScore || 25 },
      { subject: 'Aptitude', score: metrics.avgAssessmentAccuracy || 25 },
      { subject: 'Resume ATS', score: metrics.latestAtsScore || 25 },
      { subject: 'Roadmap', score: metrics.latestRoadmapProgress || 20 },
      { subject: 'Skills', score: Math.min(100, (profile?.skills?.length || 2) * 12) },
    ],
    [metrics, profile]
  );

  const handleGenerateRecommendations = async () => {
    setLoadingRecs(true);
    setRecError('');
    try {
      const data = await careerApi.getCareerRecommendations();
      setRecommendations(data);
    } catch (err) {
      setRecError(err.message);
    } finally {
      setLoadingRecs(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Welcome back, {profile?.displayName || user?.displayName || 'Learner'}
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Preparing for <span className="font-medium text-indigo-300">{profile?.targetRole || 'Software Engineer'}</span>{' '}
            ({profile?.experienceLevel || 'Fresh Graduate'})
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/interviews"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 transition"
          >
            <Mic className="h-4 w-4" /> Start Mock Interview
          </Link>
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition"
          >
            <Bot className="h-4 w-4 text-indigo-400" /> AI Mentor Chat
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Avg Interview Score</span>
            <Mic className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">{metrics.avgInterviewScore}%</p>
          <p className="mt-1 text-xs text-slate-400">{metrics.interviewsCount} sessions recorded</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Assessment Accuracy</span>
            <ClipboardCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">{metrics.avgAssessmentAccuracy}%</p>
          <p className="mt-1 text-xs text-slate-400">{metrics.assessmentsCount} tests completed</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Latest Resume ATS</span>
            <FileText className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">{metrics.latestAtsScore}/100</p>
          <p className="mt-1 text-xs text-slate-400">{resumes.length} resume analyses</p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Roadmap Progress</span>
            <Map className="h-4 w-4 text-sky-400" />
          </div>
          <p className="mt-2 text-3xl font-extrabold text-white">{metrics.latestRoadmapProgress}%</p>
          <p className="mt-1 text-xs text-slate-400">{roadmaps.length} active roadmaps</p>
        </div>
      </div>

      {/* Recharts Analytics */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-indigo-400" /> Preparation Score Progression
              </h2>
              <p className="text-xs text-slate-400">Mock interviews vs. aptitude &amp; technical assessments</p>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="gradInterview" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradAssessment" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="session" stroke="#94a3b8" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: '#334155',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="interview"
                  name="Interview Score"
                  stroke="#818cf8"
                  fill="url(#gradInterview)"
                  connectNulls
                />
                <Area
                  type="monotone"
                  dataKey="assessment"
                  name="Assessment Accuracy"
                  stroke="#34d399"
                  fill="url(#gradAssessment)"
                  connectNulls
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Target className="h-4 w-4 text-violet-400" /> Career Readiness Radar
          </h2>
          <p className="text-xs text-slate-400 mb-2">Balanced preparation across pillars</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid stroke="#334155" />
                <PolarAngleAxis dataKey="subject" stroke="#cbd5e1" fontSize={11} />
                <Radar
                  name="Readiness"
                  dataKey="score"
                  stroke="#8b5cf6"
                  fill="#8b5cf6"
                  fillOpacity={0.35}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Personalized Gemini Career Recommendations */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-400" /> Personalized AI Career Insights
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Synthesized by Gemini from your profile, mock interviews, assessments, and resume score
            </p>
          </div>
          <button
            type="button"
            onClick={handleGenerateRecommendations}
            disabled={loadingRecs}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingRecs ? 'animate-spin' : ''}`} />
            {loadingRecs ? 'Analyzing...' : recommendations ? 'Refresh Insights' : 'Generate Insights'}
          </button>
        </div>

        {recError && <p className="mt-3 text-xs text-rose-400">{recError}</p>}

        {recommendations ? (
          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs text-slate-400">Overall Job Readiness</p>
              <p className="mt-1 text-3xl font-extrabold text-indigo-300">
                {recommendations.readinessScore ?? 0}%
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{recommendations.headline}</p>
              <div className="mt-4 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Best-Fit Roles</p>
                {(recommendations.recommendedRoles || []).slice(0, 3).map((r, i) => (
                  <div key={i} className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-xs">
                    <div className="flex justify-between font-semibold text-white">
                      <span>{r.role}</span>
                      <span className="text-emerald-400">{r.matchPercentage}% match</span>
                    </div>
                    <p className="mt-1 text-slate-400">{r.reason}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Priority Skill Gaps</p>
              <div className="mt-3 space-y-2.5">
                {(recommendations.prioritySkillGaps || []).map((g, i) => (
                  <div key={i} className="rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{g.skill}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          g.priority === 'High'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {g.priority}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-400">{g.action}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Weekly Action Plan</p>
              <ul className="mt-3 space-y-2 text-xs text-slate-300">
                {(recommendations.weeklyActionPlan || []).map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 pt-3 border-t border-slate-800">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Recommended Interview Focus
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {(recommendations.interviewFocusAreas || []).map((area, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] text-indigo-300"
                    >
                      {area}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 rounded-xl border border-dashed border-slate-700 p-6 text-center text-xs text-slate-400">
            Click <strong className="text-slate-200">Generate Insights</strong> to let Gemini analyze your profile and
            recent performance into personalized role matches and weekly actions.
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/chat', title: 'AI Career Mentor', desc: 'Ask career or technical questions', icon: Bot },
          { to: '/assessments', title: 'Aptitude & Tech Test', desc: 'Take a timed AI quiz', icon: ClipboardCheck },
          { to: '/resume', title: 'Analyze Resume', desc: 'Upload PDF & get ATS score', icon: FileText },
          { to: '/roadmap', title: 'Build Roadmap', desc: 'Generate week-by-week plan', icon: Map },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="group flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 hover:border-indigo-500/40 transition"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">{card.title}</h3>
                  <p className="text-xs text-slate-400">{card.desc}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-500 group-hover:text-indigo-400 transition" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
