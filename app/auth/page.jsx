import AuthCard from '@/components/ui/auth-card';

export const metadata = { title: 'Sign in to Cognote' };

export default async function AuthPage({ searchParams }) {
  const { mode } = await searchParams;
  return <AuthCard initialMode={mode === 'signup' ? 'register' : 'login'} />;
}
