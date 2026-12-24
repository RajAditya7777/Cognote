import { Upload, ArrowRight, SlidersHorizontal, Loader2, Send, User, Bot, X, Save } from "lucide-react";
import { useRef, useState, useEffect } from "react";
import { api, streamChat } from '@/lib/client-api';
import Answer from './Answer';

export default function MainContent({ notebookId, files, selectedFileIds, uploading, onUpload, onCite }) {
    const fileInputRef = useRef(null);
    const [message, setMessage] = useState("");
    const [chatHistory, setChatHistory] = useState([]);
    const [isThinking, setIsThinking] = useState(false);
    const [draft, setDraft] = useState(""); // the answer while it is being written
    const [error, setError] = useState("");
    const [showSettings, setShowSettings] = useState(false);
    const [customPrompt, setCustomPrompt] = useState("");
    const [isSavingPrompt, setIsSavingPrompt] = useState(false);
    const [settingsError, setSettingsError] = useState("");
    const chatContainerRef = useRef(null);
    const sourceCount = selectedFileIds.length || files.length;

    useEffect(() => {
        const container = chatContainerRef.current;
        if (container) container.scrollTop = container.scrollHeight;
    }, [chatHistory, isThinking]);

    // While an answer arrives, follow it only if the reader is already at the bottom.
    useEffect(() => {
        const box = chatContainerRef.current;
        if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 120) box.scrollTop = box.scrollHeight;
    }, [draft]);

    useEffect(() => {
        api(`/notebooks/${notebookId}/messages`).then(setChatHistory).catch((e) => setError(e.message));
    }, [notebookId]);

    const openSettings = async () => {
        setSettingsError("");
        try {
            setCustomPrompt((await api('/me')).customPrompt || "");
            setShowSettings(true);
        } catch (e) {
            setError(e.message);
        }
    };

    const handleSavePrompt = async () => {
        setIsSavingPrompt(true);
        setSettingsError("");
        try {
            await api('/me', { method: 'PATCH', body: { customPrompt } });
            setShowSettings(false);
        } catch (e) {
            setSettingsError(e.message);
        } finally {
            setIsSavingPrompt(false);
        }
    };

    const handleFileSelect = (e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) onUpload(file);
    };

    const handleSendMessage = async () => {
        const content = message.trim();
        if (!content || isThinking) return;

        setChatHistory(prev => [...prev, { role: 'user', content }]);
        setMessage("");
        setError("");
        setIsThinking(true);
        try {
            const answer = await streamChat(notebookId, { message: content, fileIds: selectedFileIds }, setDraft);
            setChatHistory(prev => [...prev, answer]);
        } catch (e) {
            // The question was not saved, so give it back for another try.
            setChatHistory(prev => prev.slice(0, -1));
            setMessage(content);
            setError(e.message);
        } finally {
            setIsThinking(false);
            setDraft("");
        }
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            handleSendMessage();
        }
    };

    return (
        <div className="flex-1 min-w-0 flex flex-col bg-void relative border-x border-line">
            {/* Chat Header */}
            <div className="p-4 flex items-center justify-between border-b border-line shrink-0">
                <h2 className="text-white/90 font-medium">Chat</h2>
                <button
                    aria-label="Chat settings"
                    onClick={openSettings}
                    className="p-2 hover:bg-white/10 rounded-full transition-colors"
                >
                    <SlidersHorizontal className="text-white/50 w-5 h-5" />
                </button>
            </div>

            {/* Settings Modal */}
            {showSettings && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-panel border border-line rounded-2xl w-full max-w-md p-6 shadow-xl animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-lg font-semibold text-white">Chat Settings</h3>
                            <button
                                onClick={() => setShowSettings(false)}
                                className="text-white/50 hover:text-white transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="mb-6">
                            <label className="block text-xs text-white/50 uppercase tracking-wider font-medium mb-2">
                                Custom System Prompt
                            </label>
                            <textarea
                                value={customPrompt}
                                onChange={(e) => setCustomPrompt(e.target.value)}
                                placeholder="e.g. Explain like I'm 5, or Focus on technical details..."
                                className="w-full bg-void/60 border border-line rounded-xl p-4 text-white text-sm focus:outline-none focus:border-glow/50 min-h-[120px] resize-none placeholder:text-white/20 leading-relaxed"
                            />
                            <p className="text-white/30 text-xs mt-2">
                                This instruction will be appended to all AI responses.
                            </p>
                            {settingsError && <p role="alert" className="text-red-300 text-sm mt-2">{settingsError}</p>}
                        </div>

                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setShowSettings(false)}
                                className="px-4 py-2 text-sm font-medium text-white/70 hover:text-white transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSavePrompt}
                                disabled={isSavingPrompt}
                                className="bg-white text-black hover:bg-white/90 px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 disabled:opacity-50"
                            >
                                {isSavingPrompt ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Save className="w-4 h-4" />
                                )}
                                Save Changes
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Center Content - Scrollable Area */}
            <div className="flex-1 relative overflow-hidden">
                <div
                    className="absolute inset-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 z-10"
                    ref={chatContainerRef}
                    style={{
                        scrollbarWidth: 'thin',
                        scrollbarColor: 'rgba(255, 255, 255, 0.2) transparent',
                        touchAction: 'pan-y',
                        overscrollBehavior: 'contain',
                        willChange: 'scroll-position'
                    }}
                >
                    {files.length === 0 && chatHistory.length === 0 ? (
                        <div className="flex min-h-full flex-col items-center justify-center">
                            <div className="w-16 h-16 bg-glow/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
                                <Upload className="w-8 h-8 text-lilac" />
                            </div>
                            <h1 className="text-2xl sm:text-3xl text-white font-medium mb-4 text-center tracking-tight">Add a source to get started</h1>
                            <p className="text-white/50 text-center max-w-md mb-8">Upload a PDF, then ask about it or turn it into flashcards, a quiz or a summary.</p>

                            <input
                                type="file"
                                ref={fileInputRef}
                                className="hidden"
                                accept=".pdf"
                                onChange={handleFileSelect}
                            />
                            <button
                    type="button"
                                className="btn-light h-14 px-10 text-base"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading}
                            >
                                {uploading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                                {uploading ? 'Uploading...' : 'Upload a source'}
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-8 max-w-3xl mx-auto w-full pb-20">
                            {chatHistory.length === 0 && (
                                <div className="text-center text-white/50 mt-20">
                                    <Bot className="w-12 h-12 mx-auto mb-4 text-white/20" />
                                    <p className="text-lg font-light">Ask a question about your sources...</p>
                                </div>
                            )}
                            {chatHistory.map((msg, idx) => (
                                <div key={idx} className={`flex gap-3 sm:gap-6 ${msg.role === 'user' ? 'flex-row-reverse' : ''} animate-in fade-in slide-in-from-bottom-2 duration-300`}>
                                    <div className={`size-8 sm:size-10 rounded-full flex items-center justify-center shrink-0 shadow-lg ${msg.role === 'user' ? 'bg-white/10' : 'bg-gradient-to-br from-glow to-[#c04dff]'}`}>
                                        {msg.role === 'user' ? <User className="w-5 h-5 text-white" /> : <Bot className="w-6 h-6 text-white" />}
                                    </div>
                                    <div className={`rounded-2xl p-4 sm:p-6 min-w-0 max-w-[85%] shadow-md ${msg.role === 'user' ? 'bg-white/10 text-white' : 'bg-panel border border-line text-white/85'}`}>
                                        {msg.role === 'user'
                                            ? <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                                            : <Answer content={msg.content} citations={msg.citations} onCite={onCite} />}
                                    </div>
                                </div>
                            ))}
                            {isThinking && (
                                <div className="flex gap-3 sm:gap-6 animate-in fade-in duration-300">
                                    <div className="size-8 sm:size-10 rounded-full bg-gradient-to-br from-glow to-[#c04dff] flex items-center justify-center shrink-0 shadow-lg">
                                        <Bot className="w-6 h-6 text-white" />
                                    </div>
                                    <div className="rounded-2xl p-4 sm:p-6 min-w-0 max-w-[85%] bg-panel border border-line text-white/85 shadow-md">
                                        {draft ? <Answer content={draft} /> : <div className="flex items-center gap-3">
                                        <span className="text-sm font-medium bg-gradient-to-r from-glow to-[#c04dff] bg-clip-text text-transparent">Thinking</span>
                                        <div className="flex gap-1">
                                            <span className="w-1.5 h-1.5 bg-lilac rounded-full animate-bounce [animation-delay:-0.3s]"></span>
                                            <span className="w-1.5 h-1.5 bg-glow rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                                            <span className="w-1.5 h-1.5 bg-lilac rounded-full animate-bounce"></span>
                                        </div>
                                        </div>}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Input Area */}
            <div className="p-3 pb-4 sm:p-6 max-w-4xl mx-auto w-full shrink-0 bg-void border-t border-line">
                {error && <p role="alert" className="text-red-300 text-sm mb-3 text-center">{error}</p>}
                <div className="bg-white/5 rounded-full p-2 pl-6 flex items-center border border-line h-16 transition-colors focus-within:border-white/20">
                    <input
                        type="text"
                        value={message}
                        maxLength={4000}
                        onChange={(e) => setMessage(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={files.length === 0 ? "Upload a source or just chat..." : "Ask a question about your sources..."}
                        className="bg-transparent text-white placeholder:text-white/30 flex-1 min-w-0 outline-none text-base sm:text-lg"
                    />
                    {files.length > 0 && (
                        <span className="hidden text-white/50 text-sm mr-4 whitespace-nowrap sm:inline">{sourceCount} source{sourceCount === 1 ? '' : 's'}</span>
                    )}
                    <button
                        aria-label="Send"
                        onClick={handleSendMessage}
                        className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${message.trim() ? 'bg-white text-black hover:bg-lilac' : 'bg-white/5 text-white/30 cursor-not-allowed'}`}
                        disabled={!message.trim() || isThinking}
                    >
                        {isThinking ? <Loader2 className="w-5 h-5 animate-spin" /> : (files.length === 0 ? <ArrowRight className="w-6 h-6" /> : <Send className="w-5 h-5" />)}
                    </button>
                </div>
                <p className="text-center text-white/50 text-xs mt-3">
                    Cognote can be inaccurate; please double check its responses.
                </p>
            </div>
        </div >
    );
}
