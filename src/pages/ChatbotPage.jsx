import { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Sparkles,
  User,
  Briefcase,
  Code2,
  Compass,
  MessageSquare,
} from 'lucide-react';
import { db } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { careerApi } from '../services/api';
import MarkdownRenderer from '../components/MarkdownRenderer';

const PERSONAS = [
  {
    id: 'mentor',
    label: 'Career Mentor',
    icon: Sparkles,
    desc: 'Personal growth, job search & strategic guidance',
    starters: [
      'How should I structure my next 30 days to land an internship or junior role?',
      'What makes a developer portfolio stand out to hiring managers?',
      'How do I negotiate an entry-level software engineering offer?',
    ],
  },
  {
    id: 'interview_coach',
    label: 'Interview Coach',
    icon: Briefcase,
    desc: 'STAR answers, HR questions & behavioral prep',
    starters: [
      'Coach me on answering "Tell me about a time you solved a difficult conflict."',
      'What are the best questions to ask an interviewer at the end of a round?',
      'How do I explain a gap or career switch confidently in an HR interview?',
    ],
  },
  {
    id: 'tech_assistant',
    label: 'Technical Assistant',
    icon: Code2,
    desc: 'DSA, system design, debugging & architecture',
    starters: [
      'Explain React Server Components vs. Client Components with examples.',
      'How do I approach designing a URL shortener for 100M users?',
      'Walk me through dynamic programming intuition using Coin Change.',
    ],
  },
  {
    id: 'career_advisor',
    label: 'Career Advisor',
    icon: Compass,
    desc: 'Role comparisons, market trends & transitions',
    starters: [
      'Compare Backend Engineer vs. ML Engineer career paths for fresh graduates.',
      'Which cloud and AI skills have the highest demand in 2026?',
      'How can I transition from QA testing to Full Stack Development?',
    ],
  },
];

export default function ChatbotPage() {
  const { user, profile } = useAuth();
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [persona, setPersona] = useState('mentor');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);

  useEffect(() => {
    if (!user || !db) return undefined;
    const q = query(collection(db, 'users', user.uid, 'chats'), orderBy('updatedAt', 'desc'));
    return onSnapshot(q, (snap) => {
      setChats(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [user]);

  useEffect(() => {
    if (!user || !db || !activeChatId) {
      setMessages([]);
      return undefined;
    }
    const q = query(
      collection(db, 'users', user.uid, 'chats', activeChatId, 'messages'),
      orderBy('createdAt', 'asc')
    );
    return onSnapshot(q, (snap) => {
      setMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    });
  }, [user, activeChatId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const currentPersona = PERSONAS.find((p) => p.id === persona) || PERSONAS[0];

  const handleNewChat = () => {
    setActiveChatId(null);
    setMessages([]);
    setError('');
  };

  const handleDeleteChat = async (e, chatId) => {
    e.stopPropagation();
    if (!user || !db) return;
    await deleteDoc(doc(db, 'users', user.uid, 'chats', chatId));
    if (activeChatId === chatId) {
      setActiveChatId(null);
      setMessages([]);
    }
  };

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setError('');
    setInput('');
    setSending(true);

    // Optimistic preview when starting a brand-new chat
    const optimisticUser = { id: `opt-u-${Date.now()}`, role: 'user', content: text };
    if (!activeChatId) {
      setMessages([optimisticUser]);
    }

    try {
      const res = await careerApi.sendChatMessage({
        chatId: activeChatId,
        message: text,
        persona,
        history: messages.map((m) => ({ role: m.role, content: m.content })),
      });

      if (!activeChatId && res.chatId) {
        setActiveChatId(res.chatId);
      }
    } catch (err) {
      setError(err.message);
      if (!activeChatId) setMessages([]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 h-[calc(100vh-8.5rem)] min-h-[560px]">
      {/* Conversations Sidebar */}
      <div className="lg:col-span-3 flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 p-3 overflow-hidden">
        <button
          type="button"
          onClick={handleNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 transition"
        >
          <Plus className="h-4 w-4" /> New Mentor Session
        </button>

        <p className="mt-4 mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Saved Conversations
        </p>

        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {chats.length === 0 ? (
            <p className="px-2 py-4 text-xs text-slate-500">
              No saved sessions yet. Start a conversation with CareerAI.
            </p>
          ) : (
            chats.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setActiveChatId(c.id);
                  if (c.persona) setPersona(c.persona);
                }}
                className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-xs transition ${
                  activeChatId === c.id
                    ? 'bg-indigo-500/15 text-indigo-200 border border-indigo-500/30'
                    : 'text-slate-300 hover:bg-slate-800/70 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{c.title || 'Career Chat'}</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => handleDeleteChat(e, c.id)}
                  className="opacity-0 group-hover:opacity-100 rounded p-1 text-slate-400 hover:text-rose-400 transition"
                  title="Delete chat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Chat Area */}
      <div className="lg:col-span-9 flex flex-col rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden">
        {/* Persona Bar */}
        <div className="border-b border-slate-800 p-3 sm:p-4">
          <div className="flex flex-wrap items-center gap-2">
            {PERSONAS.map((p) => {
              const Icon = p.icon;
              const active = persona === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPersona(p.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'border border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Active mode: <span className="text-indigo-300 font-medium">{currentPersona.label}</span> —{' '}
            {currentPersona.desc}
            {profile?.targetRole ? ` (Context: ${profile.targetRole})` : ''}
          </p>
        </div>

        {/* Messages Thread */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center max-w-xl mx-auto">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/20">
                <Bot className="h-7 w-7" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-white">CareerAI {currentPersona.label}</h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-400">
                Ask anything about technical concepts, interview prep, career transitions, or resume strategy.
              </p>

              <div className="mt-6 grid gap-2.5 w-full">
                {currentPersona.starters.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => sendMessage(starter)}
                    className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-left text-xs text-slate-300 hover:border-indigo-500/40 hover:text-white transition"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
                  {!isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                      <Bot className="h-4 w-4" />
                    </div>
                  )}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                      isUser
                        ? 'bg-indigo-600 text-white text-sm'
                        : 'border border-slate-800 bg-slate-950/80 text-slate-100'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : (
                      <MarkdownRenderer content={msg.content} />
                    )}
                  </div>
                  {isUser && (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <Bot className="h-4 w-4 animate-pulse" />
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-xs text-slate-400">
                CareerAI is thinking...
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {error && (
          <div className="mx-4 mb-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Composer */}
        <form onSubmit={handleSubmit} className="border-t border-slate-800 p-3 sm:p-4">
          <div className="flex items-end gap-2.5">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={`Message CareerAI ${currentPersona.label}... (Enter to send, Shift+Enter for newline)`}
              className="flex-1 resize-none rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
