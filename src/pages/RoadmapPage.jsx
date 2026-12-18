import { useEffect, useState } from 'react';
import { collection, doc, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Map,
  Sparkles,
  CheckCircle2,
  Circle,
  Clock,
  Layers,
  FolderGit2,
  AlertCircle,
} from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';

export default function RoadmapPage() {
  const { user, profile } = useAuth();
  const [targetRole, setTargetRole] = useState(profile?.targetRole || 'Full Stack Software Engineer');
  const [currentLevel, setCurrentLevel] = useState(profile?.experienceLevel || 'Fresh Graduate');
  const [timelineWeeks, setTimelineWeeks] = useState(12);
  const [skillsInput, setSkillsInput] = useState((profile?.skills || []).join(', '));
  const [focusGoal, setFocusGoal] = useState('Job Readiness & Interviews');

  const [roadmaps, setRoadmaps] = useState([]);
  const [activeRoadmap, setActiveRoadmap] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user || !db) return undefined;
    const q = query(collection(db, 'users', user.uid, 'roadmaps'), orderBy('createdAt', 'desc'));
    return onSnapshot(q, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      setRoadmaps(list);
      if (list.length > 0 && !activeRoadmap) {
        setActiveRoadmap(list[0]);
      } else if (activeRoadmap) {
        const refreshed = list.find((r) => r.id === (activeRoadmap.id || activeRoadmap.roadmapId));
        if (refreshed) setActiveRoadmap(refreshed);
      }
    });
  }, [user, activeRoadmap?.id, activeRoadmap?.roadmapId]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setGenerating(true);
    try {
      const skillsArray = skillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const created = await careerApi.generateRoadmap({
        targetRole,
        currentLevel,
        timelineWeeks,
        currentSkills: skillsArray,
        focusGoal,
      });
      setActiveRoadmap({ ...created, id: created.roadmapId });
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const toggleMilestone = async (phaseId, milestoneId) => {
    if (!activeRoadmap || !user || !db) return;
    const roadmapId = activeRoadmap.id || activeRoadmap.roadmapId;
    if (!roadmapId) return;

    const updatedPhases = (activeRoadmap.phases || []).map((phase) => {
      if (phase.id !== phaseId) return phase;
      return {
        ...phase,
        milestones: (phase.milestones || []).map((m) =>
          m.id === milestoneId ? { ...m, completed: !m.completed } : m
        ),
      };
    });

    let total = 0;
    let done = 0;
    updatedPhases.forEach((p) => {
      (p.milestones || []).forEach((m) => {
        total += 1;
        if (m.completed) done += 1;
      });
    });
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;

    setActiveRoadmap((prev) => ({ ...prev, phases: updatedPhases, progress }));

    await updateDoc(doc(db, 'users', user.uid, 'roadmaps', roadmapId), {
      phases: updatedPhases,
      progress,
      updatedAt: serverTimestamp(),
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Personalized Career Roadmap Generator</h1>
        <p className="text-sm text-slate-400">
          Build a phased, milestone-driven preparation roadmap powered by Gemini and synced to Firestore.
        </p>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Generator + Saved Roadmaps */}
        <div className="lg:col-span-4 space-y-5">
          <form
            onSubmit={handleGenerate}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
          >
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Map className="h-4 w-4 text-sky-400" /> Generate New Roadmap
            </h2>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Target Role</label>
              <input
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Current Level</label>
                <select
                  value={currentLevel}
                  onChange={(e) => setCurrentLevel(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option>Student</option>
                  <option>Fresh Graduate</option>
                  <option>Junior</option>
                  <option>Mid-Level</option>
                  <option>Career Switcher</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Timeline</label>
                <select
                  value={timelineWeeks}
                  onChange={(e) => setTimelineWeeks(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-2.5 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
                >
                  <option value={4}>4 Weeks</option>
                  <option value={8}>8 Weeks</option>
                  <option value={12}>12 Weeks</option>
                  <option value={24}>24 Weeks</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Current Skills</label>
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="React, JavaScript, SQL"
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">Primary Focus Goal</label>
              <input
                type="text"
                value={focusGoal}
                onChange={(e) => setFocusGoal(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={generating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-semibold text-white hover:bg-sky-500 disabled:opacity-50 transition"
            >
              <Sparkles className="h-4 w-4" />
              {generating ? 'Designing Roadmap...' : 'Generate Roadmap'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Your Saved Roadmaps</h3>
            <div className="mt-3 space-y-2 max-h-60 overflow-y-auto pr-1">
              {roadmaps.length === 0 ? (
                <p className="text-xs text-slate-500">No roadmaps saved yet.</p>
              ) : (
                roadmaps.map((rm) => (
                  <button
                    key={rm.id}
                    type="button"
                    onClick={() => setActiveRoadmap(rm)}
                    className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                      activeRoadmap?.id === rm.id || activeRoadmap?.roadmapId === rm.id
                        ? 'border-sky-500/40 bg-sky-500/10'
                        : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white truncate max-w-[170px]">{rm.targetRole}</span>
                      <span className="font-bold text-sky-300">{rm.progress || 0}%</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">
                      {rm.timelineWeeks} weeks · {rm.currentLevel}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Active Roadmap Timeline */}
        <div className="lg:col-span-8">
          {activeRoadmap ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold text-sky-400">
                      {activeRoadmap.timelineWeeks}-Week Plan · {activeRoadmap.currentLevel}
                    </span>
                    <h2 className="mt-1 text-xl font-bold text-white">{activeRoadmap.title}</h2>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-extrabold text-sky-300">
                      {activeRoadmap.progress || 0}%
                    </span>
                    <p className="text-[11px] text-slate-400">Completed</p>
                  </div>
                </div>

                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-300"
                    style={{ width: `${activeRoadmap.progress || 0}%` }}
                  />
                </div>

                <p className="mt-4 text-xs sm:text-sm leading-relaxed text-slate-300">
                  {activeRoadmap.summary}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200">
                    <Clock className="h-3.5 w-3.5 text-sky-400" /> ~{activeRoadmap.estimatedWeeklyHours || 10}{' '}
                    hrs/week
                  </span>
                  {(activeRoadmap.coreCompetencies || []).slice(0, 5).map((c, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg border border-slate-700 bg-slate-950/60 px-2.5 py-1 text-[11px] text-slate-300"
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {(activeRoadmap.phases || []).map((phase) => (
                <div
                  key={phase.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500/15 text-xs font-bold text-sky-300">
                        {phase.phaseNumber}
                      </span>
                      <h3 className="text-base font-bold text-white">{phase.title}</h3>
                    </div>
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300">
                      {phase.duration}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{phase.description}</p>

                  <div className="flex flex-wrap gap-1.5">
                    {(phase.skills || []).map((skill, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-0.5 text-[11px] text-indigo-300"
                      >
                        <Layers className="h-3 w-3" /> {skill}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-2">
                    {(phase.milestones || []).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleMilestone(phase.id, m.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                          m.completed
                            ? 'border-emerald-500/30 bg-emerald-500/10'
                            : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                        }`}
                      >
                        {m.completed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-slate-500 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-xs font-semibold ${
                                m.completed ? 'text-emerald-200 line-through' : 'text-white'
                              }`}
                            >
                              {m.title}
                            </span>
                            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300 shrink-0">
                              {m.resourceType}
                            </span>
                          </div>
                          {m.description && <p className="mt-1 text-[11px] text-slate-400">{m.description}</p>}
                        </div>
                      </button>
                    ))}
                  </div>

                  {phase.projectIdea && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5 text-xs">
                      <FolderGit2 className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-violet-300">Capstone Project: </strong>
                        <span className="text-slate-300">{phase.projectIdea}</span>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center">
              <Map className="h-10 w-10 text-slate-500" />
              <h3 className="mt-3 text-base font-bold text-white">No Career Roadmap Yet</h3>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                Enter your target role, skill level, and timeline on the left to generate a custom roadmap.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
