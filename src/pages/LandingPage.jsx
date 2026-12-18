import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Bot,
  Mic,
  FileText,
  Map,
  ClipboardCheck,
  Code2,
  ArrowRight,
  ShieldCheck,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const features = [
  {
    icon: Bot,
    title: 'AI Career Mentor Chatbot',
    desc: 'Multi-persona Gemini coach acting as your career mentor, interview coach, technical assistant, and guidance advisor.',
    color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20',
  },
  {
    icon: Mic,
    title: 'Smart Mock Interviews',
    desc: 'Role-tailored technical, HR, and system design questions with real-time Gemini scoring, rubrics, and ideal answers.',
    color: 'text-violet-400 bg-violet-500/10 border-violet-500/20',
  },
  {
    icon: ClipboardCheck,
    title: 'Aptitude & Tech Assessments',
    desc: 'Timed quantitative, logical, verbal, and CS placement tests with instant grading and step-by-step AI explanations.',
    color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  },
  {
    icon: FileText,
    title: 'Resume ATS Studio',
    desc: 'Upload PDF/TXT resumes to Firebase Storage, get ATS scoring, keyword gap detection, and bullet rewrites.',
    color: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  },
  {
    icon: Map,
    title: 'Personalized Career Roadmaps',
    desc: 'Week-by-week learning plans, milestones, and capstone project ideas with live progress tracking.',
    color: 'text-sky-400 bg-sky-500/10 border-sky-500/20',
  },
  {
    icon: Code2,
    title: 'Technical Concept Explainer',
    desc: 'Deep-dive explanations with code snippets, Big-O complexity, analogies, and common interview follow-ups.',
    color: 'text-rose-400 bg-rose-500/10 border-rose-500/20',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">CareerAI</span>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:text-white transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition shadow-lg shadow-indigo-500/25"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden py-16 sm:py-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/30 via-slate-950 to-slate-950" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mx-auto max-w-3xl"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1 text-xs font-semibold text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" /> Powered by Google Gemini & Firebase
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
              Master Every Interview &amp;{' '}
              <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-sky-400 bg-clip-text text-transparent">
                Accelerate Your Career
              </span>
            </h1>
            <p className="mt-6 text-base sm:text-lg leading-relaxed text-slate-300">
              CareerAI unifies an intelligent AI career mentor, realistic mock interview simulator,
              aptitude &amp; technical assessments, ATS resume studio, and personalized roadmaps in one
              full-stack workspace.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-600/25 hover:bg-indigo-500 transition"
              >
                {user ? 'Go to Workspace' : 'Start Free Preparation'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:border-slate-600 hover:bg-slate-800 transition"
              >
                Sign In to Account
              </Link>
            </div>
          </motion.div>

          <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 text-left">
            {features.map((f, idx) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={f.title}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: idx * 0.06 }}
                  className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-6 hover:border-indigo-500/40 transition"
                >
                  <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border ${f.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
                </motion.div>
              );
            })}
          </div>

          <div className="mt-14 grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6 sm:grid-cols-3 text-left">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">Secure Cloud Functions</h4>
                <p className="mt-1 text-xs text-slate-400">
                  All Gemini API requests run securely on Firebase Cloud Functions with verified Firebase Auth tokens.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <BarChart3 className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">Real-Time Analytics</h4>
                <p className="mt-1 text-xs text-slate-400">
                  Track interview scores, assessment accuracy, and skill readiness interactively with Recharts.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Sparkles className="h-5 w-5 text-violet-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">Persistent Progress</h4>
                <p className="mt-1 text-xs text-slate-400">
                  Conversations, mock interviews, uploaded resumes, and roadmaps sync across sessions in Firestore.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
