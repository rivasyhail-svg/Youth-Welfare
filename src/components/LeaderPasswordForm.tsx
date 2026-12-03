import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export default function LeaderPasswordForm({ api, registering, unavailable }: {
  api: string;
  registering: boolean;
  unavailable: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      const response = await fetch(api + '?action=' + (registering ? 'passwordSignup' : 'passwordLogin'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (registering) setPending(true);
      else window.location.assign('/leaders');
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Unable to complete the request.');
    } finally {
      setSaving(false);
    }
  }

  if (pending) return <p role="status" className="rounded-lg bg-violet-50 p-3 text-sm text-violet-900">
    Your account request was sent. You can log in once the superadmin approves it.
  </p>;

  return <form onSubmit={submit} className="space-y-4">
    <label className="grid gap-2 text-sm font-semibold">Email
      <input type="email" name="email" autoComplete="email" required maxLength={254} placeholder="Enter your email"
        className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 font-normal shadow-sm" />
    </label>
    <div className="grid gap-2">
      <label htmlFor="leader-password" className="text-sm font-semibold">Password</label>
      <div className="relative">
        <input id="leader-password" name="password" type={visible ? 'text' : 'password'}
          autoComplete={registering ? 'new-password' : 'current-password'} required minLength={12} maxLength={128}
          aria-describedby={registering ? 'leader-password-hint' : undefined}
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 pr-12 shadow-sm" />
        <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-600"
          aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(value => !value)}>
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
      {registering && <p id="leader-password-hint" className="text-xs text-slate-600">Use at least 12 characters.</p>}
    </div>
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">{error}</p>}
    <button type="submit" disabled={saving || unavailable}
      className="min-h-12 w-full rounded-xl bg-violet-700 px-4 py-3 font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-60">
      {saving ? 'Please wait…' : registering ? 'Request leader access' : 'Sign in'}
    </button>
  </form>;
}
