import { Button } from "@/components/ui/button";
import { Plus, FileText, Loader2, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

export default function SidebarLeft({ files, uploading, onUpload, onDeleteFile, selectedFileIds, onToggleFile }) {
    const fileInputRef = useRef(null);
    const [deletingId, setDeletingId] = useState(null);

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        e.target.value = ''; // lets the same file be picked again
        if (file) onUpload(file);
    };

    const handleDeleteFile = async (fileId) => {
        if (!confirm("Delete this source and everything generated from it?")) return;
        setDeletingId(fileId);
        await onDeleteFile(fileId);
        setDeletingId(null);
    };

    return (
        <div className="w-80 border-r border-white/10 bg-black flex flex-col h-full shrink-0">
            <div className="p-4 flex items-center justify-between">
                <h2 className="text-white/90 font-medium">Sources</h2>
                <FileText className="text-white/50 w-5 h-5" />
            </div>

            <div className="px-4">
                <input
                    type="file"
                    ref={fileInputRef}
                    className="hidden"
                    accept=".pdf"
                    onChange={handleFileSelect}
                />
                <Button
                    variant="outline"
                    className="w-full bg-transparent border-white/20 text-white hover:bg-white/5 justify-center py-6 rounded-full"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                >
                    {uploading ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Plus className="w-5 h-5 mr-2" />}
                    {uploading ? 'Uploading...' : 'Add sources'}
                </Button>
                <p className="mt-3 text-xs text-white/40">
                    Sources are sent to Groq and Google Gemini to create answers. Google may use them to improve its products, so do not add confidential documents.
                </p>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {files.length === 0 ? (
                    <div className="flex flex-col items-center justify-center text-center p-6 mt-10">
                        <FileText className="w-12 h-12 text-white/20 mb-4" />
                        <p className="text-white/70 text-sm mb-1">Saved sources will appear here</p>
                        <p className="text-white/40 text-xs max-w-[240px]">
                            Click Add source above to add PDFs.
                        </p>
                    </div>
                ) : (
                    files.map((file) => (
                        <div key={file.id} className="flex items-center justify-between p-3 rounded-xl hover:bg-white/5 group transition-colors">
                            <div className="flex items-center overflow-hidden">
                                <div className="mr-3 shrink-0">
                                    <input
                                        type="checkbox"
                                        aria-label={`Use ${file.filename}`}
                                        checked={selectedFileIds.includes(file.id)}
                                        onChange={() => onToggleFile(file.id)}
                                        className="w-4 h-4 rounded border-white/20 bg-white/5 checked:bg-blue-500 checked:border-blue-500 transition-colors cursor-pointer"
                                    />
                                </div>
                                <div className="w-10 h-10 rounded-lg bg-red-500/20 flex items-center justify-center mr-3 shrink-0">
                                    <FileText className="w-5 h-5 text-red-400" />
                                </div>
                                <div className="overflow-hidden">
                                    <h3 className="text-white/90 text-sm font-medium truncate">{file.filename}</h3>
                                    <p className="text-white/40 text-xs truncate">PDF • {new Date(file.createdAt).toLocaleDateString()}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => handleDeleteFile(file.id)}
                                aria-label={`Delete ${file.filename}`}
                                className="p-2 text-white/30 hover:text-red-400 hover:bg-white/10 rounded-lg opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-all"
                                disabled={deletingId === file.id}
                            >
                                {deletingId === file.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                            </button>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
