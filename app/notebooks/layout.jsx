import KeysProvider from '@/components/keys/KeysProvider';

export default function NotebooksLayout({ children }) {
  return <KeysProvider>{children}</KeysProvider>;
}
