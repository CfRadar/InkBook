import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { BookOpen, Lock, User as UserIcon } from 'lucide-react';
import { ApiError } from '../../lib/api';
import { useLogin, useMe, useRegister } from './auth-api';

export function AuthPage() {
  const navigate = useNavigate();
  const { data: user, isLoading } = useMe();
  const login = useLogin();
  const register = useRegister();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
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
    <div className="min-h-screen paper-plain flex items-center justify-center p-4 sm:p-8">
      {/* Notebook Cover */}
      <div className="relative w-full max-w-md rounded-r-2xl rounded-l-md bg-[var(--cover-bg)] p-6 sm:p-8 shadow-2xl border-l-[14px] border-[var(--cover-dark)]">
        {/* Decorative stitched border */}
        <div className="rounded-xl border border-dashed border-[#d8cbb8]/35 p-5 sm:p-6">
          {/* Spine & Header */}
          <div className="flex items-center gap-3 mb-5 text-[var(--cover-text)]">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#d8cbb8]/15">
              <BookOpen className="h-5 w-5 text-[#f9d6d5]" />
            </div>
            <div>
              <h1 className="ink-text text-3xl font-bold tracking-wide leading-none">InkBook</h1>
              <p className="font-ui text-xs text-[#d8cbb8]/80 mt-0.5">
                Personal Study Notebook
              </p>
            </div>
          </div>

          {/* Paper Label Card */}
          <div className="rounded-lg bg-[var(--paper-bg)] p-5 shadow-md border border-[var(--border-soft)]">
            {/* Mode Tabs */}
            <div className="flex gap-2 mb-5 border-b border-[var(--border-soft)] pb-2">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                }}
                className={`flex-1 rounded-md py-1.5 font-ui text-sm font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-[#d6e6fa] text-ink-blue shadow-sm'
                    : 'text-neutral-600 hover:bg-black/5'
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
                className={`flex-1 rounded-md py-1.5 font-ui text-sm font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-[#d4efd2] text-ink-black shadow-sm'
                    : 'text-neutral-600 hover:bg-black/5'
                }`}
              >
                New Notebook
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="auth-username"
                  className="block font-ui text-xs font-semibold uppercase tracking-wider text-neutral-600 mb-1"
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
                    className="w-full rounded-md border border-[var(--border-soft)] bg-white/80 pl-9 pr-3 py-2 ink-text text-lg text-ink-blue placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-ink-blue/40"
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
                  className="block font-ui text-xs font-semibold uppercase tracking-wider text-neutral-600 mb-1"
                >
                  Passcode
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-neutral-400" />
                  <input
                    id="auth-password"
                    type="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-md border border-[var(--border-soft)] bg-white/80 pl-9 pr-3 py-2 font-ui text-sm text-ink-black placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-ink-blue/40"
                  />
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
                  className="rounded-md bg-[#f9d6d5] px-3 py-2 font-ui text-xs font-medium text-red-900"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={activeMutation.isPending}
                className="w-full rounded-md bg-[var(--cover-bg)] py-2.5 font-ui text-sm font-semibold text-[var(--cover-text)] shadow transition-opacity hover:opacity-95 disabled:opacity-60"
              >
                {activeMutation.isPending
                  ? 'Opening...'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
