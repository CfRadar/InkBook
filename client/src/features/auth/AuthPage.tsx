import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BookOpen, Eye, EyeOff, Lock, Sparkles, User as UserIcon } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { useLogin, useMe, useRegister } from './auth-api';

const FLOATING_NOTES = [
  { label: 'Σ f(x) dx', top: '12%', left: '8%', color: 'var(--block-yellow)', delay: '0s', dur: '14s' },
  { label: 'Q&A · Test', top: '18%', right: '10%', color: 'var(--block-blue)', delay: '2s', dur: '16s' },
  { label: '✓ PYQ Sheet', bottom: '18%', left: '10%', color: 'var(--block-green)', delay: '4s', dur: '15s' },
  { label: 'Sketch & Notes', bottom: '14%', right: '9%', color: 'var(--block-pink)', delay: '1s', dur: '17s' },
];

export function AuthPage() {
  const navigate = useNavigate();
  const { data: user, isLoading } = useMe();
  const login = useLogin();
  const register = useRegister();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isLoading && user) {
    return <Navigate to="/" replace />;
  }

  const activeMutation = mode === 'login' ? login : register;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await activeMutation.mutateAsync({ username, password });
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to connect to server');
      }
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#f8f2e6] via-[#fbf8f1] to-[#efe4d0] flex items-center justify-center p-4 sm:p-8">
      {/* Subtle ruled paper texture overlay */}
      <div className="pointer-events-none absolute inset-0 paper-ruled opacity-45" />

      {/* Animated ambient pastel ink/paper blobs */}
      <div
        aria-hidden="true"
        style={{ animation: 'inkDrift 18s ease-in-out infinite' }}
        className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#d6e6fa]/55 blur-3xl"
      />
      <div
        aria-hidden="true"
        style={{ animation: 'inkFloatSlow 22s ease-in-out infinite' }}
        className="pointer-events-none absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-[#f9d6d5]/45 blur-3xl"
      />
      <div
        aria-hidden="true"
        style={{ animation: 'inkDrift 20s ease-in-out infinite reverse' }}
        className="pointer-events-none absolute -bottom-24 left-1/4 h-80 w-80 rounded-full bg-[#fff3b0]/50 blur-3xl"
      />

      {/* Floating pastel sticky-note motifs */}
      {FLOATING_NOTES.map((note) => (
        <div
          key={note.label}
          aria-hidden="true"
          style={{
            top: note.top,
            left: note.left,
            right: note.right,
            bottom: note.bottom,
            backgroundColor: note.color,
            animation: `inkFloatSlow ${note.dur} ease-in-out infinite`,
            animationDelay: note.delay,
          }}
          className="pointer-events-none hidden md:flex items-center gap-1.5 absolute rounded-lg border border-black/10 px-3 py-1.5 shadow-sm opacity-75 ink-text text-base text-ink-black/75"
        >
          <Sparkles className="h-3 w-3 text-ink-blue/60" />
          <span>{note.label}</span>
        </div>
      ))}

      {/* Notebook Cover Wrapper with peeking side tabs */}
      <div className="relative w-full max-w-md animate-[inkPopIn_320ms_cubic-bezier(0.22,1,0.36,1)]">
        {/* Peeking pastel index tabs on right edge */}
        <div
          aria-hidden="true"
          className="hidden sm:flex flex-col gap-2 absolute -right-4 top-12 z-0"
        >
          <span className="h-9 w-6 rounded-r-md bg-[#d6e6fa] border border-l-0 border-black/10 shadow-sm" />
          <span className="h-9 w-6 rounded-r-md bg-[#fff3b0] border border-l-0 border-black/10 shadow-sm" />
          <span className="h-9 w-6 rounded-r-md bg-[#d4efd2] border border-l-0 border-black/10 shadow-sm" />
          <span className="h-9 w-6 rounded-r-md bg-[#f9d6d5] border border-l-0 border-black/10 shadow-sm" />
        </div>

        {/* Crimson bookmark ribbon */}
        <div
          aria-hidden="true"
          className="absolute -bottom-4 right-10 z-0 h-8 w-5 bg-[#9b2c2c] rounded-b-sm shadow-md"
          style={{ clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)' }}
        />

        {/* Leather Notebook Cover */}
        <div className="relative z-10 w-full rounded-r-2xl rounded-l-md bg-[var(--cover-bg)] p-5 sm:p-7 shadow-[0_24px_60px_-15px_rgba(42,32,32,0.45)] border-l-[14px] border-[var(--cover-dark)]">
          {/* Decorative stitched border */}
          <div className="rounded-xl border border-dashed border-[#d8cbb8]/35 p-4 sm:p-6">
            {/* Spine & Header */}
            <div className="flex items-center gap-3 mb-5 text-[var(--cover-text)]">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d8cbb8]/15 ring-1 ring-[#d8cbb8]/25 shadow-inner">
                <BookOpen className="h-5 w-5 text-[#f9d6d5]" />
              </div>
              <div>
                <h1 className="ink-text text-3xl sm:text-4xl font-bold tracking-wide leading-none">
                  InkBook
                </h1>
                <p className="font-ui text-xs text-[#d8cbb8]/85 mt-1">
                  Your tactile study notebook
                </p>
              </div>
            </div>

            {/* Paper Label Card */}
            <div className="rounded-xl bg-[var(--paper-bg)] p-5 shadow-lg border border-[var(--border-soft)]">
              {/* Mode Tabs */}
              <div className="flex gap-2 mb-5 rounded-lg bg-[#efe7d8]/70 p-1 border border-[var(--border-soft)]">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 font-ui text-xs sm:text-sm font-semibold transition-all ${
                    mode === 'login'
                      ? 'bg-[#d6e6fa] text-ink-blue shadow-sm'
                      : 'text-neutral-600 hover:text-ink-black'
                  }`}
                >
                  Open Notebook
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 font-ui text-xs sm:text-sm font-semibold transition-all ${
                    mode === 'register'
                      ? 'bg-[#d4efd2] text-emerald-950 shadow-sm'
                      : 'text-neutral-600 hover:text-ink-black'
                  }`}
                >
                  New Notebook
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-username"
                    className="block font-ui text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1"
                  >
                    Owner Username
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                    <input
                      id="auth-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="e.g. alex_notes"
                      className="w-full rounded-lg border border-[var(--border-soft)] bg-white/90 pl-9 pr-3 py-2 ink-text text-lg text-ink-blue placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-ink-blue/35 transition-shadow"
                    />
                  </div>
                  {mode === 'register' && (
                    <p className="mt-1 font-ui text-[11px] text-neutral-500">
                      3–20 chars, lowercase letters, numbers, or underscores
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block font-ui text-[11px] font-bold uppercase tracking-wider text-neutral-600 mb-1"
                  >
                    Passcode
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-lg border border-[var(--border-soft)] bg-white/90 pl-9 pr-9 py-2 font-ui text-sm text-ink-black placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-ink-blue/35 transition-shadow"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide passcode' : 'Show passcode'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-neutral-400 hover:text-neutral-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {mode === 'register' && (
                    <p className="mt-1 font-ui text-[11px] text-neutral-500">
                      At least 8 characters
                    </p>
                  )}
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg bg-[#f9d6d5] border border-red-200 px-3 py-2 font-ui text-xs font-medium text-red-900"
                  >
                    {errorMsg}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={activeMutation.isPending}
                  className="w-full rounded-lg bg-[var(--cover-bg)] py-2.5 font-ui text-sm font-semibold text-[var(--cover-text)] shadow-md hover:bg-[#493b3b] active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {activeMutation.isPending
                    ? 'Opening...'
                    : mode === 'login'
                      ? 'Sign In'
                      : 'Create Account'}
                </button>
              </form>
            </div>

            {/* Subtle footer tagline */}
            <p className="mt-4 text-center font-ui text-[11px] text-[#d8cbb8]/75 tracking-wide">
              Block Notes · KaTeX Formulas · Q&amp;A · PYQ · Drawings
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
