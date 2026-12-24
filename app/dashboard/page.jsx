import { redirect } from 'next/navigation';

// Old address, kept for bookmarks.
export default function Dashboard() {
  redirect('/notebooks');
}
