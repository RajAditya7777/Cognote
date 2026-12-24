"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, Save, User, Mail, AtSign, KeyRound } from "lucide-react";
import Link from "next/link";
import { api } from '@/lib/client-api';

const inputClass = "w-full bg-void/60 border border-line rounded-xl py-3 px-4 text-white text-sm touch:text-base focus:outline-none focus:border-glow/50 transition-colors";

function PasswordSection({ user, onSaved }) {
    const [saving, setSaving] = useState(false);
    const [result, setResult] = useState(null);

    const save = async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        setSaving(true);
        setResult(null);
        try {
            await api('/me/password', { method: 'PUT', body: Object.fromEntries(new FormData(form)) });
            form.reset();
            setResult({ ok: true, text: 'Password saved. Other devices have been signed out.' });
            onSaved();
        } catch (e) {
            setResult({ text: e.message });
        } finally {
            setSaving(false);
        }
    };

    return (
        <form onSubmit={save} className="mt-10 bg-panel rounded-2xl p-6 border border-line">
            <h2 className="text-xl font-semibold flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-lilac" />
                Sign-in
            </h2>
            <p className="text-white/60 text-sm mt-2 mb-6">
                {!user.usesGoogle
                    ? "You sign in with your email and password."
                    : user.hasPassword
                        ? "You can sign in with Google or with your password. Both open this account."
                        : "You sign in with Google. Add a password if you also want to sign in with your email."}
            </p>
            <input type="email" name="email" autoComplete="username" value={user.email} readOnly hidden />
            <div className="space-y-4">
                {user.hasPassword && (
                    <label className="block text-sm text-white/70">
                        Current password
                        <input type="password" name="current" autoComplete="current-password" required className={`${inputClass} mt-2`} />
                    </label>
                )}
                <label className="block text-sm text-white/70">
                    New password
                    <input type="password" name="password" autoComplete="new-password" minLength={8} required className={`${inputClass} mt-2`} />
                </label>
            </div>
            <div className="mt-6 flex items-center justify-between gap-4">
                <p role="status" className={`text-sm ${result?.ok ? "text-green-400" : "text-red-400"}`}>{result?.text}</p>
                <button type="submit" disabled={saving} className="shrink-0 bg-white text-black hover:bg-white/90 font-medium py-3 px-6 rounded-xl transition-colors disabled:opacity-50">
                    {user.hasPassword ? "Change password" : "Add password"}
                </button>
            </div>
        </form>
    );
}

export default function ProfilePage() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [formData, setFormData] = useState({
        name: "",
        username: ""
    });

    useEffect(() => {
        api('/me')
            .then((data) => {
                setUser(data);
                setFormData({ name: data.name || "", username: data.username || "" });
            })
            .catch((e) => setMessage(e.message))
            .finally(() => setLoading(false));
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage("");
        try {
            await api('/me', { method: 'PATCH', body: formData });
            setMessage("Profile updated successfully!");
        } catch (err) {
            setMessage(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-void text-white flex items-center justify-center">
                <div className="w-6 h-6 border-2 border-glow border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-void bg-[radial-gradient(70%_420px_at_50%_0%,rgb(40_24_190/0.45),transparent)] text-white font-sans">
            <div className="max-w-2xl mx-auto p-6">
                <div className="mb-8">
                    <Link href="/notebooks" className="inline-flex items-center text-white/50 hover:text-white transition-colors mb-4 touch:-my-2 touch:mb-2 touch:py-2.5">
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Notebooks
                    </Link>
                    <h1 className="text-3xl font-medium tracking-[-0.02em]">Your profile</h1>
                    <p className="text-white/50 mt-2">Update the name and username on your account.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Personal Info Section */}
                    <div className="bg-panel rounded-2xl p-6 border border-line">
                        <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
                            <User className="w-5 h-5 text-lilac" />
                            Personal Information
                        </h2>

                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs text-white/50 uppercase tracking-wider font-medium mb-2">
                                    Full Name
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <input
                                        type="text"
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full bg-void/60 border border-line rounded-xl py-3 pl-10 pr-4 text-white text-sm touch:text-base focus:outline-none focus:border-glow/50 transition-colors"
                                        placeholder="Enter your name"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs text-white/50 uppercase tracking-wider font-medium mb-2">
                                    Username
                                </label>
                                <div className="relative">
                                    <AtSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <input
                                        type="text"
                                        value={formData.username}
                                        onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                        className="w-full bg-void/60 border border-line rounded-xl py-3 pl-10 pr-4 text-white text-sm touch:text-base focus:outline-none focus:border-glow/50 transition-colors"
                                        placeholder="Choose a username"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs text-white/50 uppercase tracking-wider font-medium mb-2">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                                    <input
                                        type="email"
                                        value={user?.email || ""}
                                        disabled
                                        className="w-full bg-void/40 border border-line rounded-xl py-3 pl-10 pr-4 text-white/50 text-sm touch:text-base cursor-not-allowed"
                                    />
                                </div>
                                <p className="text-white/20 touch:text-white/55 text-xs mt-2">Email cannot be changed.</p>
                            </div>
                        </div>
                    </div>



                    {/* Action Bar */}
                    <div className="flex items-center justify-between pt-4">
                        <p className={`text-sm ${message.includes("success") ? "text-green-400" : "text-red-400"}`}>
                            {message}
                        </p>
                        <button
                            type="submit"
                            disabled={saving}
                            className="bg-white text-black hover:bg-white/90 font-medium py-3 px-8 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {saving ? (
                                <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                            ) : (
                                <>
                                    <Save className="w-4 h-4" />
                                    Save Changes
                                </>
                            )}
                        </button>
                    </div>
                </form>

                {user && <PasswordSection user={user} onSaved={() => setUser({ ...user, hasPassword: true })} />}
            </div>
        </div>
    );
}
