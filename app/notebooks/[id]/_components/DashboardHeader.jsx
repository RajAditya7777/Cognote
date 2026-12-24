import { Button } from "@/components/ui/button";
import { LogOut, User, ChevronLeft } from "lucide-react";
import Link from "next/link";
import Logo from '@/components/brand/Logo';
import { useState } from "react";
import { useRouter } from "next/navigation";
import { logout } from '@/lib/client-api';

export default function DashboardHeader({ user, notebook, onRename }) {
    const router = useRouter();
    const [draft, setDraft] = useState(null); // null while not editing

    const save = () => {
        const title = draft?.trim();
        setDraft(null);
        if (title && title !== notebook.title) onRename(title);
    };

    return (
        <header className="h-16 border-b border-line bg-void flex items-center justify-between px-4 shrink-0">
            <div className="flex min-w-0 items-center gap-3">
                <Link href="/notebooks" aria-label="All notebooks" className="shrink-0"><Logo word={false} className="text-lg" /></Link>
                {draft !== null ? (
                    <input
                        type="text"
                        aria-label="Notebook title"
                        value={draft}
                        maxLength={200}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={save}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') e.currentTarget.blur();
                            if (e.key === 'Escape') setDraft(null);
                        }}
                        autoFocus
                        className="bg-transparent text-white text-lg font-medium outline-none border-b border-white/20 pb-0.5 w-full max-w-64"
                    />
                ) : (
                    <button
                        onClick={() => setDraft(notebook.title)}
                        className="text-white text-lg font-medium cursor-text truncate hover:bg-white/5 px-2 py-1 rounded transition-colors"
                        title="Click to rename"
                    >
                        {notebook.title}
                    </button>
                )}
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                <Button
                    variant="outline"
                    className="bg-white/5 text-white hover:bg-white/10 rounded-full h-9 px-4 text-sm font-medium border border-white/20"
                    onClick={() => router.push('/notebooks')}
                >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="sr-only sm:not-sr-only">Notebooks</span>
                </Button>

                <Button
                    variant="outline"
                    className="bg-white/5 text-white hover:bg-white/10 border-white/20 rounded-full h-9 px-4 text-sm font-medium"
                    onClick={logout}
                >
                    <LogOut className="w-4 h-4" />
                    <span className="sr-only sm:not-sr-only">Log out</span>
                </Button>

                <div className="flex items-center gap-4">

                    <Link href="/profile" aria-label="Your profile" className="flex items-center gap-3 sm:pl-4 sm:border-l border-line hover:opacity-80 transition-opacity">
                        <div className="text-right hidden md:block">
                            <p className="text-sm font-medium text-white">{user?.name || 'User'}</p>
                            <p className="text-xs text-white/50">{user?.email}</p>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-glow to-[#c04dff] flex items-center justify-center text-xs font-medium border border-line">
                            {user?.name?.[0] || <User className="w-4 h-4" />}
                        </div>
                    </Link>
                </div>
            </div>
        </header>
    );
}
