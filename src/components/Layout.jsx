import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Bot,
  Mic,
  ClipboardCheck,
  FileText,
  Map,
  Code2,
  UserCircle,
  LogOut,
  Menu,
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/chat', label: 'AI Career Mentor', icon: Bot },
  { to: '/interviews', label: 'Mock Interviews', icon: Mic },
  { to: '/assessments', label: 'Aptitude & Tech Tests', icon: ClipboardCheck },
  { to: '/resume', label: 'Resume Studio', icon: FileText },
  { to: '/roadmap', label: 'Career Roadmap', icon: Map },
  { to: '/explainer', label: 'Tech Explainer', icon: Code2 },
  { to: '/profile', label: 'Profile & Settings', icon: UserCircle },
];

export default function Layout() {
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [apiHealth, setApiHealth] = useState({ checked: false, ok: false, geminiConfigured: false });

  useEffect(() => {
    let active = true;
    careerApi
      .checkHealth()
      .then((res) => {
        if (active) {
          setApiHealth({ checked: true, ok: true, geminiConfigured: Boolean(res.geminiConfigured) });
        }
      })
      .catch(() => {
        if (active) {
          setApiHealth({ checked: true, ok: false, geminiConfigured: false });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = profile?.displayName || user?.displayName || 'CareerAI Learner';
  const targetRole = profile?.targetRole || 'Software Engineer';

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <Link to="/dashboard" className="flex items-center gap-3 px-2 py-2" onClick={() => setMobileOpen(false)}>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/25">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-white">CareerAI</span>
            <p className="text-[11px] font-medium text-indigo-300">Smart Prep Platform</p>
          </div>
        </Link>

        <nav className="mt-6 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 shadow-sm'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 pt-4 border-t border-slate-800/80">
        <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Gemini Backend</span>
            {apiHealth.checked ? (
              apiHealth.ok && apiHealth.geminiConfigured ? (
                <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
                  <AlertTriangle className="h-3.5 w-3.5" /> {apiHealth.ok ? 'Key Missing' : 'Offline'}
                </span>
              )
            ) : (
              <span className="text-slate-500">Checking...</span>
            )}
          </div>
          {apiHealth.checked && !apiHealth.geminiConfigured && (
            <p className="mt-1.5 text-[11px] leading-snug text-slate-400">
              Add <code className="text-indigo-300">GEMINI_API_KEY</code> in{' '}
              <code className="text-indigo-300">functions/.env</code> and run Firebase emulators.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/10 transition"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-slate-800/80 bg-slate-900/50 backdrop-blur-xl">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', damping: 26, stiffness: 260 }}
              className="fixed inset-y-0 left-0 w-72 border-r border-slate-800 bg-slate-900 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
              <SidebarContent />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-800/80 bg-slate-950/80 px-4 sm:px-6 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-slate-400">
                Target Role: <span className="text-indigo-300">{targetRole}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/chat"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-indigo-600/90 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 transition shadow-sm shadow-indigo-500/20"
            >
              <Bot className="h-3.5 w-3.5" />
              Ask CareerAI
            </Link>

            <Link
              to="/profile"
              className="flex items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 hover:border-slate-700 transition"
            >
              {profile?.photoURL || user?.photoURL ? (
                <img
                  src={profile?.photoURL || user?.photoURL}
                  alt={displayName}
                  className="h-7 w-7 rounded-lg object-cover"
                />
              ) : (
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-bold text-indigo-300">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              <span className="hidden md:block text-xs font-medium text-slate-200 max-w-[130px] truncate">
                {displayName}
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
    </div>
  );
}
