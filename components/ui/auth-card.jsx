'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import { api, signInWithGoogle } from '@/lib/client-api';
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

// Google's own logo; its rules do not allow recolouring it.
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

const redirectTarget = () => safeRedirect(new URLSearchParams(window.location.search).get('redirect'));

export default function AuthCard({ initialMode = 'login', initialError = '', google = false }) {
  const [mode, setMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  // Shown above the Google button, where people look after coming back from Google.
  const [googleError, setGoogleError] = useState(initialError);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const copy = COPY[mode];
  const signUp = mode === 'register';

  const openGoogle = async (email) => {
    setError('');
    setGoogleError('');
    setLoading(true);
    try {
      await signInWithGoogle({ email, redirect: redirectTarget() });
    } catch (e) {
      setNotice('');
      (email ? setError : setGoogleError)(e.message);
      setLoading(false);
    }
  };

  // The browser's Back button can bring this page back exactly as it was left.
  useEffect(() => {
    const reset = (event) => {
      if (!event.persisted) return;
      setLoading(false);
      setNotice('');
    };
    window.addEventListener('pageshow', reset);
    return () => window.removeEventListener('pageshow', reset);
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    const { firstName = '', lastName = '', email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setGoogleError('');
    setLoading(true);
    try {
      const name = `${firstName} ${lastName}`.trim();
      await api(`/auth/${mode}`, { method: 'POST', body: signUp ? { email, password, name } : { email, password } });
      // Remove the token that earlier versions kept where page scripts could read it.
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      document.cookie = 'token=; path=/; max-age=0';
      window.location.assign(redirectTarget());
    } catch (e) {
      if (e.google) {
        setNotice('This email uses Google. Opening Google to take you to your account…');
        await openGoogle(email);
        return;
      }
      setError(e.message);
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-svh bg-black lg:grid-cols-[55fr_45fr] lg:p-3">
      <section className="aurora relative flex min-h-[260px] flex-col items-center justify-end overflow-hidden rounded-b-[2rem] px-6 pb-8 pt-24 text-center max-sm:min-h-0 max-sm:pb-7 max-sm:pt-12 touch-flat:min-h-0 touch-flat:pb-5 touch-flat:pt-6 lg:min-h-0 lg:rounded-[2rem] lg:pb-[7%]">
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

      <section className="flex items-center justify-center px-5 py-10 max-sm:pt-8 touch-flat:pt-6 sm:px-10">
        <div className="w-full max-w-[440px]">
          <h1 className="text-center text-3xl font-medium tracking-[-0.02em] text-white">{copy.title}</h1>
          <p className="mt-3 text-center text-white/70">{copy.subtitle}</p>

          {googleError && <p role="alert" className="mt-8 rounded-xl bg-red-500/12 px-4 py-3 text-sm text-red-300">{googleError}</p>}

          {google && (
            <>
              <button
                type="button"
                onClick={() => openGoogle()}
                disabled={loading}
                className={`${googleError ? 'mt-4' : 'mt-10 max-sm:mt-7'} flex h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-xl border border-[#8e918f] bg-[#131314] font-medium text-[#e3e3e3] transition hover:bg-[#1e1f20] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-lilac disabled:opacity-60`}
              >
                <span className="grid size-8 place-items-center rounded-full bg-white"><GoogleLogo /></span>
                Continue with Google
              </button>
              <div className="mt-8 flex items-center gap-4 text-sm text-white/60 max-sm:mt-6">
                <span className="h-px flex-1 bg-white/15" />or<span className="h-px flex-1 bg-white/15" />
              </div>
            </>
          )}

          <form key={mode} onSubmit={submit} className={`space-y-6 ${google ? 'mt-8 max-sm:mt-6' : 'mt-10'}`}>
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

            {notice && <p role="status" className="rounded-xl bg-glow/15 px-4 py-3 text-sm text-lilac">{notice}</p>}
            {error && <p role="alert" className="rounded-xl bg-red-500/12 px-4 py-3 text-sm text-red-300">{error}</p>}

            <button type="submit" disabled={loading} className="flex h-14 w-full cursor-pointer items-center justify-center rounded-xl bg-white font-medium text-black transition hover:bg-lilac focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-lilac disabled:opacity-60">
              {loading ? <Loader2 className="size-5 animate-spin" aria-label="Please wait" /> : copy.submit}
            </button>
          </form>

          <p className="mt-8 text-center text-white/70">
            {copy.question}{' '}
            <button type="button" onClick={() => { setMode(signUp ? 'login' : 'register'); setError(''); setGoogleError(''); }} className="cursor-pointer font-medium text-white touch:-my-2 touch:py-2 hover:underline">
              {copy.other}
            </button>
          </p>
        </div>
      </section>
    </main>
  );
}
