import { Layers, FileText, HelpCircle, LayoutGrid, Trash2 } from "lucide-react";
import QuizPanel from "./QuizPanel";
import FlashcardPanel from "./FlashcardPanel";
import SummaryPanel from "./SummaryPanel";

const features = [
    { icon: Layers, label: "Flashcards", type: "flashcards" },
    { icon: FileText, label: "Summary", type: "summary" },
    { icon: HelpCircle, label: "Quiz", type: "quiz" },
];

export default function SidebarRight({ files, selectedFileIds, generating, panel, onGenerate, onOpen, onClose, onDelete }) {
    // Helper to format time
    const formatTime = (dateString) => {
        if (!dateString) return '';
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return 'Just now';
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return `${Math.floor(diffInSeconds / 86400)}d ago`;
    };

    // Results are stored per source: show the first selected one, or the newest.
    const activeFile = files.find((f) => f.id === selectedFileIds[0]) ?? files[0];
    const items = !activeFile ? [] : [
        { type: 'flashcards', icon: Layers, title: 'Flashcards', detail: `${activeFile.flashcards.length} cards`, createdAt: activeFile.flashcards[0]?.createdAt },
        { type: 'quiz', icon: HelpCircle, title: 'Quiz', detail: `${activeFile.quiz.length} questions`, createdAt: activeFile.quiz[0]?.createdAt },
        { type: 'summary', icon: FileText, title: 'Summary', detail: 'Overview', createdAt: activeFile.summary?.updatedAt },
    ].filter((item) => item.createdAt);

    const panelFile = panel && files.find((f) => f.id === panel.fileId);
    const panelProps = panel && { onClose, onDelete: () => onDelete(panel.type, panel.fileId) };

    return (
        <div className="w-full bg-void flex flex-col h-full shrink-0 relative overflow-hidden">
            {panelFile && panel.type === 'quiz' ? (
                <QuizPanel key={panelFile.quiz[0]?.id} quiz={{ title: 'Quiz', questions: panelFile.quiz }} {...panelProps} />
            ) : panelFile && panel.type === 'flashcards' ? (
                <FlashcardPanel key={panelFile.flashcards[0]?.id} flashcards={panelFile.flashcards} {...panelProps} />
            ) : panelFile && panel.type === 'summary' ? (
                <SummaryPanel summary={panelFile.summary} {...panelProps} />
            ) : (
                <>
                    <div className="p-4 flex items-center justify-between shrink-0">
                        <h2 className="text-white/90 font-medium">Studio</h2>
                        <LayoutGrid className="text-white/50 w-5 h-5" />
                    </div>

                    <div className="px-4 grid grid-cols-2 gap-3 mb-8 shrink-0">
                        {features.map((feature) => (
                            <button
                                key={feature.type}
                                onClick={() => onGenerate(feature.type)}
                                disabled={Boolean(generating) || files.length === 0}
                                className="bg-[linear-gradient(150deg,#0b0820_30%,#1a0c7a)] border border-line hover:border-lilac/40 disabled:opacity-50 disabled:cursor-not-allowed transition-colors rounded-2xl p-4 cursor-pointer flex flex-col justify-between h-24 text-left group last:col-span-2"
                            >
                                <feature.icon className="w-5 h-5 text-white/70 group-hover:text-lilac transition-colors" />
                                <span className="text-white/90 text-sm font-medium">{feature.label}</span>
                            </button>
                        ))}
                    </div>

                    {(generating || items.length > 0) && (
                        <div className="px-4 flex-1 overflow-y-auto min-h-0">
                            <h3 className="text-white/50 text-xs font-medium uppercase tracking-wider mb-4 sticky top-0 bg-void py-2 z-10">Generated Content</h3>
                            <div className="space-y-3 pb-4">
                                {generating && (
                                    <div role="status" className="bg-panel rounded-xl p-4 flex items-center gap-4 border border-line animate-pulse">
                                        <div className="p-2 bg-white/5 rounded-lg">
                                            <div className="w-5 h-5 border-2 border-glow border-t-transparent rounded-full animate-spin" />
                                        </div>
                                        <span className="text-white font-medium text-sm">Generating {generating}...</span>
                                    </div>
                                )}
                                {items.map((item) => (
                                    <div key={item.type} className="group bg-panel hover:bg-panel-high transition-colors rounded-xl flex items-center border border-transparent hover:border-line">
                                        <button onClick={() => onOpen(item.type, activeFile.id)} className="flex flex-1 min-w-0 items-center gap-4 p-4 text-left">
                                            <span className="p-2 bg-white/5 rounded-lg"><item.icon className="w-5 h-5 text-white/70" /></span>
                                            <span className="min-w-0">
                                                <span className="block text-white font-medium text-sm truncate">{item.title}</span>
                                                <span className="block text-white/30 text-xs mt-1">{item.detail} • {formatTime(item.createdAt)}</span>
                                            </span>
                                        </button>
                                        <button
                                            onClick={() => confirm(`Delete this ${item.title.toLowerCase()}?`) && onDelete(item.type, activeFile.id)}
                                            className="p-2 mr-2 hover:bg-white/10 rounded-lg text-white/30 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 focus-visible:opacity-100"
                                            aria-label={`Delete ${item.title.toLowerCase()}`}
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {!generating && items.length === 0 && <div className="mt-auto p-8 text-center shrink-0">
                        <div className="w-8 h-8 mx-auto mb-3 text-white/30">
                            <LayoutGrid className="w-full h-full" />
                        </div>
                        <p className="text-white/70 text-sm font-medium mb-1">Studio output will be saved here.</p>
                        <p className="text-white/40 text-xs">
                            Add a source, then create flashcards, a summary or a quiz.
                        </p>
                    </div>}
                </>
            )}
        </div>
    );
}
