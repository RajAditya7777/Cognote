'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, AtSign, KeyRound, Loader2, Mail, Save, Trash2, User } from 'lucide-react';
import Link from 'next/link';
import DeleteDialog from '@/components/ui/DeleteDialog';
import { api } from '@/lib/client-api';

const CARD = 'bg-panel rounded-2xl p-6 border border-line';
const HEADING = 'text-xl font-semibold flex items-center gap-2';
const INPUT = 'w-full bg-void/60 border border-line rounded-xl py-3 px-4 text-white text-sm touch:text-base focus:outline-none focus:border-glow/50 transition-colors disabled:bg-void/40 disabled:text-white/50 disabled:cursor-not-allowed';
const BUTTON = 'shrink-0 bg-white text-black hover:bg-white/90 font-medium py-3 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed';

/** Runs the sending of a form and keeps its outcome: { ok, text }. */
function useSaving(send, done) {
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);
  const submit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setResult(null);
    try {
      await send(Object.fromEntries(new FormData(form)), form);
      setResult({ ok: true, text: done });
    } catch (e) {
      setResult({ text: e.message });
    }
    setSaving(false);
  };
  const status = <p role="status" className={`text-sm ${result?.ok ? 'text-green-400' : 'text-red-400'}`}>{result?.text}</p>;
  return { saving, submit, status };
}

function Field({ label, icon: Icon, ...props }) {
  return (
    <label className="block">
      <span className="block text-xs text-white/50 uppercase tracking-wider font-medium mb-2">{label}</span>
      <span className="relative block">
        <Icon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-white/30" />
        <input className={`${INPUT} !pl-10`} {...props} />
      </span>
    </label>
  );
}

function Details({ user }) {
  const { saving, submit, status } = useSaving((body) => api('/me', { method: 'PATCH', body }), 'Profile saved.');
  return (
    <form onSubmit={submit} className="space-y-6">
      <div className={CARD}>
        <h2 className={`${HEADING} mb-6`}><User className="size-5 text-lilac" />Personal information</h2>
        <div className="space-y-4">
          <Field label="Full name" icon={User} name="name" defaultValue={user.name ?? ''} maxLength={80} placeholder="Enter your name" />
          <Field label="Username" icon={AtSign} name="username" defaultValue={user.username ?? ''} maxLength={40} placeholder="Choose a username" />
          <Field label="Email address" icon={Mail} type="email" value={user.email} disabled />
          <p className="text-white/55 text-xs">Email cannot be changed.</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-4 pt-4">
        {status}
        <button type="submit" disabled={saving} className={`${BUTTON} flex items-center gap-2 px-8`}>
          {saving ? <Loader2 className="size-4 animate-spin" aria-label="Saving" /> : <><Save className="size-4" />Save changes</>}
        </button>
      </div>
    </form>
  );
}

function Password({ user, onSaved }) {
  const { saving, submit, status } = useSaving(async (body, form) => {
    await api('/me/password', { method: 'PUT', body });
    form.reset();
    onSaved();
  }, 'Password saved. Other devices have been signed out.');

  return (
    <form onSubmit={submit} className={`mt-10 ${CARD}`}>
      <h2 className={HEADING}><KeyRound className="size-5 text-lilac" />Sign-in</h2>
      <p className="text-white/60 text-sm mt-2 mb-6">
        {!user.usesGoogle
          ? 'You sign in with your email and password.'
          : user.hasPassword
            ? 'You can sign in with Google or with your password. Both open this account.'
            : 'You sign in with Google. Add a password if you also want to sign in with your email.'}
      </p>
      <input type="email" name="email" autoComplete="username" value={user.email} readOnly hidden />
      <div className="space-y-4">
        {user.hasPassword && <label className="block text-sm text-white/70">Current password<input type="password" name="current" autoComplete="current-password" required className={`${INPUT} mt-2`} /></label>}
        <label className="block text-sm text-white/70">New password<input type="password" name="password" autoComplete="new-password" minLength={8} required className={`${INPUT} mt-2`} /></label>
      </div>
      <div className="mt-6 flex items-center justify-between gap-4">
        {status}
        <button type="submit" disabled={saving} className={`${BUTTON} px-6`}>{user.hasPassword ? 'Change password' : 'Add password'}</button>
      </div>
    </form>
  );
}

function DeleteAccount({ user }) {
  const [asking, setAsking] = useState(false);
  const remove = async (body) => {
    await api('/me', { method: 'DELETE', body });
    window.location.assign('/');
  };
  return (
    <section className={`mt-10 flex flex-wrap items-center justify-between gap-4 ${CARD}`}>
      <div>
        <h2 className={HEADING}><Trash2 className="size-5 text-lilac" />Delete account</h2>
        <p className="text-white/60 text-sm mt-2">Your account, keys and notebooks, for good.</p>
      </div>
      <button type="button" onClick={() => setAsking(true)} className="cursor-pointer rounded-xl border border-red-300/25 px-6 py-3 text-red-300 transition-colors hover:bg-red-500/10 focus-visible:outline-2 focus-visible:outline-red-300">Delete my account</button>
      {asking && (
        <DeleteDialog
          title="Delete your account?"
          text="Your account and saved keys go, and so do the notebooks in your Neon database. This cannot be undone. To keep the notebooks, first remove the database under “Your keys”."
          onDelete={remove}
          onClose={() => setAsking(false)}
        >
          <label className="mt-5 block text-sm text-white/70">
            {user.hasPassword ? 'Your password' : `Type ${user.email} to confirm`}
            <input name="proof" type={user.hasPassword ? 'password' : 'email'} autoComplete={user.hasPassword ? 'current-password' : 'off'} required className={`${INPUT} mt-2`} />
          </label>
        </DeleteDialog>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/me').then(setUser).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="min-h-screen bg-void bg-[radial-gradient(70%_420px_at_50%_0%,rgb(40_24_190/0.45),transparent)] text-white font-sans">
      <div className="max-w-2xl mx-auto p-6">
        <Link href="/notebooks" className="inline-flex items-center text-white/50 hover:text-white transition-colors mb-4 touch:-my-2 touch:mb-2 touch:py-2.5"><ArrowLeft className="size-4 mr-2" />Back to notebooks</Link>
        <h1 className="text-3xl font-medium tracking-[-0.02em]">Your profile</h1>
        <p className="text-white/50 mt-2 mb-8">Your name, how you sign in, and your account.</p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        {user && (
          <>
            <Details user={user} />
            <Password user={user} onSaved={() => setUser({ ...user, hasPassword: true })} />
            <DeleteAccount user={user} />
          </>
        )}
      </div>
    </div>
  );
}
