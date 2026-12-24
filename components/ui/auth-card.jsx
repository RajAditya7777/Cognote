'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import { api } from '@/lib/client-api';
import { safeRedirect } from '@/lib/safe-redirect';

const COPY = {
  register: {
    welcome: 'Start with one PDF',
    pitch: 'Three short steps to your first cited answer.',
    title: 'Create your account',
    subtitle: 'Enter your details to get started.',
    submit: 'Sign up',
    question: 'Already have an account?',
    other: 'Log in',
  },
  login: {
    welcome: 'Welcome back',
    pitch: 'Your notebooks are where you left them.',
    title: 'Log in',
    subtitle: 'Enter your email and password.',
    submit: 'Log in',
    question: 'New to Cognote?',
    other: 'Sign up',
  },
};
const STEPS = {
  register: ['Create your account', 'Add your first PDF', 'Ask, quiz and review'],
  login: ['Log in', 'Open a notebook', 'Pick up where you stopped'],
};

function Field({ label, hint, children, ...props }) {
  return (
    <div>
      <label htmlFor={props.name} className="mb-2.5 block text-sm font-medium text-white">{label}</label>
      <div className="relative">
        <input id={props.name} className="field h-14 text-base" aria-describedby={hint ? `${props.name}-hint` : undefined} {...props} />
        {children}
      </div>
      {hint && <p id={`${props.name}-hint`} className="mt-2.5 text-sm text-white/60">{hint}</p>}
    </div>
  );
}

export default function AuthCard({ initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const copy = COPY[mode];
  const signUp = mode === 'register';

  const submit = async (event) => {
    event.preventDefault();
    const { firstName = '', lastName = '', email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setLoading(true);
    try {
      const name = `${firstName} ${lastName}`.trim();
      await api(`/auth/${mode}`, { method: 'POST', body: signUp ? { email, password, name } : { email, password } });
      // Remove the token that earlier versions kept where page scripts could read it.
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      document.cookie = 'token=; path=/; max-age=0';
      window.location.assign(safeRedirect(new URLSearchParams(window.location.search).get('redirect')));
    } catch (e) {
      setError(e.message);
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-svh bg-black lg:grid-cols-[55fr_45fr] lg:p-3">
      <section className="aurora relative flex min-h-[260px] flex-col items-center justify-end overflow-hidden rounded-b-[2rem] px-6 pb-8 pt-24 text-center lg:min-h-0 lg:rounded-[2rem] lg:pb-[7%]">
        <div className="relative z-10 flex w-full max-w-[354px] flex-col items-center">
          <Link href="/" aria-label="Cognote home"><Logo className="text-lg" /></Link>
          <p className="mt-5 text-[clamp(1.9rem,3vw,2.6rem)] font-medium leading-tight tracking-[-0.02em] text-white lg:mt-8">{copy.welcome}</p>
          <p className="mt-2 max-w-[300px] text-base leading-relaxed text-white/80 lg:text-lg">{copy.pitch}</p>
          <ol className="mt-10 hidden w-full space-y-3 text-left lg:block">
            {STEPS[mode].map((step, i) => (
              <li key={step} className={`flex h-16 items-center gap-4 rounded-xl px-6 ${i === 0 ? 'bg-white text-black' : 'bg-white/12 text-white/85'}`}>
                <span className={`grid size-6 place-items-center rounded-full text-xs font-medium ${i === 0 ? 'bg-black text-white' : 'bg-white/20'}`}>{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-[440px]">
          <h1 className="text-center text-3xl font-medium tracking-[-0.02em] text-white">{copy.title}</h1>
          <p className="mt-3 text-center text-white/70">{copy.subtitle}</p>

          <form key={mode} onSubmit={submit} className="mt-10 space-y-6">
            {signUp && (
              <div className="grid grid-cols-2 gap-4">
                <Field label="First name" name="firstName" autoComplete="given-name" maxLength={40} placeholder="Asha" />
                <Field label="Last name" name="lastName" autoComplete="family-name" maxLength={39} placeholder="Verma" />
              </div>
            )}
            <Field label="Email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            <Field
              label="Password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={signUp ? 'new-password' : 'current-password'}
              minLength={signUp ? 8 : undefined}
              placeholder="Enter your password"
              hint={signUp ? 'Must be at least 8 characters.' : undefined}
              required
            >
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1 grid size-12 place-items-center rounded-lg text-white/60 hover:text-white"
              >
                {showPassword ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
              </button>
            </Field>

            {error && <p role="alert" className="rounded-xl bg-red-500/12 px-4 py-3 text-sm text-red-300">{error}</p>}

            <button type="submit" disabled={loading} className="flex h-14 w-full cursor-pointer items-center justify-center rounded-xl bg-white font-medium text-black transition hover:bg-lilac focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-lilac disabled:opacity-60">
              {loading ? <Loader2 className="size-5 animate-spin" aria-label="Please wait" /> : copy.submit}
            </button>
          </form>

          <p className="mt-8 text-center text-white/70">
            {copy.question}{' '}
            <button type="button" onClick={() => { setMode(signUp ? 'login' : 'register'); setError(''); }} className="cursor-pointer font-medium text-white hover:underline">
              {copy.other}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
