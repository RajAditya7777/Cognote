'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Search, FileText, Clock, Trash2, User } from 'lucide-react';
import Link from 'next/link';
import Logo from '@/components/brand/Logo';
import { FadeIn } from '@/components/ui/fade-in';
import { api } from '@/lib/client-api';

export default function NotebooksPage() {
    const router = useRouter();
    const [notebooks, setNotebooks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        api('/notebooks').then(setNotebooks).catch((e) => setError(e.message)).finally(() => setLoading(false));
    }, []);

    const handleCreateNotebook = async () => {
        try {
            const notebook = await api('/notebooks', { method: 'POST' });
            router.push(`/notebooks/${notebook.id}`);
        } catch (e) {
            setError(e.message);
        }
    };

    const handleDeleteNotebook = async (notebookId) => {
        if (!confirm('Delete this notebook with all its sources, chats and study material? This cannot be undone.')) return;
        try {
            await api(`/notebooks/${notebookId}`, { method: 'DELETE' });
            setNotebooks((list) => list.filter((n) => n.id !== notebookId));
        } catch (err) {
            setError(err.message);
        }
    };

    const filteredNotebooks = notebooks.filter(notebook =>
        notebook.title.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const formatDate = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffHours < 1) return 'Just now';
        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        if (diffDays === 1) return 'Yesterday';
        if (diffDays < 7) return `${diffDays} days ago`;
        return date.toLocaleDateString();
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-void flex items-center justify-center">
                <div className="text-white text-xl">Loading...</div>
            </div>
        );
    }

    return (
        <div className="relative min-h-screen bg-void text-white">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(60%_100%_at_50%_0%,rgb(40_24_190/0.5),transparent)]" />
            {/* Header */}
            <header className="h-16 border-b border-line flex items-center justify-between px-6 sticky top-0 bg-void/60 backdrop-blur-md z-10">
                <Link href="/" aria-label="Cognote home"><Logo /></Link>
                <Link href="/profile" aria-label="Your profile" className="grid size-10 place-items-center rounded-full border border-line bg-panel-high text-lilac transition-colors hover:text-white">
                    <User className="size-4" />
                </Link>
            </header>

            <main className="relative max-w-7xl mx-auto px-4 sm:px-6 py-12">
                <FadeIn>
                    <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
                        <h1 className="text-3xl sm:text-4xl font-medium tracking-[-0.02em]">My notebooks</h1>
                        <div className="relative">
                            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-white/55" />
                            <input
                                type="text"
                                aria-label="Search notebooks"
                                placeholder="Search notebooks"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="bg-white/5 border border-line rounded-full pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-glow w-full sm:w-64 transition-colors"
                            />
                        </div>
                    </div>
                </FadeIn>

                {error && <p role="alert" className="text-red-300 text-sm mb-6">{error}</p>}

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {/* New Notebook Card */}
                    <FadeIn delay={0.1}>
                        <button
                            onClick={handleCreateNotebook}
                            className="group aspect-[4/3] rounded-3xl border-2 border-dashed border-line hover:border-lilac/50 hover:bg-glow/10 flex flex-col items-center justify-center gap-4 transition-all duration-300 w-full"
                        >
                            <div className="w-12 h-12 rounded-full bg-white/5 group-hover:bg-glow/20 flex items-center justify-center transition-colors">
                                <Plus className="w-6 h-6 text-white/55 group-hover:text-lilac" />
                            </div>
                            <span className="font-medium text-white/55 group-hover:text-lilac">Create new notebook</span>
                        </button>
                    </FadeIn>

                    {/* Existing Notebooks */}
                    {filteredNotebooks.map((notebook, index) => (
                        <FadeIn key={notebook.id} delay={0.1 + (index + 1) * 0.1}>
                            <div
                                className="group aspect-[4/3] rounded-3xl bg-[linear-gradient(150deg,#0b0820_35%,#1a0c7a)] border border-line hover:border-lilac/40 p-6 flex flex-col justify-between relative transition-all duration-300 hover:shadow-2xl hover:shadow-glow/25"
                            >
                                <div className="flex justify-between items-start">
                                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-glow/20 to-[#c04dff]/20 flex items-center justify-center">
                                        <FileText className="w-5 h-5 text-lilac" />
                                    </div>
                                    <button
                                        onClick={() => handleDeleteNotebook(notebook.id)}
                                        className="relative z-10 p-2 hover:bg-red-500/20 rounded-full transition-colors opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
                                        aria-label={`Delete ${notebook.title}`}
                                    >
                                        <Trash2 className="w-4 h-4 text-red-400" />
                                    </button>
                                </div>

                                <div>
                                    <h3 className="line-clamp-2 break-words font-medium text-lg mb-1 group-hover:text-lilac transition-colors">
                                        <Link href={`/notebooks/${notebook.id}`} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-lilac">{notebook.title}</Link>
                                    </h3>
                                    <div className="flex items-center gap-2 text-sm text-white/55">
                                        <Clock className="w-3 h-3" />
                                        <p>{formatDate(notebook.updatedAt)}</p>
                                        {notebook._count && notebook._count.files > 0 && (
                                            <>
                                                <span>•</span>
                                                <p>{notebook._count.files} file{notebook._count.files !== 1 ? 's' : ''}</p>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </FadeIn>
                    ))}
                </div>
            </main>
        </div>
    );
}
