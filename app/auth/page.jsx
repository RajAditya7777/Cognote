import AuthCard from '@/components/ui/auth-card';
import { googleEnabled } from '@/lib/server/google';

export const metadata = { title: 'Sign in to Cognote' };

const GOOGLE_ERRORS = {
  google: 'Google sign-in did not work. Please try again.',
  google_expired: 'That Google sign-in timed out. Please try again.',
  google_cancelled: 'Google sign-in was cancelled.',
  google_unverified: 'Google has not verified this email address yet. Verify it with Google, then try again.',
  google_other: 'This email already belongs to a Cognote account that uses a different Google account.',
};

export default async function AuthPage({ searchParams }) {
  const { mode, error } = await searchParams;
  return (
    <AuthCard
      initialMode={mode === 'signup' ? 'register' : 'login'}
      initialError={Object.hasOwn(GOOGLE_ERRORS, error ?? '') ? GOOGLE_ERRORS[error] : ''}
      google={googleEnabled()}
    />
  );
}
