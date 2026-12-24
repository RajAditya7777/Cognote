import { Button } from "@/components/ui/button";
import { LogOut, User, ChevronLeft } from "lucide-react";
import Link from "next/link";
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
        <header className="h-16 border-b border-white/10 bg-black flex items-center justify-between px-4 shrink-0">
            <div className="flex items-center gap-4">
                <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center">
                    <div className="w-4 h-4 bg-black rounded-full" />
                </div>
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
                        className="bg-transparent text-white text-lg font-medium outline-none border-b border-white/20 pb-0.5 w-64"
                    />
                ) : (
                    <button
                        onClick={() => setDraft(notebook.title)}
                        className="text-white text-lg font-medium cursor-text hover:bg-white/5 px-2 py-1 rounded transition-colors"
                        title="Click to rename"
                    >
                        {notebook.title}
                    </button>
                )}
            </div>

            <div className="flex items-center gap-3">
                <Button
                    variant="outline"
                    className="bg-white/5 text-white hover:bg-white/10 rounded-full h-9 px-4 text-sm font-medium border border-white/20"
                    onClick={() => router.push('/notebooks')}
                >
                    <ChevronLeft className="w-4 h-4 mr-2" />
                    Back to Notebooks
                </Button>

                <Button
                    variant="outline"
                    className="bg-red-500/10 text-red-500 hover:bg-red-500/20 border-red-500/30 rounded-full h-9 px-4 text-sm font-medium"
                    onClick={logout}
                >
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                </Button>

                <div className="h-6 w-[1px] bg-white/20 mx-1" />



                <div className="flex items-center gap-4">

                    <Link href="/profile" className="flex items-center gap-3 pl-4 border-l border-white/10 hover:opacity-80 transition-opacity">
                        <div className="text-right hidden sm:block">
                            <p className="text-sm font-medium text-white">{user?.name || 'User'}</p>
                            <p className="text-xs text-white/50">{user?.email}</p>
                        </div>
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-purple-500 flex items-center justify-center text-xs font-medium border border-white/10">
                            {user?.name?.[0] || <User className="w-4 h-4" />}
                        </div>
                    </Link>
                </div>
            </div>
        </header>
    );
}
