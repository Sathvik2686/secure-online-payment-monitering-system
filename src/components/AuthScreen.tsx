import { useState, type FormEvent } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  UserPlus,
  LogIn,
  Loader2,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

export default function AuthScreen() {
  const { signIn, signUp, resetPassword, startupError } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    const result =
      mode === 'signin'
        ? await signIn(email.trim(), password)
        : mode === 'signup'
          ? await signUp(email.trim(), password, 'analyst')
          : await resetPassword(email.trim());
    const { error } = result;
    setBusy(false);
    if (error) {
      setError(error);
    } else if (mode === 'reset') {
      setMode('signin');
      setPassword('');
      setNotice('If the account exists, a password-reset link has been sent to its email address.');
    } else if (mode === 'signup') {
      setNotice('Account created. If email confirmation is enabled, verify your address before signing in.');
    }

  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950 bg-grid">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-brand-500/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-64 w-96 rounded-full bg-brand-700/20 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 py-12">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/15 ring-1 ring-brand-400/30">
            <ShieldCheck className="h-7 w-7 text-brand-300" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-50">
            Sentinel<span className="text-gradient">Pay</span>
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            A prototype for recording simulated payments and reviewing rule-based risk estimates.
          </p>
        </div>

        <div className="w-full animate-fade-up rounded-2xl glass p-6 shadow-card sm:p-8">
          <div className="mb-6 flex rounded-xl bg-ink-900/60 p-1">
            <button
              type="button"
              onClick={() => { setMode('signin'); setError(null); setNotice(null); }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode !== 'signup' ? 'bg-brand-500 text-ink-950' : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(null); setNotice(null); }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'signup' ? 'bg-brand-500 text-ink-950' : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="input-field pl-10"
                  autoComplete="email"
                />
              </div>
            </div>

            {mode === 'reset' && (
              <p className="text-sm text-slate-400">
                We’ll email a secure link to reset the password.
              </p>
            )}
            {mode !== 'reset' && <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-400">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  required
                  minLength={mode === 'signup' ? 8 : undefined}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
              </div>
            </div>}
            {mode === 'signin' && (
              <button
                type="button"
                onClick={() => { setMode('reset'); setError(null); setNotice(null); }}
                className="text-xs font-medium text-brand-300 hover:text-brand-200"
              >
                Reset password
              </button>
            )}

            {notice && (
              <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-200">
                {notice}
              </p>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {startupError && !error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{startupError}</span>
              </div>
            )}

            <button type="submit" disabled={busy} className="btn-primary w-full">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === 'reset' ? (
                <KeyRound className="h-4 w-4" />
              ) : mode === 'signin' ? (
                <LogIn className="h-4 w-4" />
              ) : mode === 'signup' ? (
                <UserPlus className="h-4 w-4" />
              ) : null}
              {mode === 'signin'
                ? 'Sign In to Dashboard'
                : mode === 'signup'
                  ? 'Create Account'
                  : 'Email Password Reset Link'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {mode === 'signin'
              ? "Don't have an account? Switch to Create Account above."
              : mode === 'signup'
                ? 'Already registered? Switch to Sign In above.'
                : 'You will receive an email if the account is registered.'}
          </p>
        </div>

        <p className="mt-6 text-center text-xs text-slate-600">
          {supabase
            ? 'Demo only: no money moves. Accounts use the configured Supabase project.'
            : 'Demo only: no money moves. Do not use real credentials; local account data is not production-secure.'}
        </p>
      </div>
    </div>
  );
}

export function PasswordRecoveryScreen() {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const result = await updatePassword(password);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    window.history.replaceState(null, '', window.location.pathname);
    window.location.reload();
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ink-950 px-6">
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4 rounded-2xl glass p-6">
        <h1 className="text-xl font-bold text-slate-50">Choose a new password</h1>
        <input
          required
          minLength={8}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="input-field"
          placeholder="At least 8 characters"
        />
        {error && <p className="text-sm text-red-200">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Update Password
        </button>
      </form>
    </div>
  );
}
